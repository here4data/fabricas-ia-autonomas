"""Tablas del informe detallado de un producto, generadas desde los datos (la narrativa la escribe el operador).

Uso: python3.12 fabricas/informe.py <producto> [--salida archivo.md]
Fuentes: medicion.carril() por ruta (mismo cálculo que medicion.json), estado.json vía historial_valido, y las
líneas "Defecto:" de cada evidencia/candidato-NN/revision-visual.md. Evita transcribir cifras a mano."""
import argparse
import json
from pathlib import Path
import statistics
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import Producto, historial_valido  # noqa: E402
import medicion  # noqa: E402
from tablero import NOMBRE  # noqa: E402


def _num(x, d=1):
    return "—" if x is None else f"{x:,.{d}f}".replace(",", "X").replace(".", ",").replace("X", ".")


def rechazos_visuales(prod, m):
    out = []
    for rv in sorted((prod.ruta(m) / "evidencia").glob("candidato-*/revision-visual.md")):
        txt = rv.read_text(encoding="utf-8-sig")
        if txt.strip().splitlines()[-1].strip().endswith("FAIL"):
            defecto = next((ln.split(":", 1)[1].strip() for ln in txt.splitlines() if ln.startswith("Defecto")), "")
            out.append((rv.parent.name, defecto))
    return out


def fallos_suite(prod, m):
    st = json.loads((prod.ruta(m) / "estado.json").read_text(encoding="utf-8"))
    return [(x["candidato"], x["fallidos"]) for x in historial_valido(st["historial"])
            if x["evento"] == "evaluacion" and x["fallidos"]]


def tablas(prod):
    filas = [c for c in (medicion.carril(prod, m) for m in prod.metodos) if c]
    L = [f"## Resultado · {prod.cfg['nombre']}", "",
         "| Fábrica | Modelo | Sesiones | Curva de fallos (suite) | Rechazos visuales | Min. construcción | USD ref. | Tokens |",
         "|---|---|---:|---|---:|---:|---:|---:|"]
    for c in sorted(filas, key=lambda c: c["minutos_construccion"]):
        L.append(f"| {NOMBRE.get(c['metodo'], c['metodo'])} | {c['modelo']} | {c['sesiones']} | "
                 f"{' → '.join(map(str, c['curva_fallidos']))} | {c['rechazos_visuales']} | "
                 f"{_num(c['minutos_construccion'])} | {_num(c['usd'], 2) if not c['usd_incompleto'] else 'sin precio'} | "
                 f"{_num(c['tokens'] / 1e6)} M |")
    acept = sum(c["aceptada"] for c in filas)
    verdes1 = sum(c["primer_candidato_verde"] == 1 for c in filas)
    usd = [c["usd"] for c in filas if c["usd"] and not c["usd_incompleto"]]
    L += ["", f"- Aceptadas: **{acept}/{len(filas)}**. Verdes en el candidato 1: {verdes1}/{len(filas)}.",
          f"- Mediana de construcción: {_num(statistics.median(c['minutos_construccion'] for c in filas))} min "
          f"({_num(min(c['minutos_construccion'] for c in filas))}–{_num(max(c['minutos_construccion'] for c in filas))}).",
          f"- USD de referencia: {_num(sum(usd), 2)} en {len(usd)} rutas con precio.",
          f"- Rechazos visuales: {sum(c['rechazos_visuales'] for c in filas)}. Reparaciones: "
          f"{sum(c['reparaciones'] for c in filas)}.", "", "## Fallos de la suite", "",
          "| Fábrica | Candidato | Criterios |", "|---|---:|---|"]
    for c in filas:
        for n, f in fallos_suite(prod, c["metodo"]):
            L.append(f"| {NOMBRE.get(c['metodo'], c['metodo'])} | {n} | {', '.join(f)} |")
    L += ["", "## Rechazos visuales", "", "| Fábrica | Candidato | Defecto |", "|---|---|---|"]
    for c in filas:
        for cand, d in rechazos_visuales(prod, c["metodo"]):
            L.append(f"| {NOMBRE.get(c['metodo'], c['metodo'])} | {cand} | {d[:220]} |")
    return "\n".join(L) + "\n"


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("producto")
    ap.add_argument("--salida", type=Path)
    a = ap.parse_args()
    txt = tablas(Producto(a.producto))
    if a.salida:
        a.salida.write_text(txt, encoding="utf-8")
    print(txt)
