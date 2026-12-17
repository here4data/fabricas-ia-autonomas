"""Métricas por carril para los informes (eficiencia, efectividad, impacto, viabilidad y autonomía real).

Uso: python3.12 fabricas/medicion.py <producto> [--json salida.json]

Fuentes: estado.json (sesiones, evaluaciones, esperas, intervenciones), recibos de uso, journal de bmad-loop,
apartados/rearmes automáticos de BMAD y el cierre. USD de referencia con la misma regla del Atlas:
Copilot = totalNanoAiu / 1e11; Claude = total_cost_usd; OpenHands = costo reportado por el adaptador;
BMAD no emite precio (se reportan sus tokens)."""
import argparse
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import CLIENTE, METODOS, Producto, base, historial_valido, modelo  # noqa: E402


def _tokens(d):
    td = d.get("tokenDetails") or {}
    return sum(v.get("tokenCount", 0) for v in td.values() if isinstance(v, dict))


def carril(prod, m):
    r = prod.ruta(m)
    if not (r / "estado.json").is_file():
        return None
    st = json.loads((r / "estado.json").read_text(encoding="utf-8"))
    h = historial_valido(st["historial"])
    ses = [x for x in h if x["evento"] == "construccion"]
    evs = [x for x in h if x["evento"] == "evaluacion"]
    usd, tokens, sin_precio = 0.0, 0, False
    for u in (r / "evidencia").glob("*.usage.json"):
        d = json.loads(u.read_text(encoding="utf-8"))
        tokens += _tokens(d)
        if d.get("totalNanoAiu") is not None:
            usd += d["totalNanoAiu"] / 1e11
        elif d.get("referenceUsd") is not None:
            usd += d["referenceUsd"]
        elif d.get("reportedUsd") is not None:
            usd += d["reportedUsd"]
    for j in (r / "producto/.bmad-loop/runs").glob("*/journal.jsonl"):
        for line in j.read_text(encoding="utf-8").splitlines():
            e = json.loads(line) if line.strip() else {}
            if e.get("kind") == "session-end" and e.get("tokens_by_model"):
                tokens += sum(v for mm in e["tokens_by_model"].values() for v in mm.values() if isinstance(v, int))
                sin_precio = sin_precio or e.get("cost_usd") is None
    cierre = next((json.loads(c.read_text(encoding="utf-8")) for c in sorted((r / "evidencia").glob("candidato-*/cierre.json"))), None)
    primer_verde = next((x["candidato"] for x in evs if not x["fallidos"]), None)
    visual_fail = sum(1 for x in h if x["evento"] == "revision_visual" and x["veredicto"].endswith("FAIL"))
    interv = [x for x in h if x["evento"] == "intervencion_operador"]
    automaticas = len(list((r / "evidencia").glob("apartados-*.json"))) + len(list((r / "evidencia").glob("rearme-*.json")))
    activo = sum(x["segundos"] for x in ses) + sum(x["segundos"] for x in evs)
    return dict(
        metodo=m, fabrica=base(m), modelo=modelo(m), cliente=CLIENTE[m], fase=st["fase"], aceptada=bool(cierre),
        sesiones=len(ses), reparaciones=max(0, len(ses) - 1), candidatos=len(evs), primer_candidato_verde=primer_verde,
        curva_fallidos=[len(x["fallidos"]) for x in evs], rechazos_visuales=visual_fail,
        minutos_construccion=round(sum(x["segundos"] for x in ses) / 60, 1),
        minutos_evaluacion=round(sum(x["segundos"] for x in evs) / 60, 1), minutos_activos=round(activo / 60, 1),
        minutos_espera_humana=round(sum(x["segundos"] for x in h if x["evento"] == "espera") / 60, 1),
        minutos_reloj=round(((cierre or {}).get("finished", h[-1]["ts"]) - st.get("inicio", h[0]["ts"])) / 60, 1),
        tokens=tokens, usd=round(usd, 2) if usd and not sin_precio else (round(usd, 2) if usd else None),
        usd_incompleto=sin_precio or (usd == 0 and tokens > 0),
        intervenciones_operador=len(interv), detalle_intervenciones=[x.get("detalle", "") for x in interv],
        acciones_automaticas=automaticas, preflight_bloqueos=sum(1 for x in h if x["evento"] == "preflight"),
        errores_nativos=1 if st["fase"] == "error_nativo" else 0, commit_entrega=(cierre or {}).get("local_commit"),
    )


def producto(ident):
    prod = Producto(ident)
    filas = [c for c in (carril(prod, m) for m in prod.metodos) if c]
    return dict(producto=prod.id, nombre=prod.cfg["nombre"], criterios=len(prod.criterios), carriles=filas)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("producto")
    ap.add_argument("--json", type=Path)
    a = ap.parse_args()
    d = producto(a.producto)
    if a.json:
        a.json.write_text(json.dumps(d, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    for c in d["carriles"]:
        print(f"{c['metodo']:9} {c['fase']:9} ses={c['sesiones']} cand={c['candidatos']} curva={c['curva_fallidos']} "
              f"activos={c['minutos_activos']}m espera={c['minutos_espera_humana']}m tokens={c['tokens']:,} "
              f"usd={c['usd']}{'*' if c['usd_incompleto'] else ''} interv={c['intervenciones_operador']}")
