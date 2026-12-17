"""Cola de fábricas con concurrencia acotada y guarda de memoria.

Turnos: uno Copilot (dark, spec, bmad y sus variantes de modelo) y dos Claude que toman de una misma cola
(openspec, cc-sdd, ralph, openhands, mini-swe). Con 2 turnos el de Claude era el cuello de botella (5 fábricas en
serie); 7 carriles en paralelo tumbaron WSL el 2 dic, así que ningún turno arranca un carril si quedan menos de
MEM_MIN_MB de memoria disponible. La suite Windows sigue de a una por el candado de evaluar.py.

Uso: python3.12 fabricas/cola.py <producto> [métodos...] [--turnos-claude N] [--simular SEG]
Un carril que devuelve 10 (espera revisión visual), 20 (pausa) o 30/40 (bloqueado) libera su turno; el operador
lo atiende y lo relanza con carril.py. El registro queda en pilotos/<producto>/logs/cola.log.
--simular corre un carril de mentira que duerme SEG segundos (prueba en seco del reparto y la guarda)."""
import argparse
from pathlib import Path
import queue
import subprocess
import sys
import threading
import time

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import CLIENTE, FAB, PILOTOS, PY, Producto  # noqa: E402

MEM_MIN_MB = 2500
_registro_lock = threading.Lock()
ACTIVOS = {}  # método -> época de arranque; lo lee el vigía de avance


def mem_disponible_mb():
    for linea in Path("/proc/meminfo").read_text().splitlines():
        if linea.startswith("MemAvailable:"):
            return int(linea.split()[1]) // 1024
    return 0


def anotar(registro, texto):
    with _registro_lock, open(registro, "a") as r:
        r.write(f"{time.strftime('%H:%M:%S')} {texto}\n")


def esperar_memoria(registro, nombre, minimo=MEM_MIN_MB, pausa=30):
    avisado = False
    while (mb := mem_disponible_mb()) < minimo:
        if not avisado:
            anotar(registro, f"{nombre}: espera memoria ({mb} MB < {minimo} MB)")
            avisado = True
        time.sleep(pausa)


def fallos_comunes(ident, minimo=3):
    """Pruebas que fallaron en algún candidato de `minimo` o más carriles. Si varias fábricas distintas fallan la
    misma prueba, lo primero es sospechar del evaluador (9 dic, PRD 06: las 4 fallaron idéntico por un defecto de la
    suite y quedaron en pausa). Devuelve {prueba: [métodos]}."""
    import json
    cuenta = {}
    for ruta in sorted((PILOTOS / ident / "rutas").glob("*")):
        if ruta.name.startswith("_"):
            continue
        for cand in sorted((ruta / "evidencia").glob("candidato-*/ac-automated.json")):
            try:
                ac = json.loads(cand.read_text(encoding="utf-8"))
            except (OSError, ValueError):
                continue
            for v in ac.values():
                for t in v.get("tests", []):
                    if t.get("status") != "ok" and not str(t.get("test", "")).startswith("etapa:"):
                        cuenta.setdefault(t["test"], set()).add(ruta.name)
    return {k: sorted(v) for k, v in cuenta.items() if len(v) >= minimo}


def carril_vivo(ident, metodo):
    r = subprocess.run(["pgrep", "-f", f"carril.py {ident} {metodo}( |$)"], capture_output=True)
    return r.returncode == 0


def avisar_windows(texto):
    """Aviso visible al terminar la cola (9 dic: la cola del PRD 06 terminó y quedó 4 días sin atender)."""
    try:
        subprocess.run(["msg.exe", "*", "/TIME:0", texto[:250]], timeout=10, capture_output=True)
    except Exception:
        pass


def turno(nombre, ident, cola, registro, simular=None):
    while True:
        try:
            m = cola.get_nowait()
        except queue.Empty:
            return
        esperar_memoria(registro, nombre)
        t0 = time.time()
        anotar(registro, f"{nombre}: arranca {m}")
        ACTIVOS[m] = time.time()
        if simular is not None:
            time.sleep(simular)
            code = 0
        else:
            with open(PILOTOS / ident / "logs" / f"{m}.log", "a") as log:
                code = subprocess.run([PY, FAB / "carril.py", ident, m], stdout=log,
                                      stderr=subprocess.STDOUT).returncode
        ACTIVOS.pop(m, None)
        anotar(registro, f"{m} terminó con {code} en {(time.time() - t0) / 60:.1f} min ({nombre})")
        if simular is None:
            for prueba, metodos in fallos_comunes(ident).items():
                anotar(registro, f"SOSPECHA DE EVALUADOR: {prueba} falla en {len(metodos)} fábricas ({', '.join(metodos)}); "
                                 "cotejar contra el PRD antes de dejar reparar")


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("producto")
    ap.add_argument("metodos", nargs="*")
    ap.add_argument("--turnos-claude", type=int, default=2)
    ap.add_argument("--turnos-copilot", type=int, default=1)
    ap.add_argument("--simular", type=float)
    ap.add_argument("--vigilar", nargs="*", default=[], help="carriles ya en marcha fuera de esta cola que el vigía también cuida")
    a = ap.parse_args(argv)
    prod = Producto(a.producto)
    pedidos = a.metodos or list(prod.metodos)
    (PILOTOS / a.producto / "logs").mkdir(exist_ok=True)
    registro = PILOTOS / a.producto / "logs" / ("cola-simulada.log" if a.simular is not None else "cola.log")
    for m in pedidos:  # 9 dic, PRD 07: "tema_fijo": true inyectó el invernadero en 2 fábricas sin que se viera
        if prod.tema(m):
            anotar(registro, f"AVISO TEMA FIJO: a {m} se le inyecta el tema '{prod.tema(m)}' (TEMA.md); si el PRD trae su "
                             "propio tema, poner \"tema_fijo\": false en fabrica.json")
    colas = {"copilot": queue.Queue(), "claude": queue.Queue()}
    for m in prod.metodos:
        if m in pedidos:
            colas[CLIENTE[m]].put(m)
    turnos = [(f"copilot-{i + 1}" if a.turnos_copilot > 1 else "copilot", colas["copilot"])
              for i in range(a.turnos_copilot)] + [(f"claude-{i + 1}", colas["claude"]) for i in range(a.turnos_claude)]
    vigia = None
    if a.simular is None:
        from vigia import Vigia
        externos = {m: time.time() for m in a.vigilar}
        vigia = Vigia(a.producto, registro, anotar, avisar_windows,
                      lambda: {**{m: t for m, t in externos.items() if carril_vivo(a.producto, m)}, **ACTIVOS}).arrancar()
        anotar(registro, f"vigía de avance activo (alerta a los {vigia.sin_avance // 60:.0f} min sin avance; Windows cada "
                         f"{vigia.win_cada // 60:.0f} min)")
    hilos = [threading.Thread(target=turno, args=(n, a.producto, c, registro, a.simular)) for n, c in turnos]
    for h in hilos:
        h.start()
        time.sleep(2)  # arranques escalonados: la guarda de memoria ve el consumo del anterior
    for h in hilos:
        h.join()
    if vigia:
        vigia.parar()
    if a.simular is None:
        anotar(registro, "COLA TERMINADA: atender revisiones visuales (salida 10) y pausas (salida 20)")
        avisar_windows(f"Fábricas IA: terminó la cola de {a.producto}. Hay carriles esperando revisión o pausa.")


if __name__ == "__main__":
    main()
