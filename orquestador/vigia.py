"""Vigía de avance: detecta cuelgues silenciosos mientras corren la cola o el piloto.

Nació el 9 dic 2026: powershell.exe quedó colgado en Windows y una etapa del piloto Harness² estuvo 75 min trabada
sin que nadie lo notara (la sesión de auto reply avisó). La cola solo registraba arranques y finales, y un carril
colgado se ve igual que uno trabajando.

Dos chequeos, en un hilo que arrancan cola.py y harness/piloto.py:
1. Sin avance: por cada carril activo, la última modificación de su log y de su carpeta de evidencia. Si nada cambió
   en SIN_AVANCE_MIN minutos, alerta (una vez por episodio; se rearma cuando vuelve a moverse).
2. Windows vivo: cada WIN_CADA_MIN minutos, `win_python -c print(1)` con timeout de 60 s. Si falla, alerta.

Cada alerta: línea "ALERTA ..." en el registro de la cola o del piloto (la lee el monitor de la sesión),
logs/ALERTAS.log y aviso en Windows (msg.exe directo, sin PowerShell)."""
from pathlib import Path
import threading
import time

from comun import PILOTOS, win_python

SIN_AVANCE_MIN = 20
WIN_CADA_MIN = 10


def ultima_actividad(ident, metodo):
    """Época de la última escritura en el log del carril o en su evidencia (recorre solo la evidencia: pocos archivos)."""
    rutas = [PILOTOS / ident / "logs" / f"{metodo}.log"]
    ev = PILOTOS / ident / "rutas" / metodo / "evidencia"
    if ev.is_dir():
        rutas += [p for p in ev.rglob("*") if p.is_file() and "checkout" not in p.parts]
    tiempos = [p.stat().st_mtime for p in rutas if p.exists()]
    return max(tiempos) if tiempos else None


class Vigia:
    def __init__(self, ident, registro, anotar, avisar, activos, sin_avance_min=SIN_AVANCE_MIN,
                 win_cada_min=WIN_CADA_MIN, sonda_windows=None, pausa=60):
        self.ident, self.registro, self.anotar, self.avisar = ident, registro, anotar, avisar
        self.activos = activos  # callable -> {metodo: época de arranque}
        self.sin_avance = sin_avance_min * 60
        self.win_cada = win_cada_min * 60
        self.sonda = sonda_windows or (lambda: win_python(["-c", "print(1)"], timeout=60) == 0)
        self.pausa = pausa
        self.alertados = set()
        self.ultima_sonda = 0.0
        self.alertas = []
        self._parar = threading.Event()

    def alertar(self, texto):
        self.alertas.append(texto)
        self.anotar(self.registro, f"ALERTA {texto}")
        with open(PILOTOS / self.ident / "logs" / "ALERTAS.log", "a", encoding="utf-8") as f:
            f.write(time.strftime("%Y-%m-%d %H:%M:%S ") + texto + "\n")
        self.avisar(f"Fábricas IA · {self.ident}: {texto}")

    def revisar(self, ahora=None):
        ahora = ahora or time.time()
        for metodo, desde in dict(self.activos()).items():
            ultima = max(ultima_actividad(self.ident, metodo) or 0, desde)
            quieto = ahora - ultima
            if quieto >= self.sin_avance and metodo not in self.alertados:
                self.alertados.add(metodo)
                self.alertar(f"SIN AVANCE: {metodo} lleva {quieto / 60:.0f} min sin escribir log ni evidencia "
                             "(¿proceso colgado? revisar ps y la etapa en curso)")
            elif quieto < self.sin_avance:
                self.alertados.discard(metodo)
        if ahora - self.ultima_sonda >= self.win_cada:
            self.ultima_sonda = ahora
            if not self.sonda():
                self.alertar("WINDOWS NO RESPONDE: python.exe no contestó en 60 s; las etapas e2e van a fallar")

    def _bucle(self):
        while not self._parar.wait(self.pausa):
            try:
                self.revisar()
            except Exception as e:  # el vigía nunca tumba la cola
                self.anotar(self.registro, f"vigía: error interno {e!r}")

    def arrancar(self):
        threading.Thread(target=self._bucle, daemon=True).start()
        return self

    def parar(self):
        self._parar.set()


if __name__ == "__main__":
    # Modo independiente para carriles lanzados a mano: python3.12 fabricas/vigia.py <producto> <método> [...]
    # Vigila mientras alguno siga vivo y sale solo.
    import sys
    import cola
    ident, metodos = sys.argv[1], sys.argv[2:]
    registro = PILOTOS / ident / "logs" / "cola.log"
    arranque = {m: time.time() for m in metodos}
    vivos = lambda: {m: t for m, t in arranque.items() if cola.carril_vivo(ident, m)}  # noqa: E731
    v = Vigia(ident, registro, cola.anotar, cola.avisar_windows, vivos)
    cola.anotar(registro, f"vigía independiente activo para {', '.join(metodos)}")
    while vivos():
        v.revisar()
        time.sleep(60)
    cola.anotar(registro, f"vigía independiente: terminaron {', '.join(metodos)}")
