"""Lado Windows de html_unico.py: abre el HTML autocontenido desde disco (file://) y verifica que funciona sin servidor.

Uso: python verificar_html_win.py <html> <salida.json> <captura.png> <testid-empezar> <testid-vista>
OK = cero peticiones fuera de file:/data:/blob:, cero errores de consola o de página, la vista aparece tras empezar
y localStorage responde (los récords se guardan también desde file://)."""
import json
from pathlib import Path
import sys

from playwright.sync_api import sync_playwright

html, salida, captura, empezar, vista = sys.argv[1:6]
empezar, vista = ("" if empezar == "-" else empezar), ("" if vista == "-" else vista)  # powershell descarta args vacíos
condicion = Path(sys.argv[6]).read_text(encoding="utf-8").strip() if len(sys.argv) > 6 and Path(sys.argv[6]).is_file() else ""
res = {"ok": False, "red": [], "errores": []}
with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={"width": 1280, "height": 800})
    page.on("request", lambda r: r.url.split(":")[0] in ("file", "data", "blob") or res["red"].append(r.url))
    page.on("console", lambda m: m.type == "error" and res["errores"].append(m.text))
    page.on("pageerror", lambda e: res["errores"].append(str(e)))
    try:
        page.goto(Path(html).resolve().as_uri())
        page.wait_for_load_state("load")
        if empezar:
            page.get_by_test_id(empezar).click(timeout=10000)
        if vista:
            page.get_by_test_id(vista).wait_for(timeout=10000)
        if condicion:  # p. ej. Mission Control: la demo embebida cargó y el replay corre
            page.wait_for_function(condicion, timeout=10000)
            res["condicion"] = True
        page.wait_for_timeout(500)
        res["localStorage"] = page.evaluate("() => { localStorage.setItem('_v', '1'); return localStorage.getItem('_v') === '1' }")
        page.screenshot(path=captura)
        res["ok"] = not res["red"] and not res["errores"] and res["localStorage"]
    except Exception as e:  # noqa: BLE001 — cualquier fallo de arranque es un FALLA del archivo
        res["errores"].append(f"{type(e).__name__}: {e}"[:400])
    b.close()
Path(salida).write_text(json.dumps(res, indent=2, ensure_ascii=False), encoding="utf-8")
