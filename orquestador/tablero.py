"""Tablero del PRD en construcción: fábricas en filas, fases en columnas.

Uso: python3.12 fabricas/tablero.py <producto> [--html]
Con --html escribe pilotos/<producto>/TABLERO.html (se recarga sola cada 60 s) y TABLERO.md."""
import argparse
import html
import json
from pathlib import Path
import sys
import time

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import METODOS, Producto, base, historial_valido, modelo  # noqa: E402

NOMBRE = {"dark": "Dark Factory", "spec": "Spec Kit", "bmad": "BMAD", "openspec": "OpenSpec", "cc-sdd": "cc-sdd",
          "ralph": "Ralph", "openhands": "OpenHands", "mini-swe": "mini-SWE-agent"}
NOMBRE.update({"dark-gpt": "Dark Factory · GPT", "spec-gpt": "Spec Kit · GPT",
               "spec-openai": "Spec Kit · OpenAI (Astra→Sol)", "spec-google": "Spec Kit · Google (Carbon→Hydrogen)",
               "spec-google-neon": "Spec Kit · Google (Carbon→Neon)"})
FASES = ("Preparación", "Diseño / spec", "Construcción", "Pruebas (gate + suite)", "Reparación", "Revisión visual",
         "Entrega")


def _diseno(prod, m, product):
    rutas = {"spec": f"specs/{prod.id}/spec.md", "openspec": f"openspec/changes/{prod.id}/proposal.md",
             "cc-sdd": f".kiro/specs/{prod.id}/requirements.md", "bmad": f"specs/{prod.id}/stories",
             "ralph": "scripts/ralph/prd.json", "dark": None, "openhands": None, "mini-swe": None}
    rel = rutas[base(m)]
    if rel is None:
        return "➖ sin etapa propia"
    return "✅" if (product / rel).exists() else "⏳"


def fila(prod, m):
    r = prod.ruta(m)
    if not (r / "estado.json").is_file():
        return [NOMBRE[m], "⏳ en cola", "", "", "", "", "", "", "Aún no arranca"]
    st = json.loads((r / "estado.json").read_text(encoding="utf-8"))
    h, fase = st["historial"], st["fase"]
    h = historial_valido(h)  # las sesiones descartadas no cuentan como trabajo de la fábrica
    import subprocess
    vivo = subprocess.run(["pgrep", "-f", f"carril.py {prod.id} {m}$"], capture_output=True).returncode == 0
    ses = [x for x in h if x["evento"] == "construccion"]
    evs = [x for x in h if x["evento"] == "evaluacion"]
    vis = [x for x in h if x["evento"] == "revision_visual"]
    pre = [x for x in h if x["evento"] == "preflight"]
    prep = "❌ revisión previa" if pre and fase in ("sembrar", "construir") and not ses else "✅"
    diseno = _diseno(prod, m, r / "producto")
    if not ses:
        constr = ("🔨 en curso" if vivo else "⏳ en cola") if fase == "construir" else "⏳"
    else:
        constr = f"✅ {ses[0]['segundos'] / 60:.0f} min"
    if not evs:
        pruebas = ("🔨 evaluando" if vivo else "⏳ en cola") if fase == "evaluar" else "⏳"
    else:
        curva = " → ".join(str(len(x["fallidos"])) for x in evs[-5:])
        ok = len(evs) >= 2 and not evs[-1]["fallidos"] and not evs[-2]["fallidos"]
        pruebas = f"{'✅' if ok else '🔨' if fase == 'evaluar' else '❌'} fallos {curva}"
        if not evs[-1]["fallidos"] and not ok:
            pruebas = f"🔨 repitiendo verde (fallos {curva})"
    reps = max(0, len(ses) - 1)
    repar = "—" if reps == 0 else (f"🔨 {reps + 1}ª en curso" if fase == "construir" and vivo else f"{reps}")
    if fase == "visual":
        visual = "⏳ pendiente"
    elif vis:
        visual = "✅ PASS" if vis[-1]["veredicto"].endswith("PASS") else f"❌ FAIL ({sum(1 for v in vis if v['veredicto'].endswith('FAIL'))})"
    else:
        visual = ""
    entrega = "✅ cerrada" if fase == "aceptada" else ""
    estados = {"construir": "construyendo" if vivo else "en cola", "evaluar": "evaluando" if vivo else "en cola",
               "aceptada": "Aceptada", "pausa": "⏸ pausa: no converge", "bloqueada": f"⛔ {st.get('motivo', '')}",
               "error_nativo": f"⛔ {st.get('motivo', '')}", "error_evaluador": "⛔ evaluador sin Playwright"}
    activo = (sum(x["segundos"] for x in ses) + sum(x["segundos"] for x in evs)) / 60
    nota = estados.get(fase, fase) + f" · {activo:.0f} min activos"
    if evs and evs[-1]["fallidos"]:
        nota += f" · falla {', '.join(evs[-1]['fallidos'][:4])}"
    return [NOMBRE[m], prep, diseno, constr, pruebas, repar, visual, entrega, nota]


def tabla(ident):
    prod = Producto(ident)
    filas = [fila(prod, m) for m in prod.metodos]
    cerradas = sum(1 for f in filas if f[7].startswith("✅"))
    return prod, filas, cerradas


def suite(prod):
    """Estado de la suite sellada: lista, sellándose o pendiente (las fábricas arrancan cuando está sellada)."""
    if prod.sello.is_file() and "provisional" not in prod.sello.read_text(encoding="utf-8"):
        return "suite sellada ✅"
    log = prod.dir / "sellado.log"
    hechos = [l for l in log.read_text(encoding="utf-8", errors="replace").splitlines() if l.endswith("PASS")] \
        if log.is_file() else []
    total = 2 + len([d for d in (prod.dir / "evaluador/mutantes").glob("*") if d.is_dir()])
    return f"sellando la suite: {len(hechos)}/{total} evaluaciones (referencia, vacío y mutantes)" if log.is_file() \
        else "suite pendiente de sellar"


def markdown(prod, filas, cerradas):
    cab = ["Fábrica", *FASES, "Comentario"]
    out = [f"**{prod.cfg['nombre']}** · {time.strftime('%H:%M')} · {cerradas}/{len(filas)} cerradas · {suite(prod)}", "",
           "| " + " | ".join(cab) + " |", "|" + "---|" * len(cab)]
    out += ["| " + " | ".join(f) + " |" for f in filas]
    return "\n".join(out) + "\n"


def html_doc(prod, filas, cerradas):
    cab = ["Fábrica", *FASES, "Comentario"]
    rows = "".join("<tr>" + "".join(f"<td>{html.escape(c)}</td>" for c in f) + "</tr>" for f in filas)
    return (f"<!doctype html><html lang=es><meta charset=utf-8><meta http-equiv=refresh content=60>"
            f"<title>Tablero · {html.escape(prod.cfg['nombre'])}</title><style>body{{font-family:system-ui;margin:24px;"
            "background:#0b0f19;color:#e5e7eb}table{border-collapse:collapse;width:100%;font-size:14px}th,td{border:1px solid "
            "#334155;padding:8px;text-align:left;vertical-align:top}th{background:#1e293b}td:first-child{font-weight:600}"
            ".n{color:#94a3b8;font-size:13px}</style>"
            f"<h2>{html.escape(prod.cfg['nombre'])} · {cerradas}/{len(filas)} fábricas cerradas</h2><p>{html.escape(suite(prod))}</p>"
            f"<p class=n>Actualizado {time.strftime('%Y-%m-%d %H:%M:%S')} · se recarga cada 60 s</p>"
            f"<table><tr>{''.join(f'<th>{html.escape(c)}</th>' for c in cab)}</tr>{rows}</table>"
            "<p class=n>✅ hecho · 🔨 en curso · ⏳ pendiente · ❌ falló (se reintenta) · ⏸ pausa · ⛔ bloqueada · "
            "➖ la fábrica no tiene esa etapa</p></html>")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("producto")
    ap.add_argument("--html", action="store_true")
    a = ap.parse_args()
    prod, filas, cerradas = tabla(a.producto)
    md = markdown(prod, filas, cerradas)
    if a.html:
        (prod.dir / "TABLERO.md").write_text(md, encoding="utf-8")
        (prod.dir / "TABLERO.html").write_text(html_doc(prod, filas, cerradas), encoding="utf-8")
    print(md)
