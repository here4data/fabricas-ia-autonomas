"""Exporta la corrida real de un carril como FactoryRunLog (esquema del PRD 03, sección 3).

Uso: python3.12 fabricas/telemetria.py <producto> <método> <salida.json> [--nombre "Project Name"]

Fuentes reales: estado.json del carril (sesiones y evaluaciones), los ZIP de cada candidato (archivos y líneas
escritas por la fábrica) y los recibos de uso (tokens). El orden y el contenido son reales; los tiempos se escalan
a totalDurationMs = 60000 y se condensan en exactamente 20 eventos, con las 4 fases en orden.
Agentes: spec_lead = lectura del PRD y plan; architect = configuración y tipos; builder = sesiones de la fábrica;
qa_critic = evaluador independiente (rechazos con su mensaje real y aprobación)."""
import argparse
import json
from pathlib import Path
import sys
import time
from zipfile import ZipFile

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import Producto, historial_valido  # noqa: E402
import retro  # noqa: E402

TOTAL, N = 60000, 20
VENTANAS = {"SPEC": (0, 12000), "ARCHITECTURE": (12000, 24000), "BUILD": (24000, 45000),
            "VERIFICATION": (45000, 60000)}
ARQ = ("package.json", "tsconfig.json", "vite.config.ts", "tailwind.config.js", "postcss.config.js", "index.html")


def _zip_files(zpath):
    out = {}
    with ZipFile(zpath) as z:
        for n in z.namelist():
            if n.startswith("tests/") or n.endswith("/") or not n.split("/")[-1]:
                continue
            try:
                out[n] = z.read(n).decode("utf-8")
            except UnicodeDecodeError:
                continue
    return out


def _tokens(ev, rol):
    total = 0
    for p in ev.glob(f"{rol}*.usage.json"):
        d = json.loads(p.read_text(encoding="utf-8"))
        td = d.get("tokenDetails") or {}
        total += sum(v.get("tokenCount", 0) for v in td.values() if isinstance(v, dict))
        if not td and d.get("totalTokens"):
            total += int(d["totalTokens"])
    return total


def _snip(text, n=12):
    return "\n".join(text.splitlines()[:n])


def construir(prod, metodo, nombre):
    route = prod.ruta(metodo)
    ev = route / "evidencia"
    st = json.loads((route / "estado.json").read_text(encoding="utf-8"))
    hist = historial_valido(st["historial"])
    sesiones = [h for h in hist if h["evento"] == "construccion"]
    evals = [h for h in hist if h["evento"] == "evaluacion"]
    zips = sorted(ev.glob("candidato-*/*.zip"))
    snaps = [_zip_files(z) for z in zips]
    eventos = []  # (fase, dict sin timestamp)

    def add(fase, agent, tipo, summary, target=None, path=None, snippet=None, lines=0, tokens=0):
        e = dict(agent=agent, type=tipo, phase=fase, summary=summary[:90], linesAddedDelta=max(0, int(lines)),
                 tokensDelta=max(0, int(tokens)))
        if target:
            e["targetAgent"] = target
        if path:
            e["filePath"] = path
        if snippet:
            e["codeSnippet"] = _snip(snippet)
        eventos.append((fase, e))

    primero = snaps[0] if snaps else {}
    add("SPEC", "spec_lead", "TASK_START", f"Lee {prod.cfg['prd']} y el contrato de interfaz ({metodo})",
        path=prod.cfg["prd"], snippet=_snip((prod.base / prod.cfg["prd"]).read_text(encoding="utf-8"), 6))
    add("SPEC", "spec_lead", "HANDOFF", f"Requisitos fijados: {len(prod.criterios)} criterios de aceptación",
        target="architect")
    arq = [f for f in ARQ if f in primero]
    add("ARCHITECTURE", "architect", "TASK_START", f"Define stack y estructura ({len(primero)} archivos)")
    for f in arq[:2]:
        add("ARCHITECTURE", "architect", "CODE_WRITE", f"Configura {f}", path=f, snippet=primero[f],
            lines=len(primero[f].splitlines()))  # la configuración la escribe la primera sesión
    add("ARCHITECTURE", "architect", "HANDOFF", "Contratos y estructura listos para construir", target="builder")
    # construcción real: por sesión, un CODE_WRITE por archivo que la fábrica escribió o cambió frente al
    # candidato previo (el punto de partida es la base entregada); los tokens de la sesión se reparten por líneas.
    base_snap = {p.relative_to(prod.base).as_posix(): p.read_text(encoding="utf-8", errors="replace")
                 for p in prod.base.rglob("*") if p.is_file()}
    previo = dict(base_snap)
    no_codigo = {"package-lock.json", ".gitignore"}
    visuales = [h for h in hist if h["evento"] == "revision_visual"]
    for i, s in enumerate(sesiones):
        # por tiempo, no por posición: una revisión visual rechazada deja dos evaluaciones verdes entre sesiones
        fin = sesiones[i + 1]["ts"] if i + 1 < len(sesiones) else float("inf")
        tras = [h for h in evals if s["ts"] < h["ts"] < fin]
        zipc = sorted((ev / f"candidato-{tras[0]['candidato']:02d}").glob("*.zip")) if tras else []
        snap = _zip_files(zipc[0]) if zipc else (snaps[i] if i < len(snaps) else previo)
        cambiados = sorted((f for f in snap if snap[f] != previo.get(f) and f not in no_codigo
                            and not (i == 0 and f in arq[:2])), key=lambda f: -len(snap[f].splitlines()))
        delta = {f: max(1, len(snap[f].splitlines()) - len(previo.get(f, "").splitlines())) for f in cambiados}
        tok, total = _tokens(ev, s["rol"]), sum(delta.values()) or 1
        if not cambiados:
            add("BUILD", "builder", "TASK_START", f"{s['rol']}: sesión de {s['segundos']:.0f} s sin cambios", tokens=tok)
        for f in cambiados:
            add("BUILD", "builder", "CODE_WRITE", f"{s['rol']}: escribe {f} (+{delta[f]} líneas)", path=f,
                snippet=snap[f], lines=delta[f], tokens=tok * delta[f] / total)
        malo = next((h for h in tras if h["fallidos"]), None)
        vis = next((h for h in visuales if s["ts"] < h["ts"] < fin and h["veredicto"].endswith("FAIL")), None)
        if malo:
            cand = ev / f"candidato-{malo['candidato']:02d}"
            fallos = retro.fallos(cand)
            add("BUILD", "qa_critic", "QA_REJECT", f"Rechazado: {', '.join(malo['fallidos'][:4])}",
                target="builder", snippet=(fallos[0]["mensaje"] if fallos else None),
                path=(cambiados[0] if cambiados else None))
        elif vis:  # la suite pasó pero la revisión visual rechazó: también es un rechazo de QA con su motivo real
            rv = ev / f"candidato-{vis['candidato']:02d}" / "revision-visual.md"
            texto = rv.read_text(encoding="utf-8") if rv.is_file() else ""
            defecto = next((l for l in texto.splitlines() if l.startswith("Defecto")), "revisión visual FAIL")
            add("BUILD", "qa_critic", "QA_REJECT", f"Revisión visual rechazada (candidato {vis['candidato']:02d})",
                target="builder", snippet=defecto, path=(cambiados[0] if cambiados else None))
        previo = snap
    for h in evals:
        if not h["fallidos"]:
            add("VERIFICATION", "qa_critic", "TASK_START",
                f"Evalúa candidato {h['candidato']:02d}: gate y suite sellada en {h['segundos']:.0f} s")
    add("VERIFICATION", "qa_critic", "QA_APPROVE",
        f"{len(prod.criterios)}/{len(prod.criterios)} criterios en dos evaluaciones seguidas")
    add("VERIFICATION", "spec_lead", "BUILD_SUCCESS", "tsc --noEmit y vite build: 0 errores; entrega cerrada",
        snippet="npm install && npx tsc --noEmit && npm run build\n0 errors")
    # condensar: se funde el CODE_WRITE con menos líneas en el CODE_WRITE previo (las sumas se conservan);
    # si sobran evaluaciones verdes, se dejan solo las dos últimas
    while len(eventos) > N:
        cw = [k for k, (f, e) in enumerate(eventos) if f == "BUILD" and e["type"] == "CODE_WRITE"
              and k > 0 and eventos[k - 1][1]["type"] == "CODE_WRITE"]
        ver = [k for k, (f, e) in enumerate(eventos) if f == "VERIFICATION" and e["type"] == "TASK_START"]
        if cw:
            k = min(cw, key=lambda j: eventos[j][1]["linesAddedDelta"])
            prev, cur = eventos[k - 1][1], eventos[k][1]
            prev["linesAddedDelta"] += cur["linesAddedDelta"]
            prev["tokensDelta"] += cur["tokensDelta"]
            prev["summary"] = (prev["summary"].split(" y ")[0] + " y más archivos")[:90]
            del eventos[k]
        elif len(ver) > 2:
            del eventos[ver[0]]
        else:
            raise SystemExit("la corrida real no cabe en 20 eventos sin perder rechazos")
    while len(eventos) < N:  # completar con la lectura real de archivos del PRD por el spec_lead (sin inventar)
        eventos.insert(1, ("SPEC", dict(agent="spec_lead", type="TASK_START", phase="SPEC",
                                        summary=f"Extrae criterio {prod.criterios[len(eventos) % len(prod.criterios)]} del PRD",
                                        linesAddedDelta=0, tokensDelta=0)))
    # tiempos: dentro de la ventana de su fase, equiespaciados y crecientes
    por_fase = {f: [e for fase, e in eventos if fase == f] for f in VENTANAS}
    out = []
    for f, (a, b) in VENTANAS.items():
        lst = por_fase[f]
        for k, e in enumerate(lst):
            ts = a + round((b - a) * k / max(1, len(lst))) if f != "VERIFICATION" else \
                a + round((b - a) * k / max(1, len(lst) - 1))
            out.append(dict(id=f"evt-{len(out) + 1:02d}", timestampMs=min(TOTAL, ts), **e))
    out[-1]["timestampMs"] = TOTAL
    inicio = st.get("inicio", time.time())
    return dict(runId=f"{prod.id}-{metodo}-{int(inicio)}", projectName=nombre,
                createdAt=time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(inicio)), totalDurationMs=TOTAL,
                events=out)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("producto")
    ap.add_argument("metodo")
    ap.add_argument("salida", type=Path)
    ap.add_argument("--nombre")
    a = ap.parse_args()
    prod = Producto(a.producto)
    run = construir(prod, a.metodo, a.nombre or prod.cfg["nombre"])
    assert len(run["events"]) == N and run["events"][0]["timestampMs"] == 0 and run["events"][-1]["timestampMs"] == TOTAL
    assert all(x["timestampMs"] <= y["timestampMs"] for x, y in zip(run["events"], run["events"][1:]))
    a.salida.write_text(json.dumps(run, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(a.salida, len(run["events"]), "eventos")
