"""Una sesión de construcción por cliente, con recibo de uso y límite de tiempo. Sin API keys.

Uso: python3.12 fabricas/puentes.py <copilot|claude|openhands> <ruta> <rol> [--bash 'Bash(...)' ...]

Cada sesión lee evidencia/<rol>.prompt.txt y escribe <rol>.start.json, <rol>.result.json y <rol>.usage.json."""
import argparse
import json
import os
from pathlib import Path
import signal
import subprocess
import sys
import time
from urllib.request import Request, urlopen

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import BIN, ENV  # noqa: E402

CANVAS = "http://127.0.0.1:18765"


def _run(cmd, cwd, out_path, err_path, seconds):
    with open(out_path, "x", encoding="utf-8") as out, open(err_path, "x", encoding="utf-8") as err:
        child = subprocess.Popen(cmd, cwd=cwd, stdin=subprocess.DEVNULL, stdout=out, stderr=err, env=ENV,
                                 start_new_session=True)
        try:
            return child.wait(timeout=seconds)
        except subprocess.TimeoutExpired:
            os.killpg(child.pid, signal.SIGTERM)
            try:
                child.wait(timeout=8)
            except subprocess.TimeoutExpired:
                os.killpg(child.pid, signal.SIGKILL)
                child.wait()
            return 124


def copilot(route, role, seconds, **_):
    ev, product = route / "evidencia", route / "producto"
    model = os.environ.get("FABRICA_MODELO") or "claude-sonnet-5.5"  # variantes de modelo (comun.VARIANTES)
    cap = 1100 if role == "build" else 500
    prompt = (ev / f"{role}.prompt.txt").read_text(encoding="utf-8-sig")
    cmd = [BIN["copilot"], "-p", prompt, "--model", model, "--reasoning-effort", "medium", "--context", "default",
           "--no-auto-update", "--no-ask-user", "--assisted-approval", "--trust-folder", "--disable-builtin-mcps",
           "--max-ai-credits", str(cap), "--usage-output-file", str(ev / f"{role}.usage.json"),
           "--log-dir", str(ev / f"{role}.copilot-logs"),
           "--allow-tool", "read", "--allow-tool", "write", "--allow-tool", "shell"]
    code = _run(cmd, product, ev / f"{role}.stdout.txt", ev / f"{role}.stderr.txt", seconds)
    return code, dict(model_requested=model, credit_cap=cap)


def claude(route, role, seconds, bash=(), budget=6, **_):
    ev, product = route / "evidencia", route / "producto"
    prompt = (ev / f"{role}.prompt.txt").read_text(encoding="utf-8-sig")
    cmd = [BIN["claude"], "--print", "--model", "sonnet", "--output-format", "json", "--permission-mode", "acceptEdits",
           "--max-budget-usd", str(budget), "--allowedTools", *bash, "Bash(git diff:*)", "Bash(git status:*)"]
    cmd += [f"Skill({s.parent.name})" for s in (product / ".claude/skills").glob("*/SKILL.md")]
    if route.name == "ralph":
        cmd += ["Bash(git add:*)", "Bash(git commit:*)", "Bash(git switch:*)"]
    cmd += ["--", prompt]
    raw_path = ev / f"{role}.claude.json"
    code = _run(cmd, product, raw_path, ev / f"{role}.stderr.txt", seconds)
    try:
        raw = json.loads(raw_path.read_text(encoding="utf-8"))
    except ValueError:
        raw = {}
    metrics = raw.get("modelUsage") or {}
    keys = ("inputTokens", "outputTokens", "cacheReadInputTokens", "cacheCreationInputTokens")
    (ev / f"{role}.usage.json").write_text(json.dumps({
        "modelMetrics": metrics, "referenceUsd": raw.get("total_cost_usd"),
        "tokenDetails": {k: {"tokenCount": sum(m.get(k, 0) for m in metrics.values())} for k in keys} if metrics else {},
    }), encoding="utf-8")
    (ev / f"{role}.stdout.txt").write_text(str(raw.get("result", "")) + "\n", encoding="utf-8")
    return (code if code else int(not raw or raw.get("is_error", False))), dict(model_requested="sonnet", usd_cap=budget)


# OpenHands -----------------------------------------------------------------------------------------------------
def _key():
    return (Path.home() / ".openhands/agent-canvas/api-key.txt").read_text().strip()


def _call(path, payload=None, timeout=20, method=None):
    req = Request(CANVAS + path, data=None if payload is None else json.dumps(payload).encode(), method=method,
                  headers={"X-Session-API-Key": _key(), "Content-Type": "application/json"})
    with urlopen(req, timeout=timeout) as r:
        body = r.read()
        return json.loads(body) if body else {}


def canvas_vivo():
    try:
        _call("/health", timeout=5)
        return True
    except OSError:
        return False


def asegurar_canvas(espera=180):
    """Arranca Canvas 1.46.0 desacoplado si no responde (lección: el heredado de Codex se apagó a mitad de carril)."""
    if canvas_vivo():
        return True
    log = open("/tmp/agent-canvas-fabricas.log", "a")
    subprocess.Popen(["node", BIN["canvas"], "--backend-only", "-p", "18765"], stdin=subprocess.DEVNULL, stdout=log,
                     stderr=subprocess.STDOUT, env=ENV, start_new_session=True, cwd=str(Path.home()))
    t0 = time.time()
    while time.time() - t0 < espera:
        if canvas_vivo():
            return True
        time.sleep(3)
    return False


def openhands(route, role, seconds, agente="claude", **_):
    ev, product = route / "evidencia", route / "producto"
    if not asegurar_canvas():
        return 30, dict(error="Canvas no respondió /health")
    if agente == "copilot":
        model, settings = "claude-sonnet-5.5", {"acp_server": "custom", "acp_command": [
            BIN["copilot"], "--acp", "--model", "claude-sonnet-5.5", "--allow-all-tools", "--no-auto-update",
            "--disable-builtin-mcps"]}
    else:  # Claude Code del usuario vía ACP (como T3 Code): sin API keys y sin bypassPermissions
        model, settings = "sonnet", {"acp_server": "custom", "acp_session_mode": "acceptEdits", "acp_command": [
            "env", "-u", "CLAUDECODE", "ANTHROPIC_MODEL=sonnet", f"CLAUDE_CODE_EXECUTABLE={BIN['claude']}",
            "npx", "-y", "@agentclientprotocol/claude-agent-acp"]}
    info = _call("/api/conversations", {
        "workspace": {"kind": "LocalWorkspace", "working_dir": str(product)},
        "agent_settings": {"agent_kind": "acp", **settings, "acp_startup_timeout": 120, "acp_prompt_timeout": 600},
        "conversation_runtime": "local", "autotitle": False, "max_iterations": 60,
        "initial_message": {"content": [{"type": "text", "text": (ev / f"{role}.prompt.txt").read_text(
            encoding="utf-8-sig")}], "run": True},
    }, timeout=60)
    ident = info["id"]
    api = f"/api/conversations/{ident}"
    (ev / f"{role}.conversation.json").write_text(json.dumps({"id": ident, "agente": agente}), encoding="utf-8")
    t0, status = time.time(), "timeout"
    terminal = {"finished", "error", "stuck", "paused", "waiting_for_confirmation"}
    while time.time() - t0 < seconds:
        try:
            status = _call(api, timeout=90)["execution_status"]
        except OSError:
            if canvas_vivo():  # sondeo lento con Canvas ocupado: la conversación sigue, se vuelve a esperar
                time.sleep(10)
                continue
            asegurar_canvas()  # Canvas cayó de verdad: se relanza y se reporta; el carril decide repetir
            status = "canvas_reiniciado"
            break
        if status in terminal:
            break
        time.sleep(5)
    observed, usage = None, {}
    try:
        events = _call(api + "/events/search?limit=100&kind=ConversationStateUpdateEvent&sort_order=TIMESTAMP_DESC"
                       ).get("items", [])
        for e in reversed(events):
            v = e.get("value")
            if isinstance(v, dict) and e.get("key") == "agent_state":
                observed = v.get("acp_current_model_id") or observed
            if isinstance(v, dict) and e.get("key") == "stats":
                usage = v.get("usage_to_metrics", {}).get("acp-managed", {})
        _call(api, method="DELETE", timeout=20)  # libera el proceso ACP del agente
    except OSError:
        pass
    t = usage.get("accumulated_token_usage", {})
    (ev / f"{role}.usage.json").write_text(json.dumps({
        "tokenDetails": {"input": {"tokenCount": t.get("prompt_tokens", 0)},
                         "cache_read": {"tokenCount": t.get("cache_read_tokens", 0)},
                         "cache_write": {"tokenCount": t.get("cache_write_tokens", 0)},
                         "output": {"tokenCount": t.get("completion_tokens", 0)}} if t else {},
        "referenceUsd": usage.get("accumulated_cost"), "modelMetrics": {observed: {}} if observed else {},
    }), encoding="utf-8")
    ok = status == "finished" and bool(observed) and "sonnet" in observed
    return (0 if ok else 1), dict(model_requested=model, model_observed=observed, status=status, agente=agente)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cliente", choices=("copilot", "claude", "openhands"))
    ap.add_argument("ruta", type=Path)
    ap.add_argument("rol")
    ap.add_argument("--segundos", type=int, default=2400)
    ap.add_argument("--bash", action="append", default=None)
    ap.add_argument("--agente", default=os.environ.get("FABRICA_OH_AGENTE", "claude"))
    a = ap.parse_args()
    route, ev = a.ruta.resolve(), a.ruta.resolve() / "evidencia"
    started = time.time()
    with (ev / f"{a.rol}.start.json").open("x", encoding="utf-8") as out:
        json.dump(dict(started=started, cliente=a.cliente, max_seconds=a.segundos), out)
    fn = {"copilot": copilot, "claude": claude, "openhands": openhands}[a.cliente]
    bash = a.bash if a.bash is not None else json.loads(os.environ.get("FABRICA_CLAUDE_BASH", "[]"))
    code, meta = fn(route, a.rol, a.segundos, bash=bash, agente=a.agente)
    (ev / f"{a.rol}.result.json").write_text(json.dumps(dict(exit_code=code, seconds=time.time() - started, **meta)),
                                             encoding="utf-8")
    return code


if __name__ == "__main__":
    raise SystemExit(main())
