"""Valida los chequeos de apoyo.py contra candidatos reales ya revisados a ojo (lado Windows).
Uso: python validar_helpers.py <salida.json> <modo>|<dist> ...   modo = controles | canvas"""
import functools, http.server, json, os, sys, threading
from pathlib import Path
os.environ.setdefault("APP_DIST", ".")
sys.path.insert(0, str(Path(__file__).resolve().parent))
import apoyo  # noqa: E402
from playwright.sync_api import sync_playwright  # noqa: E402

salida, casos = sys.argv[1], sys.argv[2:]
res = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for caso in casos:
        modo, dist = caso.split("|", 1)
        port = apoyo._puerto()
        srv = http.server.ThreadingHTTPServer(("127.0.0.1", port), functools.partial(apoyo._Silencioso, directory=dist))
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
        if modo == "canvas":
            ctx.add_init_script(apoyo.CANVAS_JS)
        pg = ctx.new_page()
        pg.goto(f"http://127.0.0.1:{port}/")
        pg.wait_for_load_state("networkidle")
        pg.wait_for_timeout(1500)
        r = pg.evaluate(apoyo.CONTROLES_JS, "body") if modo == "controles" else pg.evaluate("() => window.__textosFuera")
        res.append({"caso": caso, "problemas": r})
        ctx.close(); srv.shutdown()
    b.close()
Path(salida).write_text(json.dumps(res, indent=2, ensure_ascii=False), encoding="utf-8")
