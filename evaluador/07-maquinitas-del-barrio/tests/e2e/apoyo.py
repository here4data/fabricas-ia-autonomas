"""Apoyo común de la suite E2E: sirve dist/ en loopback, abre Chromium y bloquea toda red externa.

Plantilla del programa (fabricas/plantilla_suite/apoyo.py): cada producto la copia a evaluador/tests/e2e/.
Incluye los dos chequeos que nacieron de la revisión visual:
- controles_fuera(): en un ancho dado, cada control visible queda dentro del viewport y de sus contenedores, sin
  superponerse con otro y sin texto truncado (PRD 03: 7 de 8 fábricas plegaron mal la barra en 390 px).
- textos_canvas_fuera(): cada fillText del canvas cabe horizontalmente en el canvas (PRD 02: 4 de 8 cortaron una
  etiqueta). Requiere vigilar_canvas = True en la clase del caso.

Ajustes del PRD 07 (únicos cambios respecto de la plantilla):
- segundo_origen = True levanta un segundo servidor de dist/ en otro puerto de loopback (otro origen) y
  contexto_aislado(url) abre un contexto nuevo, sin almacenamiento compartido, con el mismo bloqueo de red (reto, AC-13).
- contexto_archivo(ruta) abre un archivo local como file: en un contexto nuevo y anota toda solicitud que no sea el
  propio archivo, data: o blob: (humo del HTML empaquetado, "Artefacto final" de ACEPTACION)."""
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
    vigilar_canvas = False  # registra los fillText que salen del canvas (textos_canvas_fuera)
    escala = None  # device_scale_factor del contexto (p. ej. 2 para probar nitidez con devicePixelRatio)
    segundo_origen = False  # PRD 07: segundo servidor de dist/ en otro puerto (otro origen de loopback)

    @classmethod
    def setUpClass(cls):
        assert (DIST / "index.html").is_file(), f"no existe {DIST / 'index.html'}"
        port = _puerto()
        handler = functools.partial(_Silencioso, directory=str(DIST))
        cls.srv = http.server.ThreadingHTTPServer(("127.0.0.1", port), handler)
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()
        cls.url = f"http://127.0.0.1:{port}/"
        cls.srv2 = None
        if cls.segundo_origen:
            port2 = _puerto()
            while port2 == port:
                port2 = _puerto()
            cls.srv2 = http.server.ThreadingHTTPServer(("127.0.0.1", port2), handler)
            threading.Thread(target=cls.srv2.serve_forever, daemon=True).start()
            cls.url2 = f"http://127.0.0.1:{port2}/"
        cls.pw = sync_playwright().start()
        cls.browser = cls.pw.chromium.launch()

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.pw.stop()
        cls.srv.shutdown()
        if cls.srv2 is not None:
            cls.srv2.shutdown()

    def setUp(self):
        extra = {"device_scale_factor": self.escala} if self.escala else {}
        self.ctx = self.browser.new_context(viewport={"width": self.ancho, "height": self.alto}, accept_downloads=True,
                                            has_touch=self.tactil, is_mobile=self.tactil, **extra)
        self.ctx.grant_permissions(["clipboard-read", "clipboard-write"], origin=self.url.rstrip("/"))
        if self.semilla is not None:
            self.ctx.add_init_script(SEMILLA_JS % self.semilla)
        if self.vigilar_canvas:
            self.ctx.add_init_script(CANVAS_JS)
        self.externas, self.errores, self.excepciones = [], [], []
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
        self.page.on("pageerror", lambda e: (self.errores.append(str(e)), self.excepciones.append(str(e))))
        self.page.goto(self.url)
        self.page.wait_for_load_state("networkidle")

    def tearDown(self):
        for c in getattr(self, "_extra_ctx", []):
            try:
                c.close()
            except Exception:  # noqa: BLE001 — ya cerrado
                pass
        self._extra_ctx = []
        self.ctx.close()

    def recargar(self, semilla=None):
        """Nueva página con otra semilla de Math.random (el contexto conserva localStorage)."""
        if semilla is not None:
            self.ctx.add_init_script(SEMILLA_JS % semilla)
        self.page.close()
        self.page = self.ctx.new_page()
        self.page.on("console", lambda m: self.errores.append(m.text) if m.type == "error" else None)
        self.page.on("pageerror", lambda e: (self.errores.append(str(e)), self.excepciones.append(str(e))))
        self.page.goto(self.url)
        self.page.wait_for_load_state("networkidle")

    def _vigilar(self, page):
        page.on("console", lambda m: self.errores.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: (self.errores.append(str(e)), self.excepciones.append(str(e))))

    def contexto_aislado(self, url, init=()):
        """Contexto nuevo (sin almacenamiento compartido) que solo deja pasar el origen de `url`; devuelve (ctx, page)
        sin navegar. Se cierra solo en tearDown."""
        ctx = self.browser.new_context(viewport={"width": self.ancho, "height": self.alto}, has_touch=self.tactil,
                                       is_mobile=self.tactil)
        local = url.rstrip("/")
        ctx.grant_permissions(["clipboard-read", "clipboard-write"], origin=local)
        for s in init:
            ctx.add_init_script(s)

        def ruta(route):
            u = route.request.url
            if u.startswith(local) or u.startswith(("data:", "blob:")):
                route.continue_()
            else:
                self.externas.append(u)
                route.abort()
        ctx.route("**/*", ruta)
        page = ctx.new_page()
        self._vigilar(page)
        self._extra_ctx = getattr(self, "_extra_ctx", []) + [ctx]
        return ctx, page

    def contexto_archivo(self, ruta, init=()):
        """Contexto nuevo para abrir `ruta` como file:. Toda solicitud que no sea el propio archivo, data: o blob: se
        anota en self.solicitudes_archivo y se aborta. Devuelve (ctx, page, url_file) sin navegar."""
        url = Path(ruta).resolve().as_uri()
        ctx = self.browser.new_context(viewport={"width": self.ancho, "height": self.alto}, has_touch=self.tactil,
                                       is_mobile=self.tactil)
        for s in init:
            ctx.add_init_script(s)
        self.solicitudes_archivo = []

        def ruta_f(route):
            u = route.request.url
            if u.split("#")[0].split("?")[0] == url or u.startswith(("data:", "blob:")):
                route.continue_()
            else:
                self.solicitudes_archivo.append(u)
                route.abort()
        ctx.route("**/*", ruta_f)
        page = ctx.new_page()
        page.on("request", lambda r: None if (r.url.split("#")[0].split("?")[0] == url or r.url.startswith(("data:", "blob:")))
                else self.solicitudes_archivo.append(r.url))
        self._vigilar(page)
        self._extra_ctx = getattr(self, "_extra_ctx", []) + [ctx]
        return ctx, page, url

    def toque_arrastre(self, x0, y0, dx, pasos=12):
        """Arrastre táctil real vía CDP: genera PointerEvents de tipo touch activos (setPointerCapture válido)."""
        cdp = self.ctx.new_cdp_session(self.page)
        cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x0, "y": y0}]})
        for i in range(1, pasos + 1):
            cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x0 + dx * i / pasos, "y": y0}]})
        cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        cdp.detach()

    def controles_fuera(self, raiz="body", extra=""):
        """Problemas de plegado: [{testid|texto, problema}]. Vacío = todo control visible dentro, sin solapes ni
        texto truncado. Se mide en el viewport actual (usar en un caso de 390 px). `extra`: selector CSS de más
        elementos a tratar como controles (p. ej. fichas hechas con <div>)."""
        # se mide contra el ancho del caso, no contra innerWidth: con is_mobile, Chromium ensancha el viewport de
        # diseño cuando el contenido desborda y el desborde dejaría de verse (PRD 04, mutante barra-movil-ancha)
        return self.page.evaluate(CONTROLES_JS, [raiz, extra, self.ancho])

    def textos_canvas_fuera(self):
        """Textos dibujados con fillText que no caben en el ancho del canvas: [{t, x0, x1, ancho}]."""
        return self.page.evaluate("() => window.__textosFuera || []")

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


CONTROLES_JS = """([raiz, extra, ancho]) => {
  const r0 = document.querySelector(raiz) || document.body, W = Math.min(window.innerWidth, ancho || Infinity), out = [];
  const SEL = 'button, input, select, textarea, a[href], [role=button], [role=tab], [role=slider], label' + (extra ? ', ' + extra : '');
  const visible = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity !== 0
      && !(e.type === 'file' && r.width <= 1) && e.offsetParent !== null; };
  const nombre = e => e.dataset.testid || e.getAttribute('aria-label') || (e.textContent || '').trim().slice(0, 30)
    || e.tagName.toLowerCase();
  const ctrl = [...r0.querySelectorAll(SEL)].filter(visible).filter(e => !(e.tagName === 'LABEL' && e.control));
  for (const e of ctrl) {
    const r = e.getBoundingClientRect();
    if (r.left < -0.5 || r.right > W + 0.5) out.push({control: nombre(e), problema: `fuera del viewport (${Math.round(r.left)}..${Math.round(r.right)} de ${W})`});
    for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
      const s = getComputedStyle(a);
      if (s.overflowX !== 'visible' || s.overflow !== 'visible') { const q = a.getBoundingClientRect();
        if (r.left < q.left - 0.5 || r.right > q.right + 0.5) { out.push({control: nombre(e), problema: 'recortado por su contenedor (overflow)'}); break; } }
    }
    // texto truncado: un nodo de texto del control que se sale de su caja, o elipsis CSS activa. Se mide sobre los
    // nodos de texto (no con scrollWidth) para no confundir adornos que sobresalen con texto cortado.
    if (e.tagName !== 'INPUT' && e.tagName !== 'SELECT') {
      const s = getComputedStyle(e);
      let cortado = s.textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1;
      const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n && !cortado; n = w.nextNode()) {
        if (!n.textContent.trim()) continue;
        const rg = document.createRange(); rg.selectNodeContents(n); const q = rg.getBoundingClientRect();
        if (q.width && (q.left < r.left - 1 || q.right > r.right + 1)) cortado = true;
      }
      if (cortado) out.push({control: nombre(e), problema: 'texto truncado'});
    }
  }
  // solapes: controles y cualquier elemento con data-testid (un badge tapado por un botón también es defecto)
  const caja = [...new Set([...ctrl, ...[...r0.querySelectorAll('[data-testid]')].filter(visible)])]
    .filter(e => !['svg', 'canvas'].includes(e.tagName.toLowerCase()) && !(e instanceof SVGElement && e.closest('svg') !== e));
  // parte visible de un elemento: su caja recortada por cada ancestro con overflow distinto de visible (un ítem de
  // una lista desplazable que quedó fuera de la vista no tapa nada; PRD 03 v2, cc-sdd)
  const visibleRect = (e) => { let l = -Infinity, t = -Infinity, rr = Infinity, bb = Infinity;
    for (let a = e.parentElement; a && a !== document.documentElement; a = a.parentElement) {
      const s = getComputedStyle(a);
      if (s.overflowX !== 'visible' || s.overflowY !== 'visible') { const q = a.getBoundingClientRect();
        l = Math.max(l, q.left); t = Math.max(t, q.top); rr = Math.min(rr, q.right); bb = Math.min(bb, q.bottom); } }
    const r = e.getBoundingClientRect();
    return {left: Math.max(r.left, l), top: Math.max(r.top, t), right: Math.min(r.right, rr), bottom: Math.min(r.bottom, bb)}; };
  for (let i = 0; i < caja.length; i++) for (let j = i + 1; j < caja.length; j++) {
    const a = caja[i], b = caja[j]; if (a.contains(b) || b.contains(a)) continue;
    const p = visibleRect(a), q = visibleRect(b);
    if (p.right - p.left <= 0 || p.bottom - p.top <= 0 || q.right - q.left <= 0 || q.bottom - q.top <= 0) continue;
    const ix = Math.min(p.right, q.right) - Math.max(p.left, q.left), iy = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
    if (ix > 2 && iy > 2) out.push({control: nombre(a) + ' / ' + nombre(b), problema: `superpuestos (${Math.round(ix)}x${Math.round(iy)} px)`});
  }
  return out;
}"""

CANVAS_JS = """(() => { window.__textosFuera = []; const f = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function (t, x, y, maxW) {
    try { const c = this.canvas, m = this.getTransform(), ancho = Math.min(this.measureText(String(t)).width,
        maxW === undefined ? Infinity : maxW) * Math.hypot(m.a, m.b), px = m.a * x + m.c * y + m.e;
      const al = this.textAlign, dir = this.direction === 'rtl';
      const k = al === 'center' ? 0.5 : (al === 'right' || (al === 'end' && !dir) || (al === 'start' && dir)) ? 1 : 0;
      const x0 = px - k * ancho, x1 = x0 + ancho;
      if (String(t).trim() && (x0 < -1 || x1 > c.width + 1) && window.__textosFuera.length < 50)
        window.__textosFuera.push({t: String(t), x0: Math.round(x0), x1: Math.round(x1), ancho: c.width});
    } catch (e) {}
    return f.apply(this, arguments); }; })();"""
