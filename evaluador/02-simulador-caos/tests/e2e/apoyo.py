"""Apoyo común de la suite E2E: sirve dist/ en loopback, abre Chromium y bloquea toda red externa."""
import functools
import http.server
import os
from pathlib import Path
import socket
import struct
import threading
import unittest

from playwright.sync_api import sync_playwright

DIST = Path(os.environ["APP_DIST"])
EVIDENCIA = Path(os.environ.get("EVIDENCIA", "."))


def _puerto():
    """Puerto libre que Chromium acepte: su lista de puertos inseguros llega hasta 10080 (p. ej. 1720, h323, dio
    ERR_UNSAFE_PORT el 2 dic y una falsa negativa en AC06/AC10). Windows a veces asigna puertos bajos."""
    while True:
        with socket.socket() as s:
            s.bind(("127.0.0.1", 0))
            port = s.getsockname()[1]
        if port > 10080:
            return port


class _Silencioso(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


class Caso(unittest.TestCase):
    """Cada prueba abre una página nueva; registra errores de consola y solicitudes externas."""
    ancho, alto = 1440, 900
    tactil = False
    semilla = None  # entero: Math.random determinista (mulberry32) desde antes de cargar la app

    @classmethod
    def setUpClass(cls):
        assert (DIST / "index.html").is_file(), f"no existe {DIST / 'index.html'}"
        port = _puerto()
        handler = functools.partial(_Silencioso, directory=str(DIST))
        cls.srv = http.server.ThreadingHTTPServer(("127.0.0.1", port), handler)
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()
        cls.url = f"http://127.0.0.1:{port}/"
        cls.pw = sync_playwright().start()
        cls.browser = cls.pw.chromium.launch()

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.pw.stop()
        cls.srv.shutdown()

    def setUp(self):
        self.ctx = self.browser.new_context(viewport={"width": self.ancho, "height": self.alto}, accept_downloads=True,
                                            has_touch=self.tactil, is_mobile=self.tactil)
        self.ctx.grant_permissions(["clipboard-read", "clipboard-write"], origin=self.url.rstrip("/"))
        if self.semilla is not None:
            self.ctx.add_init_script(SEMILLA_JS % self.semilla)
        self.externas, self.errores = [], []
        local = self.url.rstrip("/")

        def ruta(route):
            u = route.request.url
            if u.startswith(local) or u.startswith(("data:", "blob:")):
                route.continue_()
            else:
                self.externas.append(u)
                route.abort()
        self.ctx.route("**/*", ruta)
        self.page = self.ctx.new_page()
        self.page.on("console", lambda m: self.errores.append(m.text) if m.type == "error" else None)
        self.page.on("pageerror", lambda e: self.errores.append(str(e)))
        self.page.goto(self.url)
        self.page.wait_for_load_state("networkidle")

    def tearDown(self):
        self.ctx.close()

    def recargar(self, semilla=None):
        """Nueva página con otra semilla de Math.random (el contexto conserva localStorage)."""
        if semilla is not None:
            self.ctx.add_init_script(SEMILLA_JS % semilla)
        self.page.close()
        self.page = self.ctx.new_page()
        self.page.on("console", lambda m: self.errores.append(m.text) if m.type == "error" else None)
        self.page.on("pageerror", lambda e: self.errores.append(str(e)))
        self.page.goto(self.url)
        self.page.wait_for_load_state("networkidle")

    def toque_arrastre(self, x0, y0, dx, pasos=12):
        """Arrastre táctil real vía CDP: genera PointerEvents de tipo touch activos (setPointerCapture válido)."""
        cdp = self.ctx.new_cdp_session(self.page)
        cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x0, "y": y0}]})
        for i in range(1, pasos + 1):
            cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x0 + dx * i / pasos, "y": y0}]})
        cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        cdp.detach()

    def tid(self, name):
        return self.page.get_by_test_id(name)

    def rango(self, name, valor):
        """Fija un <input type=range> como lo haría el usuario: setter nativo + evento input."""
        self.tid(name).evaluate(
            "(el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, String(v));"
            " el.dispatchEvent(new Event('input', {bubbles: true})); el.dispatchEvent(new Event('change', "
            "{bubbles: true})); }", valor)

    def descargar(self, testid):
        with self.page.expect_download(timeout=10000) as d:
            self.tid(testid).click()
        download = d.value
        return download.suggested_filename, Path(download.path()).read_bytes()


SEMILLA_JS = """(() => { let a = %d >>> 0; Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a;
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();"""


def png_dimensiones(data):
    assert data[:8] == b"\x89PNG\r\n\x1a\n", "no es un PNG"
    return struct.unpack(">II", data[16:24])
