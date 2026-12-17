"""AC10 · PRD 07 §4.7, §7; AC-17, AC-18, AC-20, AC-21 (AC-22 en unit/test_contrato.py): récords, pausa, accesibilidad,
30 ciclos, offline y consola limpia.

Cubre: récord mayor por cartucho en maquinitas.v1.best.<cartucho>, aislado de los otros, que sobrevive a recargar y no
baja con una partida peor; valores corruptos ignorados; localStorage que lanza → almacenamiento 'memoria', aviso visible,
récord en memoria y cero errores (AC-17); START (tecla y botón) pausa y reanuda congelando la simulación; ocultar la página
o perder el foco pausa cada cartucho y suelta las teclas sostenidas (AC-18); con opt-movimiento no hay temblor (ni en la
caja CSS del canvas ni desplazando la imagen); ningún destello a pantalla completa más de 3 veces por segundo; foco de
teclado visible en los botones de la carcasa (AC-20); 30 ciclos de entrar y salir de los cartuchos sin listeners ni
bucles duplicados y con una simulación como máximo; en tiempo real (sin ?manual) cero solicitudes fuera del origen local,
cero errores de consola y cero excepciones (AC-21)."""
import json

from base07 import (Base, CARTUCHOS, CLAVE_BEST, CLAVES, FIJAR_STORAGE_INIT, MOSTRAR_JS, OCULTAR_JS, SOLO_BLUR_JS,
                    SOLO_FOCUS_JS, STORAGE_BLOQUEADO_INIT, codigo_reto, fn)
from test_callebravo import MATAR_JS
from test_consola import BOTONES, FIN_JS

LISTENERS_INIT = """(() => { const act = new Map(); const clave = (t, o) => t + '|' + (typeof o === 'boolean' ? o : !!(o && o.capture));
  const add = EventTarget.prototype.addEventListener, rem = EventTarget.prototype.removeEventListener;
  const vigilado = t => t === window || t === document || t === document.body;
  EventTarget.prototype.addEventListener = function (tipo, f, o) { const t = this == null ? window : this;
    if (vigilado(t) && f && !(o && typeof o === 'object' && o.once)) { const k = clave(tipo, o);
      if (!act.has(k)) act.set(k, new Set()); const s = act.get(k); s.add(f);
      if (o && typeof o === 'object' && o.signal) o.signal.addEventListener('abort', () => s.delete(f)); }
    return add.call(t, tipo, f, o); };
  EventTarget.prototype.removeEventListener = function (tipo, f, o) { const t = this == null ? window : this;
    if (vigilado(t)) { const s = act.get(clave(tipo, o)); if (s) s.delete(f); } return rem.call(t, tipo, f, o); };
  window.__listeners = () => { let c = 0; const d = {}; for (const [k, s] of act) { c += s.size; if (s.size) d[k] = s.size; } return {c, d}; };
  window.__raf = 0; const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = cb => { window.__raf++; return raf(cb); }; })();"""

# Copia 1:1 del canvas comparada con el cuadro anterior: proporción de píxeles que cambian (muestreo cada 2 px), la que
# se aclara > 40 de luminancia, y el desplazamiento global (±4 px) que mejor explica el cambio. También la caja CSS y
# los transform del canvas y sus ancestros (un temblor hecho en el DOM la cambia).
CUADRO_JS = """(reiniciar) => { const c = document.querySelector('[data-testid="pantalla"]'); const t = document.createElement('canvas');
  t.width = 320; t.height = 240; const g = t.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(c, 0, 0);
  const d = new Uint32Array(g.getImageData(0, 0, 320, 240).data.buffer); const prev = window.__cuadro; window.__cuadro = d;
  const r = c.getBoundingClientRect(); let tr = ''; for (let a = c; a && a !== document.documentElement; a = a.parentElement) tr += getComputedStyle(a).transform + '|';
  const caja = [r.left, r.top, r.width, r.height].map(v => Math.round(v * 10) / 10).join(',') + '|' + tr;
  if (!prev || reiniciar) return {caja, cambio: 0, brillo: 0, mejor: 0, shift: [0, 0]};
  const lum = v => (v & 255) * 0.299 + ((v >>> 8) & 255) * 0.587 + ((v >>> 16) & 255) * 0.114;
  let m0 = 0, n = 0, sube = 0;
  for (let y = 4; y < 236; y += 2) for (let x = 4; x < 316; x += 2) { n++; const i = y * 320 + x;
    if (d[i] !== prev[i]) { m0++; if (lum(d[i]) - lum(prev[i]) > 40) sube++; } }
  let mejor = m0, shift = [0, 0];
  if (m0 > 0.05 * n) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { if (!dx && !dy) continue; let m = 0;
    for (let y = 4; y < 236; y += 2) for (let x = 4; x < 316; x += 2) if (d[y * 320 + x] !== prev[(y + dy) * 320 + x + dx]) m++;
    if (m < mejor) { mejor = m; shift = [dx, dy]; } }
  return {caja, cambio: m0 / n, brillo: sube / n, mejor: mejor / n, shift}; }"""
# eventos fuertes de CALLE BRAVO: patadas que conectan contra un bruto y un jefe, y daño recibido
EVENTO_CB_JS = fn("""const p = J1(E()); const dir = p.x < 160 ? 1 : -1;
  if (arg === 'herir') { J().fixture('herir', 1); tick(); return true; }
  tap(1, dir > 0 ? 'derecha' : 'izquierda'); tick(2); J().fixture('enemigo', arg, 16 * dir, 0); tick(); tap(1, 'B'); tick(); return true;""")
EVENTO_AP_JS = fn("""const e = E(); if (e.fase === 'esperando') { tap(e.turno || 1, 'A'); tick(); }
  if (arg === 'escape') { J().fixture('escape'); tick(); return true; }
  J().fixture('globo', 160, 100, arg, arg === 'azul'); tick(); return true;""")
EVENTO_CZ_JS = fn("""if (E().fase !== 'apuntando') hasta(() => E().fase === 'apuntando', 600);
  J().fixture('tirar', arg[0], arg[1], arg[2]); tick(); return true;""")
ESTADO_PAUSA_JS = fn("""const e = E(); const s = {fase: e.fase};
  if (H().cartucho === 'callebravo') { s.j = e.jugadores; s.en = e.enemigos; s.t = e.t; }
  else if (H().cartucho === 'acropop') { s.a = e.acrobata; s.g = e.globos; s.l = e.lona; }
  else { s.ti = e.tirita; s.c = e.canicas; s.f = e.fuerza; } return s;""")
FOCO_JS = """(id) => { const e = document.activeElement; if (!e || e.dataset.testid !== id) return null; const s = getComputedStyle(e);
  return {os: s.outlineStyle, ow: parseFloat(s.outlineWidth) || 0, oc: s.outlineColor, bs: s.boxShadow, bc: s.borderColor, bg: s.backgroundColor}; }"""
SIN_FOCO_JS = """(id) => { const e = document.querySelector(`[data-testid="${id}"]`); e.blur(); const s = getComputedStyle(e);
  return {os: s.outlineStyle, ow: parseFloat(s.outlineWidth) || 0, oc: s.outlineColor, bs: s.boxShadow, bc: s.borderColor, bg: s.backgroundColor}; }"""
RECURSOS_JS = "() => performance.getEntriesByType('resource').map(r => r.name)"


class Records(Base):
    def jugar_con_puntaje(self, cart):
        """Partida 1J que termina con un puntaje conocido (>0) usando fixtures; devuelve el puntaje final."""
        self.menu()
        self.abrir_cart(cart)
        if cart == "callebravo":
            r = self.js(MATAR_JS, 1)
            self.assertTrue(r["ok"], f"el matón cae: {r}")
        elif cart == "acropop":
            self.js(fn("for (let i = 0; i < 300 && E().fase !== 'jugando'; i++) { if (E().fase === 'esperando' && i % 3 === 0) tap(1, 'A'); tick(); } J().fixture('puntaje', 777); tick(); return true;"))
        else:
            self.js(fn("J().fixture('canicas', [[30, 40], [290, 40], [160, 120]]); tick(); J().fixture('tirar', 20, -160, 0); hasta(() => E().fase === 'apuntando', 900); tick(2); return true;"))
        p = self.ej()
        p = p["jugadores"][0]["puntaje"] if cart == "callebravo" else p["puntaje"][0]
        self.assertGreater(p, 0)
        r = self.js(FIN_JS)  # herir, escapes y tiros nulos: no suman puntos
        self.assertEqual(r["fase"], "fin")
        self.assertGreaterEqual(r["t"], 0, "resultados")
        return p

    def test_ac10_records_por_cartucho_aislados_y_persistentes(self):
        self.abrir_app(seed=71)
        self.assertEqual(self.h()["records"], {c: 0 for c in CARTUCHOS})
        self.assertEqual(self.h()["almacenamiento"], "local")
        self.assertFalse(self.tid("aviso-almacenamiento").is_visible(), "con localStorage no hay aviso")
        s = self.jugar_con_puntaje("callebravo")
        self.menu()
        self.assertEqual(self.h()["records"], {"callebravo": s, "acropop": 0, "canicazo": 0}, "récord de CALLE BRAVO, los otros intactos")
        st = self.storage()
        self.assertEqual(st[CLAVE_BEST["callebravo"]], str(s), "récord en maquinitas.v1.best.callebravo")
        for c in ("acropop", "canicazo"):
            self.assertIn(st[CLAVE_BEST[c]], (None, "0"), f"superar CALLE BRAVO no escribe el récord de {c}")
        self.recargar_app(seed=71)
        self.assertEqual(self.h()["records"]["callebravo"], s, "el récord sobrevive a recargar")
        a = self.jugar_con_puntaje("acropop")
        z = self.jugar_con_puntaje("canicazo")
        self.menu()
        self.assertEqual(self.h()["records"], {"callebravo": s, "acropop": a, "canicazo": z}, "récords aislados por cartucho")
        self.menu()
        self.abrir_cart("callebravo")
        self.js(FIN_JS)
        self.menu()
        self.assertEqual(self.h()["records"]["callebravo"], s, "una partida peor no rebaja el récord")
        self.recargar_app(seed=71)
        st = self.storage()
        self.assertEqual([st[CLAVE_BEST[c]] for c in CARTUCHOS], [str(s), str(a), str(z)])
        self.assertEqual(self.excepciones, [])

    def test_ac10_storage_bloqueado_memoria_aviso_y_sin_errores(self):
        self.abrir_app(seed=71, init=[STORAGE_BLOQUEADO_INIT])
        h = self.h()
        self.assertEqual(h["almacenamiento"], "memoria", "localStorage que lanza → récords en memoria")
        self.assertEqual(h["records"], {c: 0 for c in CARTUCHOS})
        self.assertTrue(self.tid("aviso-almacenamiento").is_visible(), "se avisa que el récord es temporal")
        s = self.jugar_con_puntaje("callebravo")
        self.menu()
        self.assertEqual(self.h()["records"]["callebravo"], s, "el récord queda en memoria")
        self.clic_tid("btn-sonido")
        self.clic_tid("btn-sonido")
        self.assertEqual(self.excepciones, [], "sin excepciones con storage bloqueado")
        self.assertEqual(self.errores_reales(), [], "sin errores de consola con storage bloqueado")

    def test_ac10_valores_corruptos_se_ignoran(self):
        corrupto = {CLAVE_BEST["callebravo"]: "abc", CLAVE_BEST["acropop"]: "-5", CLAVE_BEST["canicazo"]: "12x",
                    "maquinitas.v1.retos": "{no es json", "maquinitas.v1.mute": "2"}
        self.abrir_app(seed=71, init=[FIJAR_STORAGE_INIT % json.dumps(corrupto)])
        h = self.h()
        self.assertEqual(h["records"], {c: 0 for c in CARTUCHOS}, "un récord corrupto se ignora (0)")
        self.assertFalse(h["mute"], "un mute corrupto se ignora")
        self.abrir_cart("canicazo", "RETO")
        r = self.js(fn("R().cargar(arg); tick(2); R().jugar(); tick(2); return ER();"), codigo_reto("canicazo", 9))
        self.assertTrue(r["oficial"], "con la lista de retos corrupta, un reto nuevo es oficial")
        self.assertEqual(self.excepciones, [])
        self.assertLessEqual(set(corrupto), set(CLAVES), "solo claves de §7")


class Pausa(Base):
    def setUp(self):
        super().setUp()
        self.abrir_app(seed=73)

    def preparar(self, cart):
        self.menu()
        self.abrir_cart(cart)
        if cart == "acropop":
            self.js(fn("for (let i = 0; i < 300 && E().fase !== 'jugando'; i++) { if (E().fase === 'esperando' && i % 3 === 0) tap(1, 'A'); tick(); } return true;"))
        elif cart == "canicazo":
            self.js(fn("J().fixture('tirar', 160, -90, 0.6); tick(3); return true;"))
        else:
            self.ticks(30)
        return self.ej()["fase"]

    def test_ac10_start_pausa_y_reanuda(self):
        for cart in CARTUCHOS:
            for modo in ("tecla", "boton"):
                f0 = self.preparar(cart)
                if modo == "tecla":
                    self.tecla("Enter", ticks=1)
                else:
                    self.clic_tid("btn-start")
                s1 = self.js(ESTADO_PAUSA_JS)
                self.assertEqual(s1["fase"], "pausa", f"{cart}: START ({modo}) pausa")
                self.paso(1500)
                self.assertEqual(self.js(ESTADO_PAUSA_JS), s1, f"{cart}: la pausa congela la simulación")
                if modo == "tecla":
                    self.tecla("Enter", ticks=1)
                else:
                    self.clic_tid("btn-start")
                self.assertEqual(self.ej()["fase"], f0, f"{cart}: START reanuda en la misma fase")
                self.ticks(20)
                self.assertNotEqual(self.js(ESTADO_PAUSA_JS), s1, f"{cart}: tras reanudar la simulación avanza")

    def test_ac10_ocultar_o_perder_foco_pausa_cada_cartucho(self):
        for cart in CARTUCHOS:
            for ocultar, mostrar, nombre in ((OCULTAR_JS, MOSTRAR_JS, "ocultar"), (SOLO_BLUR_JS, SOLO_FOCUS_JS, "blur")):
                self.preparar(cart)
                self.js(ocultar)
                self.raf()
                self.ticks(1)
                s1 = self.js(ESTADO_PAUSA_JS)
                self.assertEqual(s1["fase"], "pausa", f"{cart}: {nombre} pausa")
                self.paso(2000)
                self.assertEqual(self.js(ESTADO_PAUSA_JS), s1, f"{cart}: {nombre}: la simulación no avanza")
                self.js(mostrar)
                self.raf()

    def test_ac10_perder_foco_suelta_las_teclas_sostenidas(self):
        self.preparar("callebravo")
        x0 = self.ej()["jugadores"][0]["x"]
        k = "d" if x0 < 160 else "a"
        self.page.keyboard.down(k)
        self.ticks(10)
        x1 = self.ej()["jugadores"][0]["x"]
        self.assertGreater(abs(x1 - x0), 5, "la tecla sostenida mueve a J1")
        self.js(SOLO_BLUR_JS)
        self.raf()
        self.js(SOLO_FOCUS_JS)
        self.raf()
        if self.ej()["fase"] == "pausa":
            self.tecla("Enter", ticks=1)
        self.assertEqual(self.ej()["fase"], "jugando")
        x2 = self.ej()["jugadores"][0]["x"]
        self.ticks(30)
        x3 = self.ej()["jugadores"][0]["x"]
        self.page.keyboard.up(k)
        self.assertAlmostEqual(x3, x2, delta=0.5, msg="al perder el foco se sueltan las teclas sostenidas")


class Accesibilidad(Base):
    def capturar(self, n, evento=None, arg=None):
        out = []
        for i in range(n):
            if evento and i == 0:
                self.js(evento, arg)
            else:
                self.ticks(1)
            self.raf()
            c = self.js(CUADRO_JS, False)
            c["fase"] = (self.ej() or {}).get("fase")
            out.append(c)
        return out

    def escena_fuerte(self):
        self.menu()
        self.abrir_cart("callebravo")
        self.raf()
        self.js(CUADRO_JS, True)
        cs = []
        for ev in ("bruto", "bruto", "herir", "jefe", "bruto"):
            cs += self.capturar(30, EVENTO_CB_JS, ev)
        return cs

    def test_ac10_movimiento_reducido_sin_temblor(self):
        self.abrir_app(seed=75)
        self.conmutar_opcion("opt-movimiento", "reducirMovimiento", False)
        control = self.escena_fuerte()
        tiembla_control = [c for c in control if c["shift"] != [0, 0] and c["mejor"] < 0.5 * c["cambio"]]
        self.menu()
        self.conmutar_opcion("opt-movimiento", "reducirMovimiento", True)
        cs = self.escena_fuerte()
        cajas = {c["caja"] for c in cs}
        self.assertEqual(len(cajas), 1, f"con opt-movimiento la pantalla no se mueve en el DOM: {sorted(cajas)[:3]}")
        tiembla = [c for c in cs if c["shift"] != [0, 0] and c["mejor"] < 0.5 * c["cambio"]]
        self.assertEqual(tiembla, [], f"con opt-movimiento la imagen no tiembla (sin opción: {len(tiembla_control)} cuadros con temblor)")
        self.assertTrue(self.h()["reducirMovimiento"])

    def test_ac10_sin_destellos_repetidos(self):
        self.abrir_app(seed=75)
        cs = self.escena_fuerte()
        self.menu()
        self.abrir_cart("acropop")
        self.js(CUADRO_JS, True)
        for ev in ("rojo", "rojo", "rojo", "azul", "escape", "amarillo"):
            cs += self.capturar(20, EVENTO_AP_JS, ev)
        self.menu()
        self.abrir_cart("canicazo")
        self.js(CUADRO_JS, True)
        for ev in ([160, -90, 1.0], [20, -160, 0], [262, -135, 0.8]):
            cs += self.capturar(40, EVENTO_CZ_JS, ev)
        juego = [c for c in cs if c["fase"] in ("jugando", "esperando", "apuntando", "rodando", "cargando")]
        flash = [1 if c["brillo"] > 0.5 else 0 for c in juego]
        inicios = [i for i, f in enumerate(flash) if f and (i == 0 or not flash[i - 1])]
        for i in inicios:
            enventana = [j for j in inicios if i <= j < i + 60]
            self.assertLessEqual(len(enventana), 3, f"destellos a pantalla completa: {len(enventana)} en 1 s")

    def test_ac10_foco_de_teclado_visible_en_los_botones(self):
        self.abrir_app(seed=75)
        sin = {b: self.js(SIN_FOCO_JS, b) for b in BOTONES}
        vistos = {}
        for _ in range(80):
            self.page.keyboard.press("Tab")
            tid = self.js("() => document.activeElement && document.activeElement.dataset.testid")
            if tid in BOTONES and tid not in vistos:
                vistos[tid] = self.js(FOCO_JS, tid)
            if len(vistos) == len(BOTONES):
                break
        self.assertEqual(set(vistos), set(BOTONES), "los botones de la carcasa se alcanzan con Tab")
        for b, f in vistos.items():
            s = sin[b]
            contorno = f["os"] not in ("none", "hidden") and f["ow"] > 0 and (f["os"], f["ow"], f["oc"]) != (s["os"], s["ow"], s["oc"])
            sombra = f["bs"] != "none" and f["bs"] != s["bs"]
            borde = f["bc"] != s["bc"]
            self.assertTrue(contorno or sombra or borde, f"{b}: foco de teclado visible (contorno, sombra o borde): {f} vs {s}")


class Ciclos(Base):
    def test_ac10_30_ciclos_sin_listeners_ni_bucles_duplicados(self):
        self.abrir_app(seed=77, init=[LISTENERS_INIT])
        # calentamiento: cada cartucho y el reto una vez (registros perezosos, audio)
        self.tecla("d")
        self.tecla("a")
        for cart in CARTUCHOS:
            self.abrir_cart(cart)
            self.ticks(30)
            self.tecla("f")
            self.clic_tid("btn-menu")
        self.abrir_cart("canicazo", "RETO")
        self.menu()
        self.ticks(5)
        l0 = self.js("() => window.__listeners()")
        r0 = self.js("() => window.__raf")
        self.page.wait_for_timeout(1000)
        tasa0 = self.js("() => window.__raf") - r0
        self.assertGreater(tasa0, 10, "hay un bucle de dibujo (requestAnimationFrame)")
        for i in range(30):
            cart = CARTUCHOS[i % 3]
            modo = "2J" if i % 4 == 3 else "1J"
            self.abrir_cart(cart, modo)
            h = self.h()
            self.assertEqual((h["pantalla"], h["simulaciones"]), ("juego", 1), f"ciclo {i + 1}: una simulación en {cart}")
            self.ticks(15 + 5 * (i % 4))
            self.tecla("f")
            if i % 5 == 2:
                self.tecla("Enter")
            self.assertLessEqual(self.h()["simulaciones"], 1)
            salida = i % 3
            if salida == 0:
                self.tecla("Escape")
            elif salida == 1:
                self.clic_tid("btn-menu")
            else:
                self.menu()
            self.ticks(1)
            h = self.h()
            self.assertEqual((h["pantalla"], h["simulaciones"]), ("selector", 0), f"ciclo {i + 1}: vuelve al selector")
            if i % 10 == 9:
                self.abrir_cart("acropop", "RETO")
                self.tecla("Escape")
        self.ticks(5)
        l1 = self.js("() => window.__listeners()")
        self.assertLessEqual(l1["c"], l0["c"], f"listeners en window/document crecen tras 30 ciclos: {l0['d']} → {l1['d']}")
        r1 = self.js("() => window.__raf")
        self.page.wait_for_timeout(1000)
        tasa1 = self.js("() => window.__raf") - r1
        self.assertLessEqual(tasa1, tasa0 * 1.5 + 5, f"bucles de dibujo duplicados: {tasa0} → {tasa1} rAF/s")
        self.assertEqual(self.excepciones, [])
        self.assertEqual(self.errores_reales(), [], "cero errores de consola en 30 ciclos")


class TiempoReal(Base):
    def test_ac10_tiempo_real_sin_red_ni_errores(self):
        self.abrir_app(seed=None, manual=False, selector=False)
        self.page.wait_for_function("() => window.__maquinitas.estado().pantalla === 'selector'", timeout=10000)
        kb = self.page.keyboard
        for cart in CARTUCHOS:
            for modo in ("1J", "2J"):
                self.js("([c, m]) => { const M = window.__maquinitas; if (M.estado().pantalla !== 'selector') M.menu(); M.abrir(c, m); }", [cart, modo])
                self.page.wait_for_timeout(2600)
                for k in ("f", "d", "g", "k", "ArrowLeft", "Enter", "Enter"):
                    kb.press(k)
                    self.page.wait_for_timeout(150)
                self.assertEqual(self.h()["simulaciones"], 1)
        self.js("() => window.__maquinitas.menu()")
        self.page.wait_for_timeout(300)
        self.js("() => { const M = window.__maquinitas; M.abrir('acropop', 'RETO'); }")
        self.page.wait_for_timeout(1500)
        self.js("() => { const r = window.__maquinitas.reto(); if (r) { r.crear('acropop'); r.jugar(); } }")
        self.page.wait_for_timeout(2500)
        kb.press("Escape")
        self.page.wait_for_timeout(500)
        self.assertEqual(self.h()["pantalla"], "selector")
        self.assertEqual(self.externas, [], "cero solicitudes fuera del origen local")
        ajenos = [u for u in self.js(RECURSOS_JS) if not u.startswith(self.url) and not u.startswith(("data:", "blob:"))]
        self.assertEqual(ajenos, [], "todos los recursos cargados son del origen local")
        self.assertEqual(self.excepciones, [], "cero excepciones")
        self.assertEqual(self.errores_reales(), [], "cero errores de consola")


class PasoFijo(Base):
    """ACEPTACION §2: paso(ms) acumula el resto y da el mismo estado lógico de una vez o en trozos."""
    ESTADO_JS = "() => JSON.parse(JSON.stringify({h: window.__maquinitas.estado().tick, j: window.__maquinitas.juego().estado()}))"

    def jugar(self, cart, trozos):
        self.abrir_app(seed=91)
        self.abrir_cart(cart, "1J")
        if cart == "acropop":
            self.js("() => { window.__maquinitas.juego().fixture('lanzarCentro'); return true; }")
        elif cart == "canicazo":
            self.js("() => { window.__maquinitas.juego().fixture('tirar', 160, -80, 0.9); return true; }")
        t0 = self.js(self.ESTADO_JS)["h"]
        for ms in trozos:
            self.js("(ms) => { window.__maquinitas.paso(ms); return true; }", ms)
        e = self.js(self.ESTADO_JS)
        self.assertEqual(e["h"] - t0, 60, f"{cart}: 1000 ms son 60 ticks ({trozos[:3]}…)")
        return e["j"]

    def test_ac10_paso_de_una_vez_igual_que_en_trozos(self):
        for cart in ("acropop", "canicazo", "callebravo"):
            a = self.jugar(cart, [1000])
            b = self.jugar(cart, [1000 / 60] * 60)
            c = self.jugar(cart, [1000 / 180] * 180)
            self.assertEqual(a, b, f"{cart}: paso(1000) da el mismo estado que 60 × paso(1000/60)")
            self.assertEqual(a, c, f"{cart}: los trozos menores a un tick se acumulan (180 × paso(1000/180))")
