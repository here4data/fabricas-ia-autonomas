"""Conductor del piloto Harness²: corre rutas "<método>__h-<etiqueta>" en serie con un presupuesto de horas.

Uso: python3.12 fabricas/harness/piloto.py <producto> --horas H <ruta> [<ruta> ...]

Cada ruta corre `carril.py` hasta su primer verde doble (salida 10: espera revisión visual), una pausa (20) o un bloqueo.
Para el piloto la trayectoria termina en el primer verde: la métrica C no depende de la revisión visual. Antes de lanzar
cada ruta estima con la duración media observada si cabe en el presupuesto; si no cabe, para y lo anota (el bloque queda
incompleto y se declara así). Registro en pilotos/<producto>/logs/piloto.log; aviso en Windows al terminar.
"""
import argparse
from pathlib import Path
import subprocess
import sys
import time

FAB = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(FAB))
from comun import PILOTOS, PY  # noqa: E402
import cola  # noqa: E402


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("producto")
    ap.add_argument("rutas", nargs="+")
    ap.add_argument("--horas", type=float, required=True)
    a = ap.parse_args(argv)
    reg = PILOTOS / a.producto / "logs" / "piloto.log"
    reg.parent.mkdir(exist_ok=True)
    limite = time.time() + a.horas * 3600
    duraciones = []
    activos = {}
    from vigia import Vigia
    vigia = Vigia(a.producto, reg, cola.anotar, cola.avisar_windows, lambda: activos).arrancar()
    for ruta in a.rutas:
        estimada = (sum(duraciones) / len(duraciones)) if duraciones else 0
        if time.time() + estimada > limite:
            cola.anotar(reg, f"PRESUPUESTO: no cabe {ruta} (estimada {estimada / 60:.0f} min); bloque incompleto")
            break
        cola.anotar(reg, f"arranca {ruta}")
        t0 = time.time()
        activos[ruta] = t0
        code = subprocess.run([PY, str(FAB / "carril.py"), a.producto, ruta],
                              stdout=open(PILOTOS / a.producto / "logs" / f"{ruta}.log", "a"),
                              stderr=subprocess.STDOUT).returncode
        activos.pop(ruta, None)
        duraciones.append(time.time() - t0)
        cola.anotar(reg, f"{ruta} terminó con {code} en {(time.time() - t0) / 60:.1f} min")
    vigia.parar()
    cola.anotar(reg, "PILOTO: bloque terminado")
    cola.avisar_windows(f"Fábricas IA: terminó un bloque del piloto Harness² en {a.producto}.")


if __name__ == "__main__":
    main()
