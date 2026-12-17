"""Métrica primaria del piloto Harness² (congelada el 9 dic, antes de la criba; ver PROPUESTA-MEJORA-CONTINUA.md v2).

C = N + R + F + M/30 + D/10   (menor es mejor)
  N = candidatos evaluados hasta el primer verde de la suite
  R = reparaciones
  F = fallos acumulados de la suite en la curva de candidatos hasta el primer verde
  M = minutos activos
  D = USD de referencia (sin precio: 0 y se marca)
Una ruta que no llegó a verde no tiene C (no puede ganar).

Uso: python3.12 fabricas/harness/metrica.py <producto> <ruta> [<ruta> ...] [--json salida.json]
"""
import json
from pathlib import Path
import sys

FAB = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(FAB))
from comun import Producto, registrar_alias  # noqa: E402
import medicion  # noqa: E402


def costo(fila):
    verde = fila.get("primer_candidato_verde")
    if not fila.get("aceptada") and not verde:
        return None
    if not verde:
        return None
    curva = fila.get("curva_fallidos") or []
    falla = sum(int(x or 0) for x in curva[:verde])
    usd = fila.get("usd")
    return dict(N=verde, R=fila.get("reparaciones") or 0, F=falla, M=fila.get("minutos_activos") or 0.0,
                D=usd or 0.0, sin_precio=usd is None,
                C=round(verde + (fila.get("reparaciones") or 0) + falla + (fila.get("minutos_activos") or 0) / 30
                        + (usd or 0) / 10, 3),
                tokens=fila.get("tokens"))


def main(argv):
    salida = None
    if "--json" in argv:
        i = argv.index("--json")
        salida = argv[i + 1]
        del argv[i:i + 2]
    ident, rutas = argv[0], argv[1:]
    for r in rutas:
        registrar_alias(r)
    prod = Producto(ident)
    res = {}
    for r in rutas:
        fila = medicion.carril(prod, r)
        res[r] = costo(fila) if fila else None
    print(json.dumps(res, ensure_ascii=False, indent=1))
    if salida:
        Path(salida).write_text(json.dumps(res, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main(sys.argv[1:])
