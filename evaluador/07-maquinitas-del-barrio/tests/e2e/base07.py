"""Base común de la suite PRD 07 «Las Maquinitas del Barrio». Solo usa lo que fija ACEPTACION.md: ?seed, ?manual=1,
?reto, window.__maquinitas (estado, paso, abrir, menu, paleta, entrada, juego, reto) y la API de cada cartucho y del
reto, los data-testid y las claves de localStorage de §7 del PRD. Todo el JS que se evalúa en la página está en
constantes de este módulo o de los test_*.py y se valida con `node --check` (ver NOTAS-SUITE.md).

Convenciones: 1 tick = 1000/60 ms; tick() avanza un tick con __maquinitas.paso(1000/60); hasta(pred, max) avanza
tick a tick hasta que pred() se cumpla y devuelve los ticks usados o -1. Pauta 1 del programa: después de cada acción
se avanza al menos un tick antes de leer el estado.

También trae el algoritmo exacto de los códigos del reto (§5.4) para calcular en Python códigos válidos y corruptos."""
import re

from apoyo import Caso

CARTUCHOS = ("callebravo", "acropop", "canicazo")
CLAVE_BEST = {c: f"maquinitas.v1.best.{c}" for c in CARTUCHOS}
CLAVE_RETOS = "maquinitas.v1.retos"
CLAVE_MUTE = "maquinitas.v1.mute"
CLAVES = list(CLAVE_BEST.values()) + [CLAVE_RETOS, CLAVE_MUTE]

# ---- códigos del reto (§5.4) ------------------------------------------------------------------------------------
ALFABETO = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
LETRA = {"callebravo": "B", "acropop": "A", "canicazo": "C"}
CARTUCHO_DE = {v: k for k, v in LETRA.items()}


def b31(n, ancho):
    """Número en base 31 con el alfabeto, dígito más significativo primero, con ceros a la izquierda."""
    s = ""
    for _ in range(ancho):
        s = ALFABETO[n % 31] + s
        n //= 31
    assert n == 0, "no cabe en el ancho pedido"
    return s


def verificador(carga):
    return b31(sum((i + 1) * ALFABETO.index(c) for i, c in enumerate(carga)) % 961, 2)


def codigo_reto(cartucho, semilla, letra=None):
    carga = (letra or LETRA[cartucho]) + b31(semilla, 7)
    return f"MQ-{carga}-{verificador(carga)}"


def codigo_resultado(cartucho, semilla, puntaje, letra=None):
    carga = (letra or LETRA[cartucho]) + b31(semilla, 7) + b31(puntaje, 5)
    return f"MQR-{carga}-{verificador(carga)}"


def leer_codigo(texto):
    """Decodifica un código canónico (como lo muestra la app); None si no cumple §5.4 al pie de la letra."""
    m = re.fullmatch(r"MQ-([%s]{8})-([%s]{2})" % (ALFABETO, ALFABETO), texto or "")
    if m:
        carga, v = m.groups()
        if verificador(carga) != v or carga[0] not in CARTUCHO_DE:
            return None
        sem = sum(ALFABETO.index(c) * 31 ** (6 - i) for i, c in enumerate(carga[1:]))
        return {"tipo": "reto", "cartucho": CARTUCHO_DE[carga[0]], "semilla": sem} if sem <= 4294967295 else None
    m = re.fullmatch(r"MQR-([%s]{13})-([%s]{2})" % (ALFABETO, ALFABETO), texto or "")
    if m:
        carga, v = m.groups()
        if verificador(carga) != v or carga[0] not in CARTUCHO_DE:
            return None
        sem = sum(ALFABETO.index(c) * 31 ** (6 - i) for i, c in enumerate(carga[1:8]))
        pts = sum(ALFABETO.index(c) * 31 ** (4 - i) for i, c in enumerate(carga[8:]))
        if sem > 4294967295 or pts > 10000000:
            return None
        return {"tipo": "resultado", "cartucho": CARTUCHO_DE[carga[0]], "semilla": sem, "puntaje": pts}
    return None


def normal(codigo):
    """Forma comparable de un código: sin espacios ni guiones, en mayúsculas."""
    return re.sub(r"[\s-]", "", str(codigo or "")).upper()


# ---- JS común -----------------------------------------------------------------------------------------------------
PRE = """const M = window.__maquinitas, T = 1000 / 60;
  const C = v => JSON.parse(JSON.stringify(v));
  const H = () => C(M.estado());
  const J = () => M.juego();
  const E = () => { const j = M.juego(); return j ? C(j.estado()) : null; };
  const R = () => M.reto();
  const ER = () => { const r = M.reto(); return r ? C(r.estado()) : null; };
  const tick = (n = 1) => { for (let i = 0; i < n; i++) M.paso(T); };
  const hasta = (pred, max) => { for (let i = 0; i <= max; i++) { if (pred()) return i; if (i < max) M.paso(T); } return -1; };
  const BOT = ['arriba', 'abajo', 'izquierda', 'derecha', 'A', 'B', 'START'];
  const ent = (j, b, v) => M.entrada(j, b, v);
  const tap = (j, b) => { M.entrada(j, b, true); M.entrada(j, b, false); };
  const soltar = j => { for (const b of BOT) M.entrada(j, b, false); };
  const rap = o => Math.hypot(o.vx || 0, o.vy || 0);
  const punt = e => e ? (e.jugadores ? e.jugadores.slice().sort((a, b) => a.n - b.n).map(p => p.puntaje) : e.puntaje) : null;
  const J1 = e => e.jugadores.find(p => p.n === 1) || e.jugadores[0];
  const J2 = e => e.jugadores.find(p => p.n === 2) || e.jugadores[1];
  const enJuego = () => { const e = E(); return !!e && e.fase !== 'preparados'; };
  // bots guionados deterministas: leen el estado y pulsan con entrada(); misma semilla => mismas entradas
  const botCB = (jug) => (k) => { const e = E(); if (!e) return;
    for (let n = 1; n <= jug; n++) { const p = e.jugadores.find(q => q.n === n) || e.jugadores[n - 1];
      ent(n, 'izquierda', false); ent(n, 'derecha', false);
      if (e.fase !== 'jugando' || !p || p.corazones <= 0) continue;
      let d = null; for (const en of e.enemigos) { const dd = en.x - p.x; if (d === null || Math.abs(dd) < Math.abs(d)) d = dd; }
      if (d === null) { if (e.churros.length) ent(n, e.churros[0].x > p.x ? 'derecha' : 'izquierda', true); continue; }
      if (Math.abs(d) > 22) ent(n, d > 0 ? 'derecha' : 'izquierda', true);
      else { if ((k + n) % 6 === 0) tap(n, d > 0 ? 'derecha' : 'izquierda');
        if ((k + 3 * n) % 12 === 0) tap(n, 'B'); else if ((k + 3 * n) % 12 === 6) tap(n, 'A'); } } };
  const botAP = (jug) => (k) => { const e = E(); if (!e) return; const n = jug === 2 ? (e.turno || 1) : 1;
    if (jug === 2) soltar(3 - n);
    if (e.fase === 'esperando') { ent(n, 'izquierda', false); ent(n, 'derecha', false); if (k % 10 === 0) tap(n, 'A'); return; }
    if (e.fase !== 'jugando') { ent(n, 'izquierda', false); ent(n, 'derecha', false); return; }
    const dx = e.acrobata.x - e.lona.x + (((k >> 6) % 3) - 1) * 7;
    ent(n, 'izquierda', dx < -2); ent(n, 'derecha', dx > 2); };
  const botCZ = (jug) => { let fase = 0, cuenta = 0, tiros = 0, espera = 0, dir = 'arriba', jn = 1;
    return (k) => { const e = E(); if (!e) return;
      if (fase === 0) { if (e.fase !== 'apuntando') return; jn = jug === 2 ? (e.turno || 1) : 1;
        dir = e.angulo > -90 ? 'arriba' : 'abajo'; cuenta = (tiros * 11) % 25; fase = 1;
        if (cuenta > 0) ent(jn, dir, true); return; }
      if (fase === 1) { if (cuenta > 0) { cuenta--; if (cuenta > 0) return; ent(jn, dir, false); }
        fase = 2; cuenta = 20 + (tiros * 17) % 40; ent(jn, 'A', true); return; }
      if (fase === 2) { cuenta--; if (cuenta <= 0) { ent(jn, 'A', false); tiros++; fase = 3; espera = 0; } return; }
      if (e.fase === 'rodando' || ++espera > 5) fase = 0; }; };
  const hacerBot = (cart, jug) => cart === 'callebravo' ? botCB(jug) : cart === 'acropop' ? botAP(jug) : botCZ(jug);
  """


def fn(cuerpo):
    """Función JS `(arg) => {...}` con los ayudantes PRE disponibles."""
    return "(arg) => {\n  " + PRE + cuerpo + "\n}"


LISTO_JS = ("() => !!window.__maquinitas && typeof window.__maquinitas.estado === 'function' && "
            "!!window.__maquinitas.estado()")
H_JS = fn("return H();")
E_JS = fn("return E();")
ER_JS = fn("return ER();")
PASO_JS = fn("M.paso(arg); return H().tick;")
TICKS_JS = fn("tick(arg); return H().tick;")
HASTA_PANTALLA_JS = fn("return hasta(() => arg.p.includes(H().pantalla), arg.max);")
HASTA_FASE_JS = fn("return hasta(() => { const e = E(); return !!e && arg.f.includes(e.fase); }, arg.max);")
ABRIR_JS = fn("""if (H().pantalla !== 'selector') { M.menu(); tick(); }
  M.abrir(arg.c, arg.m); tick();
  if (arg.m === 'RETO') return {t: hasta(() => R() !== null, 150), h: H(), r: ER()};
  const t = hasta(() => H().pantalla === 'juego' && E() !== null, 150);
  const t2 = arg.listo ? hasta(enJuego, 240) : 0;
  return {t, t2, h: H(), e: E()};""")
MENU_JS = fn("M.menu(); tick(); return H();")
PALETA_LISTA_JS = fn("return C(M.paleta());")
# corre el bot del cartucho activo `arg.n` ticks (o hasta 'fin' si arg.fin) y devuelve puntajes y fase
GUION_JS = fn("""const bot = hacerBot(arg.c, arg.jug); let k = 0, err = null;
  try { for (; k < arg.n; k++) { const e = E(); if (!e) break; if (arg.fin && e.fase === 'fin') break; bot(k); tick(); } }
  catch (x) { err = String(x && x.stack || x); }
  for (let n = 1; n <= arg.jug; n++) soltar(n); tick();
  const e = E(); return {k, err, puntaje: punt(e), fase: e && e.fase, h: H()};""")
RAF2_JS = "() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))"
BLUR_JS = "() => { if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); }"
STORAGE_JS = """(claves) => { const o = {}; for (const k of claves) { try { o[k] = localStorage.getItem(k); }
  catch (e) { o[k] = '#error'; } } return o; }"""
FIJAR_STORAGE_INIT = """(() => { try { if (sessionStorage.getItem('__fijado')) return; sessionStorage.setItem('__fijado', '1');
  const o = %s; for (const k of Object.keys(o)) localStorage.setItem(k, o[k]); } catch (e) {} })();"""

OCULTAR_JS = """() => { Object.defineProperty(document, 'visibilityState', {configurable: true, get: () => 'hidden'});
  Object.defineProperty(document, 'hidden', {configurable: true, get: () => true});
  document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('blur')); }"""
MOSTRAR_JS = """() => { Object.defineProperty(document, 'visibilityState', {configurable: true, get: () => 'visible'});
  Object.defineProperty(document, 'hidden', {configurable: true, get: () => false});
  document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('focus')); }"""
SOLO_BLUR_JS = "() => { window.dispatchEvent(new Event('blur')); }"
SOLO_FOCUS_JS = "() => { window.dispatchEvent(new Event('focus')); }"

STORAGE_BLOQUEADO_INIT = """(() => { const err = () => { throw new DOMException('almacenamiento bloqueado', 'SecurityError'); };
  try { Object.defineProperty(window, 'localStorage', {configurable: true, get: err}); } catch (e) {}
  for (const m of ['getItem', 'setItem', 'removeItem', 'clear', 'key']) { try { Storage.prototype[m] = err; } catch (e) {} } })();"""

# píxeles del canvas frente a paleta(): se copia el canvas a uno auxiliar del mismo tamaño (sin escalar) y se lee con
# getImageData; la capa crt (DOM) no cuenta. Todo píxel debe ser opaco y de la paleta (§4.3: "todo píxel").
PIXELES_JS = """() => { const c = document.querySelector('[data-testid="pantalla"]');
  const pal = window.__maquinitas.paleta().map(s => parseInt(String(s).slice(1), 16));
  const set = new Set(pal); const t = document.createElement('canvas'); t.width = c.width; t.height = c.height;
  const g = t.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(c, 0, 0);
  const d = g.getImageData(0, 0, t.width, t.height).data; const fuera = new Map(); let n = 0, transp = 0;
  const usados = new Set();
  for (let i = 0; i < d.length; i += 4) { const v = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
    if (d[i + 3] !== 255) { transp++; continue; } usados.add(v);
    if (!set.has(v)) { n++; const k = '#' + v.toString(16).padStart(6, '0'); fuera.set(k, (fuera.get(k) || 0) + 1); } }
  return {w: t.width, h: t.height, fuera: n, transp, usados: usados.size,
    top: [...fuera.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6)}; }"""

# caja CSS del canvas y del contenido
CANVAS_CAJA_JS = """() => { const c = document.querySelector('[data-testid="pantalla"]'); const r = c.getBoundingClientRect();
  const s = getComputedStyle(c); const pl = parseFloat(s.paddingLeft) || 0, pr = parseFloat(s.paddingRight) || 0;
  const pt = parseFloat(s.paddingTop) || 0, pb = parseFloat(s.paddingBottom) || 0;
  const bl = parseFloat(s.borderLeftWidth) || 0, br = parseFloat(s.borderRightWidth) || 0;
  const bt = parseFloat(s.borderTopWidth) || 0, bb = parseFloat(s.borderBottomWidth) || 0;
  return {tag: c.tagName, aw: c.getAttribute('width'), ah: c.getAttribute('height'), left: r.left, top: r.top,
    right: r.right, bottom: r.bottom, w: r.width - pl - pr - bl - br, h: r.height - pt - pb - bt - bb,
    render: s.imageRendering, vw: window.innerWidth, vh: window.innerHeight, sw: document.documentElement.scrollWidth}; }"""


class Base(Caso):
    """Abre la app con ?seed=N&manual=1 (scripts de inicio opcionales) y da ayudantes sobre window.__maquinitas."""

    def abrir_app(self, seed=7, manual=True, init=(), extra="", selector=True, page=None, base=None):
        for s in init:
            self.ctx.add_init_script(s)
        self._q = (seed, manual, extra)
        self._ir(page or self.page, base or self.url, seed, manual, extra, selector)

    def _ir(self, page, base, seed, manual, extra, selector):
        q = []
        if seed is not None:
            q.append(f"seed={seed}")
        if manual:
            q.append("manual=1")
        if extra:
            q.append(extra)
        page.goto(base + ("?" + "&".join(q) if q else ""))
        page.wait_for_load_state("load")
        page.wait_for_function(LISTO_JS, timeout=15000)
        page.evaluate(RAF2_JS)
        if selector and manual:
            t = page.evaluate(HASTA_PANTALLA_JS, {"p": ["selector"], "max": 300})
            self.assertGreaterEqual(t, 0, f"la consola no llega al selector tras el arranque: {page.evaluate(H_JS)}")
            page.evaluate(RAF2_JS)

    def recargar_app(self, seed=7, manual=True, extra="", selector=True):
        self._ir(self.page, self.url, seed, manual, extra, selector)

    # --- lectura y avance ---
    def js(self, codigo, arg=None):
        return self.page.evaluate(codigo, arg)

    def h(self):
        return self.js(H_JS)

    def ej(self):
        return self.js(E_JS)

    def er(self):
        return self.js(ER_JS)

    def paso(self, ms):
        return self.js(PASO_JS, ms)

    def ticks(self, n=1):
        return self.js(TICKS_JS, n)

    def raf(self):
        self.js(RAF2_JS)

    def hasta_fase(self, fases, max_ticks=600):
        return self.js(HASTA_FASE_JS, {"f": list(fases), "max": max_ticks})

    def hasta_pantalla(self, pantallas, max_ticks=300):
        return self.js(HASTA_PANTALLA_JS, {"p": list(pantallas), "max": max_ticks})

    def abrir_cart(self, cart, modo="1J", listo=True):
        """__maquinitas.abrir(cart, modo) desde el selector; espera la pantalla 'juego' y, si `listo`, que termine
        'preparados'. Con modo 'RETO' espera a que reto() exista."""
        r = self.js(ABRIR_JS, {"c": cart, "m": modo, "listo": listo})
        self.raf()
        if modo == "RETO":
            self.assertGreaterEqual(r["t"], 0, f"abrir('{cart}', 'RETO') no lleva a la pantalla del reto: {r['h']}")
            return r["r"]
        self.assertGreaterEqual(r["t"], 0, f"abrir('{cart}', '{modo}') no abre el juego: {r['h']}")
        self.assertEqual((r["h"]["cartucho"], r["h"]["modo"]), (cart, modo), "estado() refleja cartucho y modo")
        if listo:
            self.assertGreaterEqual(r["t2"], 0, f"{cart}: no termina 'preparados': {r['e'] and r['e'].get('fase')}")
        return r["e"]

    def menu(self):
        self.js(MENU_JS)
        self.raf()

    def guion(self, cart, jug, n, fin=False):
        r = self.js(GUION_JS, {"c": cart, "jug": jug, "n": n, "fin": fin})
        self.assertIsNone(r["err"], f"excepción durante el guion de {cart}: {r['err']}")
        return r

    # --- entrada real ---
    def tecla(self, k, ticks=2):
        """Pulsación real que sobrevive a entrada por flanco o por nivel: baja, avanza ticks y frames, sube."""
        self.page.keyboard.down(k)
        self.ticks(ticks)
        self.raf()
        self.page.keyboard.up(k)
        self.ticks(1)
        self.raf()

    def clic_tid(self, tid, ticks=1):
        self.tid(tid).click()
        self.js(BLUR_JS)
        self.raf()
        self.ticks(ticks)

    def errores_reales(self):
        """Errores de consola sin el 404 de recursos accesorios del servidor de pruebas (favicon)."""
        return [e for e in self.errores if not ("Failed to load resource" in e and "404" in e)]

    def storage(self, claves=None):
        return self.js(STORAGE_JS, list(claves or CLAVES))

    def pixeles(self):
        self.raf()
        return self.js(PIXELES_JS)

    def assert_paleta(self, ctx):
        p = self.pixeles()
        self.assertEqual((p["w"], p["h"]), (320, 240), f"{ctx}: canvas lógico 320×240")
        self.assertEqual(p["transp"], 0, f"{ctx}: hay píxeles no opacos en el canvas (todo píxel es de la paleta)")
        self.assertEqual(p["fuera"], 0, f"{ctx}: {p['fuera']} píxeles fuera de paleta(); más frecuentes: {p['top']}")
        return p

    # --- opciones (en el selector o en la ayuda) ---
    def conmutar_opcion(self, tid, campo, valor):
        """Pulsa el control `tid` hasta que estado()[campo] == valor (abre la ayuda si hace falta)."""
        abrio = False
        if not self.tid(tid).is_visible():
            self.clic_tid("btn-ayuda")
            abrio = True
        for _ in range(3):
            if self.h()[campo] == valor:
                break
            self.tid(tid).click()
            self.js(BLUR_JS)
            self.raf()
            self.ticks(1)
        if abrio and self.tid("ayuda").is_visible():
            self.clic_tid("btn-ayuda")
        self.assertEqual(self.h()[campo], valor, f"{tid} no fija {campo}={valor}")
