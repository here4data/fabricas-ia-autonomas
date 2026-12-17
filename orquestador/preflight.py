"""Revisión previa de un carril, antes de gastar en construcción.

Uso: python3.12 fabricas/preflight.py <producto> [método ...]   (sin métodos: los 7)

Cada problema detectado en el Atlas tiene aquí su chequeo: evaluador sin Playwright (Dark perdió 2
reparaciones), framework BMAD ausente, Canvas caído, login vencido, carpeta no autorizada en Copilot."""
import json
from pathlib import Path
import shutil
import subprocess
import sys
import time

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import BIN, BMAD_SEMILLA, CLIENTE, ENV, METODOS, VARIANTES, base, PILOTOS, WIN_BROWSERS, WIN_PY, Producto, powershell, win_python  # noqa
import puentes  # noqa: E402

CACHE = Path("/tmp/fabricas-preflight-login.json")


def _login(cliente):
    """Una llamada mínima por cliente, cacheada 20 minutos."""
    cache = json.loads(CACHE.read_text()) if CACHE.is_file() else {}
    if cache.get(cliente, 0) > time.time() - 1200:
        return None
    cmd = {"claude": [BIN["claude"], "-p", "Reply with exactly: OK", "--model", "sonnet", "--output-format", "text"],
           "copilot": [BIN["copilot"], "-p", "Reply with exactly: OK", "--model", "claude-sonnet-5.5",
                       "--no-auto-update", "--no-ask-user", "--disable-builtin-mcps", "--max-ai-credits", "30"]}[cliente]
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=120, env=ENV, cwd="/tmp",
                           stdin=subprocess.DEVNULL)
    except subprocess.TimeoutExpired:
        return f"{cliente}: no respondió en 120 s (¿login vencido esperando el navegador?)"
    if "OK" not in r.stdout:
        return f"{cliente}: no respondió OK ({(r.stdout + r.stderr).strip()[-200:]})"
    cache[cliente] = time.time()
    CACHE.write_text(json.dumps(cache))
    return None


def comunes(prod):
    p = []
    if not prod.sello.is_file():
        p.append("suite sin sellar: falta evaluador/seal.json (usar fabricas/sellar.py)")
    if shutil.which("node", path=ENV["PATH"]) is None or shutil.which("npm", path=ENV["PATH"]) is None:
        p.append("node/npm no están en el PATH del orquestador")
    probe = ("from playwright.sync_api import sync_playwright as s; p=s().start(); b=p.chromium.launch(); b.close(); "
             "p.stop(); print(1)")
    if win_python(["-c", probe], timeout=120) != 0:
        p.append("evaluador Windows: Playwright/Chromium no lanza")
    return p


def metodo(prod, m):
    p = []
    need = {"dark": ["dark_python", "dark_vendor"], "spec": ["specify"], "bmad": ["bmad_bin"],
            "openspec": ["openspec"], "cc-sdd": ["cc-sdd"], "ralph": [], "openhands": ["canvas"], "mini-swe": ["mini"]}[base(m)]
    for key in need + [CLIENTE[m]]:
        if not Path(BIN[key]).exists():
            p.append(f"{m}: falta {key} en {BIN[key]}")
    if m == "bmad":
        repo, fw, pol = BMAD_SEMILLA
        for c in (fw, pol):
            if subprocess.run(["git", "-C", repo, "cat-file", "-e", c], capture_output=True).returncode:
                p.append(f"bmad: semilla del framework {c} no existe en {repo}")
    if m == "ralph" and shutil.which("jq") is None:
        p.append("ralph: falta jq")
    if m == "openhands" and not puentes.asegurar_canvas():
        p.append("openhands: Canvas no responde /health ni arrancó")
    if CLIENTE[m] == "copilot" or m == "openhands":
        import re  # config.json de Copilot es JSONC (comentarios al inicio): se leen solo las rutas de confianza
        raw = (Path.home() / ".copilot/config.json").read_text(encoding="utf-8")
        bloque = re.search(r'"trustedFolders"\s*:\s*\[(.*?)\]', raw, re.S)
        trusted = re.findall(r'"([^"]+)"', bloque.group(1)) if bloque else []
        route = str(prod.ruta(m))
        if CLIENTE[m] == "copilot" and not any(route.startswith(t.rstrip("/")) for t in trusted):
            p.append(f"copilot: {route} no está en trustedFolders (agregar {PILOTOS})")
    err = _login(CLIENTE[m])
    if err:
        p.append(err)
    return p


def revisar(prod, metodos):
    problemas = comunes(prod)
    for m in metodos:
        problemas += metodo(prod, m)
    return problemas


if __name__ == "__main__":
    prod = Producto(sys.argv[1])
    ms = sys.argv[2:] or list(prod.metodos)
    probs = revisar(prod, ms)
    print(json.dumps({"producto": prod.id, "metodos": ms, "problemas": probs}, ensure_ascii=False, indent=2))
    raise SystemExit(1 if probs else 0)
