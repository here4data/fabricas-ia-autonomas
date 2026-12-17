"""Telemetría v2: los pasos REALES de cada fábrica, reconstruidos desde sus propios registros (factory-replay/2).

Uso: python3.12 fabricas/telemetria_v2.py <producto> [métodos...]   -> pilotos/<p>/runs/replay-<m>.json
     python3.12 fabricas/telemetria_v2.py --bundle <salida.json> <producto>...   -> todas las réplicas en un archivo

A diferencia de telemetria.py (20 eventos repartidos en 60 s entre 4 agentes ficticios), aquí cada evento sale de
un registro con hora:
- llamadas a herramientas de Copilot (~/.copilot/session-state/<uuid>/events.jsonl, sesión emparejada por cwd)
  y de Claude Code (~/.claude/projects/<ruta>/<sesión>.jsonl, más sus subagentes);
- pasos de mini-SWE-agent (<rol>.trayectoria.json);
- registros nativos: pipeline Dark (dark-events-<rol>.jsonl), workflow Spec Kit (.specify/workflows/runs),
  journal de bmad-loop, validaciones OpenSpec;
- el carril: sesiones, evaluaciones del evaluador independiente, revisiones visuales y esperas (estado.json).
Las sesiones descartadas por defectos del orquestador se excluyen (comun.historial_valido). Los tokens y USD de
cada sesión salen de sus *.usage.json (mismo cálculo que medicion.py) y se reparten entre los eventos de esa sesión.
Huecos conocidos: OpenHands borra su conversación Canvas (se usan los transcripts ACP de Claude Code); los
archivos de validación de OpenSpec solo tienen hora de modificación."""
import argparse
from datetime import datetime
import json
from pathlib import Path
import re
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import CLIENTE, PILOTOS, Producto, base, historial_valido, modelo  # noqa: E402
import medicion  # noqa: E402
from tablero import NOMBRE  # noqa: E402

COPILOT = Path.home() / ".copilot/session-state"
CLAUDE = Path.home() / ".claude/projects"
MAX_EVENTOS = 320

COMUNES = [("evaluador", "Evaluador independiente", "EVAL"), ("visual", "Revisión visual", "VISUAL")]
ETAPAS = {
    "dark": [("pipeline", "Pipeline DOT (Dark)", "SESSION"), ("explorar", "Worker · explora", "TOOL"),
             ("implementar", "Worker · implementa", "FILE"), ("gate", "Worker · gate", "GATE")],
    "spec": [("workflow", "specify workflow", "SESSION"), ("explorar", "Lee PRD y contrato", "TOOL"),
             ("spec", "spec.md", "FILE"), ("plan", "plan.md", "FILE"), ("tasks", "tasks.md", "FILE"),
             ("implementar", "implement", "FILE"), ("gate", "gate", "GATE")],
    "bmad": [("loop", "bmad-loop", "SESSION"), ("historia", "Historia", "SESSION"), ("dev", "Sesión dev", "FILE"),
             ("revisores", "4 revisores", "SESSION"), ("verify", "verify", "GATE"), ("decision", "Decisión", "SESSION")],
    "openspec": [("init", "openspec init", "CMD"), ("explorar", "Lee PRD y contrato", "TOOL"),
                 ("proposal", "proposal.md", "FILE"), ("design", "design.md", "FILE"), ("tasks", "tasks.md", "FILE"),
                 ("specs", "specs/", "FILE"), ("implementar", "Implementa", "FILE"), ("gate", "gate", "GATE"),
                 ("validate", "openspec validate", "CMD")],
    "cc-sdd": [("explorar", "Lee PRD y contrato", "TOOL"), ("requirements", "requirements.md", "FILE"),
               ("design", "design.md", "FILE"), ("tasks", "tasks.md", "FILE"), ("impl", "/kiro-impl", "FILE"),
               ("revision", "Revisión independiente (subagente)", "SESSION"), ("gate", "gate", "GATE")],
    "ralph": [("prd", "prd.json", "FILE"), ("iteracion", "Iteración ralph.sh", "SESSION"),
              ("explorar", "Explora", "TOOL"), ("implementar", "Implementa", "FILE"), ("gate", "gate", "GATE"),
              ("progreso", "progress.txt + commit", "FILE")],
    "openhands": [("acp", "Conversación ACP", "SESSION"), ("explorar", "Agente · explora", "TOOL"),
                  ("implementar", "Agente · implementa", "FILE"), ("gate", "Agente · gate", "GATE")],
    "mini-swe": [("bucle", "Bucle bash", "SESSION"), ("explorar", "Paso · explora", "TOOL"),
                 ("implementar", "Paso · escribe", "FILE"), ("gate", "Paso · gate", "GATE"), ("submit", "Submit", "CMD")],
}
GATE = re.compile(r"\b(npm (install|ci|run|test)|npx (tsc|vite|playwright)|tsc\b|vite build|node --test|vitest|pytest)")
LEER = re.compile(r"^\s*(cd [^&;]+(&&|;)\s*)*(cat|ls|head|tail|grep|rg|find|wc|sed -n|git (status|log|diff|show|ls-files)|pwd|tree|echo)\b")
ESCRIBIR_TOOLS = {"Write", "Edit", "MultiEdit", "NotebookEdit", "create", "edit", "str_replace", "apply_patch",
                  "write", "str_replace_editor", "insert"}
LEER_TOOLS = {"Read", "Grep", "Glob", "LS", "view", "read", "grep", "glob", "ls", "fetch", "web_fetch", "TodoWrite",
              "report_intent", "think", "update_todo"}


def iso(s):
    return datetime.fromisoformat(s.replace("Z", "+00:00")).timestamp()


def _rel(path, product):
    p = str(path or "")
    pr = str(product) + "/"
    return p[len(pr):] if p.startswith(pr) else p.replace("\\", "/").split("/producto/")[-1]


# --- fuentes de llamadas a herramientas ------------------------------------------------------------------------
def copilot_tools(product):
    out = []
    for ws in COPILOT.glob("*/workspace.yaml"):
        txt = ws.read_text(encoding="utf-8", errors="replace")
        m = re.search(r"^cwd: (.+)$", txt, re.M)
        if not m or m.group(1).strip().rstrip("/") != str(product):
            continue
        evf = ws.parent / "events.jsonl"
        if not evf.is_file():
            continue
        sid = ws.parent.name[:8]
        for line in evf.read_text(encoding="utf-8", errors="replace").splitlines():
            try:
                e = json.loads(line)
            except json.JSONDecodeError:
                continue
            d = e.get("data") or {}
            if e.get("type") == "tool.execution_start":
                a = d.get("arguments") or {}
                if isinstance(a, str):  # gpt-6.2-sol a veces manda los argumentos como texto JSON
                    try:
                        a = json.loads(a)
                    except json.JSONDecodeError:
                        a = {"command": a}
                if not isinstance(a, dict):
                    a = {}
                out.append(dict(ts=iso(e["timestamp"]), tool=d.get("toolName", "?"), path=a.get("path") or a.get("file_path"),
                                command=a.get("command"), sesion=f"copilot:{sid}", modelo=d.get("model")))
            elif e.get("type") in ("subagent.started", "subagent.completed"):
                out.append(dict(ts=iso(e["timestamp"]), tool="subagent", subagente=d.get("agentDescription") or
                                d.get("agentName") or "subagente", fin=e["type"].endswith("completed"),
                                sesion=f"copilot:{sid}", modelo=d.get("model")))
    return out


def claude_tools(product):
    out = []
    carpeta = CLAUDE / ("-" + str(product).strip("/").replace("/", "-").replace("_", "-"))
    if not carpeta.is_dir():
        return out
    for f in list(carpeta.glob("*.jsonl")) + list(carpeta.glob("*/subagents/*.jsonl")):
        sub = f.parent.name == "subagents"
        sid = (f.parent.parent.name if sub else f.stem)[:8]
        for line in f.read_text(encoding="utf-8", errors="replace").splitlines():
            try:
                e = json.loads(line)
            except json.JSONDecodeError:
                continue
            if e.get("type") != "assistant" or "timestamp" not in e:
                continue
            for c in (e.get("message") or {}).get("content") or []:
                if isinstance(c, dict) and c.get("type") == "tool_use":
                    i = c.get("input") or {}
                    out.append(dict(ts=iso(e["timestamp"]), tool=c.get("name", "?"), path=i.get("file_path") or i.get("path"),
                                    command=i.get("command"), skill=i.get("skill") or i.get("command") if c.get("name") == "Skill" else None,
                                    subagente="subagente" if sub else None, sesion=f"claude:{sid}",
                                    modelo=(e.get("message") or {}).get("model")))
    return out


def mini_tools(ev):
    out = []
    for t in ev.glob("*.trayectoria.json"):
        d = json.loads(t.read_text(encoding="utf-8"))
        for msg in d.get("messages", []):
            x = msg.get("extra") or {}
            if msg.get("role") == "assistant" and x.get("timestamp"):
                for a in x.get("actions") or [{"command": ""}]:
                    out.append(dict(ts=float(x["timestamp"]), tool="bash", command=a.get("command", ""),
                                    sesion=f"mini:{t.stem.split('.')[0]}", modelo="sonnet"))
    return out


# --- clasificación por fábrica ----------------------------------------------------------------------------------
def clasificar(f, t, product, pid):
    """(etapa, tipo, resumen) de una llamada a herramienta según el flujo de la fábrica f."""
    tool, cmd = t["tool"], (t.get("command") or "").strip()
    rel = _rel(t.get("path"), product)
    if tool == "subagent":
        etapa = "revisores" if f == "bmad" and not re.search(r"implement", t["subagente"], re.I) else (
            "dev" if f == "bmad" else "revision" if f == "cc-sdd" else "implementar")
        return etapa, "SESSION", f"{'Termina' if t.get('fin') else 'Lanza'} subagente: {t['subagente']}"[:120]
    if tool == "Skill" or (t.get("skill") and "kiro" in str(t.get("skill"))):
        sk = str(t.get("skill") or "")
        etapa = next((k for k in ("requirements", "design", "tasks") if k in sk), "impl" if "impl" in sk else "explorar")
        return (etapa if f == "cc-sdd" else "explorar"), "SESSION", f"Skill {sk}"[:120]
    if t.get("subagente") and f == "cc-sdd":
        etapa_sub = "revision"
    else:
        etapa_sub = None
    if tool in ESCRIBIR_TOOLS:
        objetivo = rel or "archivo"
        return etapa_sub or etapa_archivo(f, objetivo, pid), "FILE", f"Escribe {objetivo}"[:120]
    escritos = destinos_bash(cmd) if tool in ("bash", "Bash", "shell") else []
    if escritos:  # heredocs y redirecciones: OpenHands y mini-SWE escriben proyectos enteros así
        etapa = etapa_sub or etapa_archivo(f, escritos[0], pid)
        lista = ", ".join(escritos[:4]) + ("…" if len(escritos) > 4 else "")
        return etapa, "FILE", (f"Escribe {len(escritos)} archivos por bash: {lista}" if len(escritos) > 1
                               else f"Escribe {escritos[0]} por bash")[:160]
    if tool in ("bash", "Bash", "shell") and re.search(r"python3? -? *-?\s*<<|python3? -c", cmd) and re.search(
            r"\.write(_text)?\(|open\([^)]*['\"]w", cmd):
        return etapa_sub or etapa_archivo(f, "src/", pid), "FILE", "Edita archivos con un script Python"
    if f == "openspec" and "openspec" in cmd and "validate" in cmd:
        return "validate", "CMD", cmd[:120]
    if f == "openspec" and "openspec init" in cmd:
        return "init", "CMD", cmd[:120]
    if f == "ralph" and re.search(r"git (add|commit)", cmd):
        return "progreso", "CMD", cmd[-120:]
    if cmd and GATE.search(cmd):
        return (etapa_sub or ("verify" if f == "bmad" else "gate")), "GATE", GATE.search(cmd).group(0)
    if tool in LEER_TOOLS or (tool in ("bash", "Bash", "shell") and (not cmd or LEER.search(cmd))):
        etapa = etapa_sub or ("dev" if f == "bmad" else "iteracion" if f == "ralph" and False else "explorar")
        etapa = "explorar" if etapa == "iteracion" else etapa
        que = rel or cmd
        return etapa, "TOOL", f"Lee {que}"[:120] if que else f"{tool}"
    etapa = etapa_sub or ("dev" if f == "bmad" else "implementar" if f not in ("cc-sdd",) else "impl")
    return etapa, "CMD", (cmd or tool)[:120]


def destinos_bash(cmd):
    """Archivos que un comando bash escribe con > o tee (heredocs incluidos), sin /dev/null ni descriptores."""
    vistos = []
    for d in re.findall(r"(?:^|[\s;&|])(?:>{1,2}|tee(?:\s+-a)?)\s*['\"]?([\w./@-]+\.[A-Za-z0-9]{1,5})['\"]?", cmd):
        if not d.startswith("/dev/") and not d.startswith("/tmp/") and d not in vistos:
            vistos.append(d)
    return vistos


def etapa_archivo(f, rel, pid):
    rel = rel.replace("\\", "/")
    if f == "spec":
        for k in ("spec", "plan", "tasks"):
            if rel.endswith(f"specs/{pid}/{k}.md") or re.search(rf"specs/[^/]+/{k}\.md$", rel):
                return k
    if f == "openspec" and "openspec/changes/" in rel:
        if "/specs/" in rel:
            return "specs"
        for k in ("proposal", "design", "tasks"):
            if rel.endswith(f"{k}.md"):
                return k
    if f == "cc-sdd" and ".kiro/specs/" in rel:
        for k in ("requirements", "design", "tasks"):
            if rel.endswith(f"{k}.md"):
                return k
        return "requirements"
    if f == "ralph" and re.search(r"scripts/ralph/(prd\.json|progress\.txt)$", rel):
        return "prd" if rel.endswith("prd.json") else "progreso"
    if f == "bmad":
        return "dev"
    if f == "cc-sdd":
        return "impl"
    return "implementar"


# --- registros nativos del carril y de cada fábrica ----------------------------------------------------------------
def nativos(f, route, product):
    ev, out = route / "evidencia", []
    if f == "dark":
        for p in sorted(ev.glob("dark-events-*.jsonl")):
            rol = p.stem.replace("dark-events-", "")
            for line in p.read_text(encoding="utf-8").splitlines():
                e = json.loads(line)
                if e.get("event") in ("run_start", "node_start", "node_complete", "run_end"):
                    out.append(dict(ts=e["ts"], etapa="pipeline", tipo="SESSION", actor="dark-factory",
                                    summary=f"{rol}: {e['event']} {e.get('node', '')}".strip()))
    if f == "spec":
        for p in sorted(product.glob(".specify/workflows/runs/*/log.jsonl")):
            for line in p.read_text(encoding="utf-8").splitlines():
                e = json.loads(line)
                out.append(dict(ts=iso(e["timestamp"]), etapa="workflow", tipo="SESSION", actor="specify",
                                summary=f"workflow {e['event']} {e.get('step_id', '')}".strip()))
    if f == "bmad":
        nombres = {"run-start": "loop", "run-paused": "loop", "run-resume": "loop", "story-start": "historia",
                   "story-escalated": "historia", "story-done": "historia", "session-start": "dev", "session-end": "dev",
                   "verify-command-result": "verify", "dev-decision": "decision", "rollback-auto": "decision"}
        for p in sorted(product.glob(".bmad-loop/runs/*/journal.jsonl")):
            for line in p.read_text(encoding="utf-8").splitlines():
                e = json.loads(line) if line.strip() else {}
                k = e.get("kind")
                if k in nombres:
                    det = e.get("action") or e.get("status") or e.get("story_key") or ""
                    out.append(dict(ts=e["ts"], etapa=nombres[k], tipo="GATE" if k.startswith("verify") else "SESSION",
                                    actor="bmad-loop", summary=f"{k} {det}".strip()[:120],
                                    tokensSesion=e.get("tokens") if k == "session-end" else None))
    if f == "openspec":
        for p in sorted(ev.glob("openspec-validate-*.json")):
            code = json.loads(p.read_text(encoding="utf-8")).get("code")
            out.append(dict(ts=p.stat().st_mtime, etapa="validate", tipo="CMD", actor="openspec",
                            summary=f"openspec validate --strict ({'OK' if code == 0 else 'falla'})"))
    if f == "mini-swe":
        for p in sorted(ev.glob("*.trayectoria.json")):
            d = json.loads(p.read_text(encoding="utf-8"))
            if d.get("info", {}).get("exit_status"):
                out.append(dict(ts=p.stat().st_mtime, etapa="submit", tipo="CMD", actor="mini-swe-agent",
                                summary=f"{p.stem.split('.')[0]}: {d['info']['exit_status']}"))
    if f == "ralph":
        for p in sorted(ev.glob("*.start.json")):
            rol = p.name.split(".")[0]
            out.append(dict(ts=json.loads(p.read_text())["started"], etapa="iteracion", tipo="SESSION",
                            actor="ralph.sh", summary=f"{rol}: ralph.sh --tool claude 3 · iteración 1"))
    if f == "openhands":
        for p in sorted(ev.glob("*.start.json")):
            rol = p.name.split(".")[0]
            out.append(dict(ts=json.loads(p.read_text())["started"], etapa="acp", tipo="SESSION",
                            actor="agent-canvas", summary=f"{rol}: POST /api/conversations (agente claude-agent-acp)"))
    if f == "ralph":
        prd = product / "scripts/ralph/prd.json"
        if prd.is_file():
            out.append(dict(ts=prd.stat().st_mtime, etapa="prd", tipo="FILE", actor="ralph.sh",
                            summary="prd.json: historias de usuario"))
    return out


def _usd_tokens(u):
    d = json.loads(u.read_text(encoding="utf-8"))
    usd = d.get("totalNanoAiu", 0) / 1e11 if d.get("totalNanoAiu") is not None else (
        d.get("referenceUsd") or d.get("reportedUsd") or 0)
    return usd, medicion._tokens(d)


def construir(prod, m):
    route, f = prod.ruta(m), base(m)
    product, ev = route / "producto", route / "evidencia"
    st = json.loads((route / "estado.json").read_text(encoding="utf-8"))
    h = historial_valido(st["historial"])
    sesiones = [x for x in h if x["evento"] == "construccion"]
    ventanas = [(x["ts"] - x["segundos"] - 3, x["ts"] + 3, x["rol"]) for x in sesiones]
    con_construccion = {x["rol"] for x in st["historial"] if x["evento"] == "construccion"}
    for sj in ev.glob("*.start.json"):  # roles sin evento de construcción (p. ej. el 'plan' de cc-sdd)
        rol = sj.name.split(".")[0]
        rj = ev / f"{rol}.result.json"
        if rol not in con_construccion and rj.is_file():
            t0s = json.loads(sj.read_text())["started"]
            ventanas.append((t0s - 3, t0s + json.loads(rj.read_text())["seconds"] + 3, rol))
            sesiones.append(dict(rol=rol, ts=t0s + json.loads(rj.read_text())["seconds"],
                                 segundos=json.loads(rj.read_text())["seconds"], sin_carril=True))

    def rol_de(ts):
        return next((r for a, b, r in ventanas if a <= ts <= b), None)

    eventos = []
    for x in sesiones:
        eventos.append(dict(ts=x["ts"] - x["segundos"], etapa=ETAPAS[f][0][0], tipo="REPAIR" if x["rol"] != "build" else "SESSION",
                            actor="carril", summary=f"Sesión {x['rol']} ({CLIENTE[m]}, {modelo(m)})", rol=x["rol"]))
    llamadas = (copilot_tools(product) if CLIENTE[m] == "copilot" else []) + \
        (claude_tools(product) if CLIENTE[m] == "claude" and f != "mini-swe" else []) + (mini_tools(ev) if f == "mini-swe" else [])
    for t in llamadas:
        r = rol_de(t["ts"])
        if r is None:  # fuera de toda sesión válida: sesión descartada o ajena
            continue
        etapa, tipo, resumen = clasificar(f, t, product, prod.id)
        ec = dict(ts=t["ts"], etapa=etapa, tipo=tipo, actor=t["sesion"], summary=resumen, rol=r)
        if t.get("path"):
            ec["filePath"] = _rel(t["path"], product)
        elif tipo == "FILE" and t.get("command") and destinos_bash(t["command"]):
            ec["filePath"] = destinos_bash(t["command"])[0]  # escrito por bash (heredoc o redirección)
        if t.get("command"):
            ec["command"] = t["command"][:300]
        eventos.append(ec)
    for n in nativos(f, route, product):
        r = rol_de(n["ts"])
        if r is not None or n["etapa"] in ("validate", "submit"):
            n["rol"] = r
            eventos.append(n)
    for x in h:
        if x["evento"] == "evaluacion":
            eventos.append(dict(ts=x["ts"] - x["segundos"], etapa="evaluador", tipo="EVAL", actor="evaluador",
                                summary=f"Evalúa candidato {x['candidato']}", candidato=x["candidato"]))
            eventos.append(dict(ts=x["ts"], etapa="evaluador", tipo="EVAL", actor="evaluador",
                                summary=(f"Candidato {x['candidato']}: todos los criterios en verde" if not x["fallidos"]
                                         else f"Candidato {x['candidato']}: fallan {', '.join(x['fallidos'])}"),
                                candidato=x["candidato"], fallidos=x["fallidos"]))
        elif x["evento"] == "revision_visual":
            rv = ev / f"candidato-{x['candidato']:02d}/revision-visual.md"
            defecto = ""
            if rv.is_file():
                defecto = next((ln.split(":", 1)[1].strip() for ln in rv.read_text(encoding="utf-8-sig").splitlines()
                                if ln.startswith("Defecto")), "")
            ok = x["veredicto"].endswith("PASS")
            eventos.append(dict(ts=x["ts"], etapa="visual", tipo="VISUAL", actor="revisor humano",
                                summary=("Revisión visual: PASS" if ok else f"Revisión visual: FAIL · {defecto}")[:220],
                                candidato=x["candidato"], veredicto="PASS" if ok else "FAIL"))
        elif x["evento"] == "espera":
            eventos.append(dict(ts=x["ts"], etapa="visual", tipo="WAIT", actor="revisor humano",
                                summary=f"Espera {x.get('motivo', '')} ({x['segundos'] / 60:.1f} min)"[:120]))
    eventos.sort(key=lambda e: e["ts"])
    eventos = compactar(eventos)
    # tokens/USD: el total de cada sesión (sus *.usage.json) repartido entre sus eventos
    for x in sesiones:
        usd = tok = 0
        for u in ev.glob(f"{x['rol']}.usage.json"):
            usd, tok = _usd_tokens(u)
        propios = [e for e in eventos if e.get("rol") == x["rol"] and e["tipo"] not in ("EVAL", "VISUAL", "WAIT")]
        if f == "bmad":
            tok = sum(e.get("tokensSesion") or 0 for e in eventos if e.get("rol") == x["rol"])
        for e in propios:
            e["tokensDelta"] = round(tok / len(propios)) if propios else 0
            e["usdDelta"] = round(usd / len(propios), 5) if propios else 0
    t0 = eventos[0]["ts"]
    med = medicion.carril(prod, m)
    salida = []
    for i, e in enumerate(eventos):
        o = {k: v for k, v in e.items() if k not in ("ts", "tokensSesion") and v not in (None, "")}
        o["id"], o["tMs"] = f"e{i:03d}", int(round((e["ts"] - t0) * 1000))
        salida.append(o)
    etapas = [dict(id=i, label=l, tipo=t) for i, l, t in ETAPAS[f] + COMUNES]
    return {"schema": "factory-replay/2", "prd": {"id": prod.id, "nombre": prod.cfg["nombre"]},
            "factory": {"id": m, "base": f, "nombre": NOMBRE.get(m, m), "cliente": CLIENTE[m], "modelo": modelo(m),
                        "etapas": etapas},
            "startedAt": datetime.fromtimestamp(t0).astimezone().isoformat(timespec="seconds"),
            "totalDurationMs": salida[-1]["tMs"] + 1000, "events": salida,
            "resultado": {"aceptada": med["aceptada"], "curva": med["curva_fallidos"],
                          "rechazosVisuales": med["rechazos_visuales"], "minutos": med["minutos_construccion"],
                          "usd": med["usd"] if not med["usd_incompleto"] else None, "tokens": med["tokens"]}}


def compactar(eventos):
    """Une lecturas consecutivas de la misma etapa y sesión (< 60 s) y limita el total a MAX_EVENTOS."""
    out = []
    for e in eventos:
        p = out[-1] if out else None
        if (p and e["tipo"] == "TOOL" and p["tipo"] == "TOOL" and p["etapa"] == e["etapa"] and p["actor"] == e["actor"]
                and e["ts"] - p.get("_ultimo", p["ts"]) < 60):
            p["_n"] = p.get("_n", 1) + 1
            p["_ultimo"] = e["ts"]
            p["summary"] = f"Lee {p['_n']} archivos o salidas"
            p.pop("filePath", None)
            p.pop("command", None)
            continue
        out.append(dict(e))
    while len(out) > MAX_EVENTOS:  # une pares de TOOL vecinos hasta caber
        i = next((k for k in range(1, len(out)) if out[k]["tipo"] == "TOOL" and out[k - 1]["tipo"] == "TOOL"), None)
        if i is None:
            break
        out[i - 1]["_n"] = out[i - 1].get("_n", 1) + out[i].get("_n", 1)
        out[i - 1]["summary"] = f"Lee {out[i - 1]['_n']} archivos o salidas"
        del out[i]
    for e in out:
        e.pop("_n", None)
        e.pop("_ultimo", None)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("productos", nargs="+")
    ap.add_argument("--bundle", type=Path)
    a = ap.parse_args()
    if a.bundle:
        todas = []
        for ident in a.productos:
            prod = Producto(ident)
            for m in prod.metodos:
                p = prod.dir / "runs" / f"replay-{m}.json"
                if p.is_file():
                    todas.append(json.loads(p.read_text(encoding="utf-8")))
        a.bundle.write_text(json.dumps(todas, ensure_ascii=False), encoding="utf-8")
        print(f"{a.bundle}: {len(todas)} réplicas, {a.bundle.stat().st_size // 1024} KB")
        return
    prod = Producto(a.productos[0])
    (prod.dir / "runs").mkdir(exist_ok=True)
    for m in a.productos[1:] or prod.metodos:
        if not (prod.ruta(m) / "estado.json").is_file():
            continue
        r = construir(prod, m)
        dest = prod.dir / "runs" / f"replay-{m}.json"
        dest.write_text(json.dumps(r, ensure_ascii=False, indent=1), encoding="utf-8")
        tipos = {}
        for e in r["events"]:
            tipos[e["etapa"]] = tipos.get(e["etapa"], 0) + 1
        print(f"{m}: {len(r['events'])} eventos, {r['totalDurationMs'] / 60000:.1f} min · {tipos}")


if __name__ == "__main__":
    main()
