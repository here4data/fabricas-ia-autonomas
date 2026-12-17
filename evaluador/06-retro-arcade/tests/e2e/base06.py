"""Base común de la suite PRD 06 «Retro Arcade». Solo usa lo que fija ACEPTACION.md: ?seed, ?manual=1,
window.__arcade (estado, paso, abrir, menu, menuItems, juego) y la API de cada juego, los data-testid y las claves de
storage. Todo el JS que se evalúa en la página está en constantes de este módulo o de los test_*.py (sin eval ni
new Function en la página) y se valida con `node --check`.

Convenciones: 1 tick = 1000/60 ms; tick() avanza un tick con __arcade.paso(1000/60); hasta(pred, max) avanza tick a
tick hasta que pred(estado del juego) se cumpla y devuelve los ticks usados o -1."""
import math

from apoyo import Caso

JUEGOS = ("circo", "pinball", "tiro")
CLAVES = {"circo": "retroArcade.v1.circus", "pinball": "retroArcade.v1.pinball", "tiro": "retroArcade.v1.duck"}

PRE = """const A = window.__arcade, J = () => window.__arcade.juego(), T = 1000 / 60;
  const E = () => JSON.parse(JSON.stringify(window.__arcade.juego().estado()));
  const H = () => JSON.parse(JSON.stringify(window.__arcade.estado()));
  const tick = (n = 1) => { for (let i = 0; i < n; i++) A.paso(T); };
  const hasta = (pred, max) => { for (let i = 0; i <= max; i++) { if (pred(E())) return i; if (i < max) A.paso(T); } return -1; };
  const fin = v => typeof v === 'number' && Number.isFinite(v);
  const vuelan = e => e.acrobatas.filter(a => a.enVuelo).length;
  const listoCirco = e => e.fase === 'jugando' && vuelan(e) === 1;
  let espera = 0;  // rescate del circo: si el acróbata cae lejos, la fixture 'recepcion' lo deja sobre el extremo libre
  const rescatar = e => { const a = e.acrobatas && e.acrobatas.find(x => x.enVuelo);
    if (espera <= 0 && e.fase === 'jugando' && a && a.vy > 0 && a.y > 380) { J().fixture('recepcion'); espera = 40; }
    espera--; };
  """


def fn(cuerpo):
    """Función JS `(arg) => {...}` con los ayudantes PRE disponibles."""
    return "(arg) => {\n  " + PRE + cuerpo + "\n}"


LISTO_JS = ("() => !!window.__arcade && typeof window.__arcade.estado === 'function' && "
            "window.__arcade.estado().pantalla === 'menu'")
HUB_JS = fn("return H();")
EJ_JS = fn("return J() ? E() : null;")
JUEGO_NULO_JS = fn("return J() === null;")
PASO_JS = fn("A.paso(arg); return H().tick;")
TICKS_JS = fn("tick(arg); return H().tick;")
ABRIR_JS = fn("if (H().pantalla !== 'menu') A.menu(); A.abrir(arg); return H();")
MENU_JS = fn("A.menu(); return H();")
ITEMS_JS = fn("return JSON.parse(JSON.stringify(A.menuItems()));")
RAF2_JS = "() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))"
BLUR_JS = "() => { if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); }"
HASTA_FASE_JS = fn("const fs = arg.fases; return hasta(e => fs.includes(e.fase), arg.max);")
CIRCO_LISTO_JS = fn("return hasta(listoCirco, arg);")
STORAGE_JS = """(claves) => { const o = {}; for (const k of claves) { try { o[k] = localStorage.getItem(k); }
  catch (e) { o[k] = '#error'; } } return o; }"""

# coordenadas de viewport de un punto lógico (800x600) del canvas `pantalla`
A_PANTALLA_JS = """([x, y]) => { const c = document.querySelector('[data-testid="pantalla"]');
  c.scrollIntoView({block: 'center', inline: 'center'});
  const r = c.getBoundingClientRect(), s = getComputedStyle(c), k = c.offsetWidth ? r.width / c.offsetWidth : 1;
  const pl = parseFloat(s.paddingLeft) || 0, pr = parseFloat(s.paddingRight) || 0;
  const pt = parseFloat(s.paddingTop) || 0, pb = parseFloat(s.paddingBottom) || 0;
  const izq = r.left + (c.clientLeft + pl) * k, arr = r.top + (c.clientTop + pt) * k;
  const w = (c.clientWidth - pl - pr) * k, h = (c.clientHeight - pt - pb) * k;
  return [izq + x * w / 800, arr + y * h / 600]; }"""
CANVAS_CAJA_JS = """() => { const c = document.querySelector('[data-testid="pantalla"]'); const r = c.getBoundingClientRect();
  const s = getComputedStyle(c); const pl = parseFloat(s.paddingLeft) || 0, pr = parseFloat(s.paddingRight) || 0;
  const pt = parseFloat(s.paddingTop) || 0, pb = parseFloat(s.paddingBottom) || 0;
  return {left: r.left, right: r.right, top: r.top, bottom: r.bottom, w: c.clientWidth - pl - pr, h: c.clientHeight - pt - pb,
    tag: c.tagName, vw: window.innerWidth, sw: document.documentElement.scrollWidth}; }"""

# ---- circo ----------------------------------------------------------------------------------------------------
# cinco (o n) caídas controladas: espera a jugar, prepara la caída y mira cuántas vidas resta cada una
CAIDAS_JS = fn("""const out = [];
  for (let k = 0; k < arg; k++) {
    if (hasta(listoCirco, 900) < 0) { out.push({error: 'no vuelve a jugando', e: E()}); break; }
    const v0 = E().vidas; J().fixture('caida');
    const t = hasta(e => e.vidas !== v0, 240); const e = E();
    out.push({v0, v1: e.vidas, t, fase: e.fase});
  }
  return out;""")

# hace estallar el globo `i` de la fila `fila`; devuelve estados antes, en el estallido y 20 ticks después
GLOBO_JS = fn("""const [fila, i] = arg;
  if (hasta(listoCirco, 900) < 0) return {error: 'no llega a jugando', e: E()};
  const e0 = E(); J().fixture('globo', fila, i);
  let t = -1;
  for (let k = 0; k < 90; k++) { tick(); const e = E(); if (e.puntaje !== e0.puntaje || !e.filas[fila].globos[i].vivo) { t = k; break; } }
  const e1 = E(); tick(20); const e2 = E();
  return {e0, e1, e2, t};""")

# deja un solo globo en la fila y lo hace estallar (limpia la fila); rescata al acróbata para no perder vidas
LIMPIAR_JS = fn("""const fila = arg;
  if (hasta(listoCirco, 900) < 0) return {error: 'no llega a jugando', e: E()};
  J().fixture('dejarUno', fila);
  const ed = E(); const vivosTras = ed.filas[fila].globos.filter(g => g.vivo).length;
  let vmax = ed.vidas;
  J().fixture('globo', fila, 0);
  let t = -1;
  for (let k = 0; k < 90; k++) { tick(); const e = E(); vmax = Math.max(vmax, e.vidas); if (e.puntaje !== ed.puntaje) { t = k; break; } }
  const e1 = E(); for (let k = 0; k < 20; k++) { tick(); vmax = Math.max(vmax, E().vidas); } const e2 = E();
  let repuesta = -1;
  for (let k = 0; k < 1200; k++) {
    const e = E(); vmax = Math.max(vmax, e.vidas);
    if (e.fase === 'jugando' && e.filas[fila].globos.some(g => g.vivo) && vuelan(e) === 1) { repuesta = k; break; }
    rescatar(e); tick();
  }
  return {vivosTras, v0: ed.vidas, v1: e1.vidas, v2: e2.vidas, v3: E().vidas, t, repuesta, vmax};""")


class Base(Caso):
    """Abre la app con ?manual=1&seed=N (scripts de inicio opcionales) y da ayudantes sobre window.__arcade."""

    def abrir_app(self, seed=7, manual=True, init=()):
        for s in init:
            self.ctx.add_init_script(s)
        q = f"?seed={seed}" + ("&manual=1" if manual else "")
        self.page.goto(self.url + q)
        self.page.wait_for_load_state("networkidle")
        self.page.wait_for_function(LISTO_JS, timeout=15000)
        self.raf()

    def recargar_app(self, seed=7, manual=True):
        self.page.goto(self.url + f"?seed={seed}" + ("&manual=1" if manual else ""))
        self.page.wait_for_load_state("networkidle")
        self.page.wait_for_function(LISTO_JS, timeout=15000)
        self.raf()

    # --- lectura y avance ---
    def js(self, codigo, arg=None):
        return self.page.evaluate(codigo, arg)

    def hub(self):
        return self.js(HUB_JS)

    def ej(self):
        return self.js(EJ_JS)

    def paso(self, ms):
        return self.js(PASO_JS, ms)

    def ticks(self, n=1):
        return self.js(TICKS_JS, n)

    def raf(self):
        self.js(RAF2_JS)

    def abrir_juego(self, j):
        h = self.js(ABRIR_JS, j)
        self.raf()
        self.assertEqual(h["pantalla"], j, f"__arcade.abrir('{j}') no abre el juego")
        return h

    def menu(self):
        self.js(MENU_JS)
        self.raf()

    def hasta_fase(self, fases, max_ticks=900):
        return self.js(HASTA_FASE_JS, {"fases": list(fases), "max": max_ticks})

    # --- entrada real ---
    def tecla(self, k, ticks=2):
        """Pulsación real que sobrevive a entrada por flanco o por nivel: baja, avanza ticks y frames, sube."""
        self.page.keyboard.down(k)
        self.ticks(ticks)
        self.raf()
        self.page.keyboard.up(k)
        self.ticks(1)
        self.raf()

    def clic_tid(self, tid):
        self.tid(tid).click()
        self.js(BLUR_JS)
        self.raf()
        self.ticks(1)

    def a_pantalla(self, x, y):
        return self.js(A_PANTALLA_JS, [x, y])

    def clic_logico(self, x, y):
        px, py = self.a_pantalla(x, y)
        self.page.mouse.click(px, py)
        self.raf()

    def tap_logico(self, x, y):
        px, py = self.a_pantalla(x, y)
        self.page.touchscreen.tap(px, py)
        self.raf()

    def errores_reales(self):
        """Errores de consola sin el 404 de recursos accesorios del servidor de pruebas (favicon)."""
        return [e for e in self.errores if not ("Failed to load resource" in e and "404" in e)]

    def storage(self):
        return self.js(STORAGE_JS, list(CLAVES.values()))

    # --- opciones (en el menú o en la ayuda) ---
    def conmutar_opcion(self, tid, campo, valor):
        """Pulsa el control `tid` hasta que __arcade.estado()[campo] == valor (abre la ayuda si hace falta)."""
        abrio = False
        if not self.tid(tid).is_visible():
            self.clic_tid("btn-ayuda")
            abrio = True
        for _ in range(3):
            if self.hub()[campo] == valor:
                break
            self.tid(tid).click()
            self.js(BLUR_JS)
            self.raf()
        if abrio and self.tid("ayuda").is_visible():
            self.clic_tid("btn-ayuda")
        self.assertEqual(self.hub()[campo], valor, f"{tid} no fija {campo}={valor}")

    # --- circo ---
    def circo_jugando(self):
        """Lleva el circo a `jugando` con un acróbata en vuelo (la intro avanza sola o con Enter/Espacio)."""
        for k in (None, "Enter", "Space"):
            if k:
                self.tecla(k)
            if self.js(CIRCO_LISTO_JS, 600) >= 0:
                return self.ej()
        self.fail(f"el circo no llega a 'jugando' con un acróbata en vuelo: {self.ej()['fase']}")

    def tiro_volando(self, max_ticks=1200):
        for k in (None, "Enter"):
            if k:
                self.tecla(k)
            if self.hasta_fase(["FLYING"], max_ticks) >= 0:
                return self.ej()
        self.fail(f"la galería no llega a FLYING: {self.ej()['fase']}")

    def caidas(self, n):
        r = self.js(CAIDAS_JS, n)
        for k, c in enumerate(r):
            self.assertNotIn("error", c, f"caída {k + 1}: {c}")
            self.assertEqual(c["v1"], c["v0"] - 1, f"la caída {k + 1} resta exactamente una vida: {c}")
        return r


def dist(a, b):
    return math.hypot(a["x"] - b["x"], a["y"] - b["y"])
