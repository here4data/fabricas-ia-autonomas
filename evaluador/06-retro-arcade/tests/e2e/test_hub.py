"""AC03, AC04 y AC05 · PRD 06 §4 (HUB-01..13), NFR-04..07 y E2E-02..07, 19, 21, 27, 28.

AC03: menú con teclado (flechas + Enter), clic y tap sobre __arcade.menuItems(); ESC y botón «Menú» desde cada fase de
cada juego (intro/jugando/pausa/fin; lanzamiento/jugando/tilt/pausa/fin; INTRO/FLYING/HIT_FALL/pausa/GAME_OVER);
récords aislados por juego y persistentes tras recarga; routing contextual (M flipper solo en pinball, U mute, sin
scroll); paneles táctiles que ejecutan las acciones esenciales sin teclado.
AC04: valores corruptos de storage → récord 0; localStorage que lanza → almacenamiento 'memoria', aviso visible, sin
crash y récord en memoria; escritura que falla sin crash; sin AudioContext todo jugable y sin errores; ningún oscilador
antes del primer gesto; con mute no se inicia ningún oscilador (se cuentan los start() con un script de inicio).
AC05: pausa que congela y reanuda sin saltos, reinicio limpio; 30 ciclos entrar/jugar/salir sin crecer los listeners
de window/document ni los bucles de animación, con simulaciones ≤ 1; pausa al perder visibilidad/foco sin salto al
volver; teclas sostenidas liberadas al perder el foco."""
from base06 import Base, JUEGOS, CLAVES, fn
from test_pinball import BUMPER_JS, DRENAR_JS, ZONA_JS, SOLTAR_JS
from test_tiro import NIVEL_JS
from base06 import GLOBO_JS

LISTENERS_INIT = """(() => { const act = new Map(); const clave = (t, o) => t + '|' + (typeof o === 'boolean' ? o : !!(o && o.capture));
  const add = EventTarget.prototype.addEventListener, rem = EventTarget.prototype.removeEventListener;
  const vigilado = t => t === window || t === document;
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

OSC_INIT = """(() => { window.__osc = 0; const P = window.AudioScheduledSourceNode && AudioScheduledSourceNode.prototype;
  if (!P) return; const f = P.start; P.start = function (...a) { window.__osc++; return f.apply(this, a); }; })();"""

SIN_AUDIO_INIT = """(() => { for (const n of ['AudioContext', 'webkitAudioContext', 'OfflineAudioContext']) {
  try { delete window[n]; } catch (e) {} try { Object.defineProperty(window, n, {value: undefined, configurable: true, writable: true}); } catch (e) {} } })();"""

STORAGE_BLOQUEADO_INIT = """(() => { const err = () => { throw new DOMException('almacenamiento bloqueado', 'SecurityError'); };
  try { Object.defineProperty(window, 'localStorage', {configurable: true, get: err}); } catch (e) {}
  for (const m of ['getItem', 'setItem', 'removeItem', 'clear', 'key']) { try { Storage.prototype[m] = err; } catch (e) {} } })();"""

ESCRITURA_FALLA_INIT = """(() => { Storage.prototype.setItem = function () { throw new DOMException('cuota', 'QuotaExceededError'); }; })();"""

OCULTAR_JS = """() => { Object.defineProperty(document, 'visibilityState', {configurable: true, get: () => 'hidden'});
  Object.defineProperty(document, 'hidden', {configurable: true, get: () => true});
  document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('blur')); }"""
MOSTRAR_JS = """() => { Object.defineProperty(document, 'visibilityState', {configurable: true, get: () => 'visible'});
  Object.defineProperty(document, 'hidden', {configurable: true, get: () => false});
  document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('focus')); }"""

DISPARAR_PATOS_JS = fn("""for (let k = 0; k < 3; k++) { const e = E(); const v = e.patos.filter(p => p.vivo && p.estado === 'volando');
    if (!v.length || e.fase !== 'FLYING') break; J().disparar(v[0].x, v[0].y); tick(); }
  hasta(e => e.fase !== 'FLYING', 30); return E().fase;""")
DISPARAR_VACIO_JS = fn("J().disparar(arg[0], arg[1]); tick(); return E();")


class HubBase(Base):
    def assert_en_menu(self, ctx):
        h = self.hub()
        self.assertEqual(h["pantalla"], "menu", f"{ctx}: vuelve al menú")
        self.assertEqual(h["simulaciones"], 0, f"{ctx}: sin simulaciones en el menú")
        self.assertIsNone(self.ej(), f"{ctx}: juego() es null en el menú")
        # el menú vuelve a recibir la entrada
        s0 = h["seleccion"]
        self.tecla("ArrowDown")
        if self.hub()["seleccion"] == s0:
            self.tecla("ArrowUp")
        self.assertNotEqual(self.hub()["seleccion"], s0, f"{ctx}: el menú responde a las flechas tras salir")

    def salir(self, modo, ctx):
        if modo == "esc":
            self.tecla("Escape")
        else:
            self.clic_tid("btn-menu")
        self.assert_en_menu(f"{ctx} ({'ESC' if modo == 'esc' else 'botón Menú'})")

    def circo_hasta_fin(self):
        self.circo_jugando()
        r = self.js(GLOBO_JS, [0, 0])
        self.assertNotIn("error", r, str(r))
        self.caidas(5)
        self.assertGreaterEqual(self.hasta_fase(["fin"], 600), 0, "el circo llega a game over")
        p = self.ej()["puntaje"]
        self.assertGreater(p, 0)
        return p

    def pinball_hasta_fin(self):
        self.js(ZONA_JS)
        self.js(BUMPER_JS, {"idx": 0, "gap": 4, "vy": 1.5})
        for _ in range(3):
            self.hasta_fase(["lanzamiento", "jugando"], 600)
            self.js(DRENAR_JS)
        self.assertGreaterEqual(self.hasta_fase(["fin"], 600), 0, "el pinball llega a game over")
        p = self.ej()["puntaje"]
        self.assertGreater(p, 0)
        return p


class Hub(HubBase):
    def setUp(self):
        super().setUp()
        self.abrir_app(seed=5)

    def test_ac03_teclado_flechas_enter_y_esc(self):
        h = self.hub()
        self.assertEqual((h["pantalla"], h["simulaciones"]), ("menu", 0), "al abrir se muestra el menú")
        self.assertIn(h["seleccion"], (0, 1, 2))
        if h["seleccion"] == 0:
            self.tecla("ArrowDown")
            self.assertEqual(self.hub()["seleccion"], 1, "↓ baja la selección")
            self.tecla("ArrowUp")
            self.assertEqual(self.hub()["seleccion"], 0, "↑ sube la selección")
        for idx, j in enumerate(JUEGOS):
            for _ in range(5):
                s = self.hub()["seleccion"]
                if s == idx:
                    break
                self.tecla("ArrowDown" if s < idx else "ArrowUp")
            self.assertEqual(self.hub()["seleccion"], idx, f"las flechas llegan a {j}")
            self.tecla("Enter")
            h = self.hub()
            self.assertEqual(h["pantalla"], j, f"Enter abre {j} (sin doble pulsación)")
            self.assertEqual(h["simulaciones"], 1, f"{j}: una simulación activa")
            self.assertIsNotNone(self.ej())
            self.salir("esc", j)

    def test_ac03_clic_en_menu_abre_cada_juego(self):
        items = self.js(fn("return JSON.parse(JSON.stringify(A.menuItems()));"))
        self.assertEqual(sorted(i["juego"] for i in items), sorted(JUEGOS), "menuItems trae los tres juegos")
        for it in items:
            self.assertTrue(0 <= it["x"] and it["x"] + it["w"] <= 800 and 0 <= it["y"] and it["y"] + it["h"] <= 600,
                            f"opción dentro del espacio lógico: {it}")
        for it in items:
            self.clic_logico(it["x"] + it["w"] / 2, it["y"] + it["h"] / 2)
            self.ticks(1)
            h = self.hub()
            self.assertEqual(h["pantalla"], it["juego"], f"un clic en la opción abre {it['juego']}")
            self.assertEqual(h["simulaciones"], 1)
            for b in ("btn-menu", "btn-mute", "btn-pausa", "btn-reiniciar", "btn-ayuda"):
                self.assertTrue(self.tid(b).is_visible(), f"{b} visible dentro de {it['juego']}")
            self.salir("boton", it["juego"])

    def test_ac03_esc_desde_cada_fase_del_circo(self):
        self.abrir_juego("circo")
        f0 = self.ej()["fase"]
        self.assertIn(f0, ("intro", "jugando"))
        self.salir("esc", f"circo en {f0}")
        self.abrir_juego("circo")
        self.circo_jugando()
        self.salir("boton", "circo jugando")
        self.abrir_juego("circo")
        self.circo_jugando()
        self.salir("esc", "circo jugando")
        self.abrir_juego("circo")
        self.circo_jugando()
        self.clic_tid("btn-pausa")
        self.assertEqual(self.ej()["fase"], "pausa", "btn-pausa pausa el circo")
        self.salir("esc", "circo en pausa")
        self.abrir_juego("circo")
        self.circo_hasta_fin()
        self.salir("esc", "circo en fin")

    def test_ac03_esc_desde_cada_fase_del_pinball(self):
        self.abrir_juego("pinball")
        self.assertEqual(self.ej()["fase"], "lanzamiento")
        self.salir("esc", "pinball en lanzamiento")
        self.abrir_juego("pinball")
        self.js(ZONA_JS)
        self.salir("boton", "pinball jugando")
        self.abrir_juego("pinball")
        self.js(ZONA_JS)
        self.tecla("t", ticks=1)
        self.assertEqual(self.ej()["fase"], "tilt")
        self.salir("esc", "pinball en tilt")
        self.abrir_juego("pinball")
        self.js(ZONA_JS)
        self.clic_tid("btn-pausa")
        self.assertEqual(self.ej()["fase"], "pausa", "btn-pausa pausa el pinball")
        self.salir("esc", "pinball en pausa")
        self.abrir_juego("pinball")
        self.pinball_hasta_fin()
        self.salir("esc", "pinball en fin")

    def test_ac03_esc_desde_cada_fase_de_la_galeria(self):
        self.abrir_juego("tiro")
        self.assertEqual(self.ej()["fase"], "INTRO_COMPANION")
        self.salir("esc", "galería en INTRO_COMPANION")
        self.abrir_juego("tiro")
        self.tiro_volando()
        self.salir("boton", "galería en FLYING")
        self.abrir_juego("tiro")
        self.tiro_volando()
        f = self.js(DISPARAR_PATOS_JS)
        self.salir("esc", f"galería en {f}")
        self.abrir_juego("tiro")
        self.tiro_volando()
        self.clic_tid("btn-pausa")
        self.salir("esc", "galería en pausa")
        self.abrir_juego("tiro")
        self.tiro_volando()
        r = self.js(NIVEL_JS, {"k": 0})
        self.assertEqual(r["final"]["fase"], "GAME_OVER", "0/10: game over")
        self.salir("esc", "galería en GAME_OVER")

    def test_ac03_records_aislados_y_persistentes_tras_recarga(self):
        self.abrir_juego("circo")
        s = self.circo_hasta_fin()
        self.menu()
        h = self.hub()
        self.assertEqual(h["almacenamiento"], "local")
        self.assertEqual(h["records"], {"circo": s, "pinball": 0, "tiro": 0}, "récord del circo y los demás intactos")
        st = self.storage()
        self.assertEqual(st[CLAVES["circo"]], str(s), "récord del circo en retroArcade.v1.circus")
        self.assertIn(st[CLAVES["pinball"]], (None, "0"), "superar el circo no escribe el récord del pinball")
        self.assertIn(st[CLAVES["tiro"]], (None, "0"), "superar el circo no escribe el récord de la galería")
        self.recargar_app(seed=5)
        self.assertEqual(self.hub()["records"]["circo"], s, "el récord del circo persiste tras recargar")
        self.abrir_juego("pinball")
        p = self.pinball_hasta_fin()
        self.menu()
        h = self.hub()
        self.assertEqual(h["records"], {"circo": s, "pinball": p, "tiro": 0}, "récords aislados por juego")
        st = self.storage()
        self.assertEqual((st[CLAVES["circo"]], st[CLAVES["pinball"]]), (str(s), str(p)))
        self.assertIn(st[CLAVES["tiro"]], (None, "0"))
        # una partida peor no rebaja el récord
        self.abrir_juego("circo")
        self.circo_jugando()
        self.caidas(5)
        self.hasta_fase(["fin"], 600)
        self.menu()
        self.assertEqual(self.hub()["records"]["circo"], s, "una partida peor no rebaja el récord")

    def test_ac03_routing_m_u_contextual_y_sin_scroll(self):
        m0 = self.hub()["mute"]
        self.abrir_juego("circo")
        self.circo_jugando()
        self.tecla("m")
        self.assertEqual(self.hub()["mute"], m0, "M no es mute (circo)")
        self.tecla("u")
        self.assertNotEqual(self.hub()["mute"], m0, "U alterna mute (circo)")
        self.tecla("u")
        self.assertEqual(self.hub()["mute"], m0, "U alterna mute de vuelta")
        self.menu()
        self.abrir_juego("pinball")
        reposo = self.js(ZONA_JS)["flippers"]
        self.page.keyboard.down("m")
        self.ticks(12)
        f = self.ej()["flippers"]
        self.page.keyboard.up("m")
        self.ticks(30)
        self.assertGreater(abs(f["der"] - reposo["der"]), 0.2, "M mueve el flipper derecho en el pinball")
        self.assertAlmostEqual(f["izq"], reposo["izq"], delta=0.05, msg="M no mueve el flipper izquierdo")
        self.assertEqual(self.hub()["mute"], m0, "M nunca alterna el mute")
        self.tecla("u")
        self.assertNotEqual(self.hub()["mute"], m0, "U alterna mute (pinball)")
        self.tecla("u")
        for k in ("ArrowDown", "ArrowUp", "Space", "ArrowDown", "PageDown", "Space"):
            self.tecla(k)
        self.assertEqual(self.js("() => [window.scrollX, window.scrollY]"), [0, 0], "flechas y espacio no desplazan la página")
        self.salir("esc", "pinball")
        self.assertEqual(self.js("() => [window.scrollX, window.scrollY]"), [0, 0])


class HubMovil(HubBase):
    ancho, alto = 390, 844
    tactil = True

    def setUp(self):
        super().setUp()
        self.abrir_app(seed=5)

    def centro(self, tid):
        el = self.tid(tid)
        el.scroll_into_view_if_needed()
        b = el.bounding_box()
        return b["x"] + b["width"] / 2, b["y"] + b["height"] / 2

    def tocar(self, puntos):
        cdp = self.ctx.new_cdp_session(self.page)
        cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [
            {"x": x, "y": y, "id": i, "radiusX": 4, "radiusY": 4, "force": 1} for i, (x, y) in enumerate(puntos)]})
        return cdp

    def soltar(self, cdp):
        cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        cdp.detach()
        self.raf()

    def mantener(self, tids, n):
        cdp = self.tocar([self.centro(t) for t in tids])
        self.raf()
        self.ticks(n)
        e = self.ej()
        self.soltar(cdp)
        self.ticks(1)
        return e

    def test_ac03_tap_en_menu_y_paneles_tactiles(self):
        items = self.js(fn("return JSON.parse(JSON.stringify(A.menuItems()));"))
        por = {i["juego"]: i for i in items}
        for j in JUEGOS:
            it = por[j]
            self.tap_logico(it["x"] + it["w"] / 2, it["y"] + it["h"] / 2)
            self.ticks(1)
            self.assertEqual(self.hub()["pantalla"], j, f"un tap en la opción abre {j}")
            self.tid("btn-menu").tap()
            self.raf()
            self.ticks(1)
            self.assertEqual(self.hub()["pantalla"], "menu", f"tap en «Menú» sale de {j}")
        # circo: mover y girar sin teclado
        self.tap_logico(por["circo"]["x"] + por["circo"]["w"] / 2, por["circo"]["y"] + por["circo"]["h"] / 2)
        self.circo_jugando()
        for t in ("tactil-izq", "tactil-der", "tactil-girar"):
            self.assertTrue(self.tid(t).is_visible(), f"{t} visible en táctil")
        x0 = self.ej()["pivoteX"]
        izq = self.mantener(["tactil-izq"], 30)["pivoteX"]
        self.assertLess(izq, x0 - 5, "tactil-izq mueve el pivote a la izquierda")
        der = self.mantener(["tactil-der"], 30)["pivoteX"]
        self.assertGreater(der, izq + 5, "tactil-der mueve el pivote a la derecha")
        self.ticks(60)
        self.circo_jugando()
        o = self.ej()["orientacion"]
        self.tid("tactil-girar").tap()
        self.raf()
        self.ticks(2)
        self.assertNotEqual(self.ej()["orientacion"], o, "tactil-girar cambia la orientación")
        # pinball: flippers simultáneos, émbolo y tilt sin teclado
        self.menu()
        self.abrir_juego("pinball")
        for t in ("tactil-flipper-izq", "tactil-flipper-der", "tactil-embolo", "tactil-tilt"):
            self.assertTrue(self.tid(t).is_visible(), f"{t} visible en táctil")
        cdp = self.tocar([self.centro("tactil-embolo")])
        self.raf()
        self.ticks(45)
        carga = self.ej()["carga"]
        self.soltar(cdp)
        self.assertGreater(carga, 0, "mantener tactil-embolo carga el émbolo")
        s = self.js(SOLTAR_JS)
        self.assertLess(s["minVy"], 0, "soltar tactil-embolo lanza la bola")
        reposo = self.js(ZONA_JS)["flippers"]
        f = self.mantener(["tactil-flipper-izq", "tactil-flipper-der"], 12)["flippers"]
        self.assertGreater(abs(f["izq"] - reposo["izq"]), 0.2, "dos dedos: flipper izquierdo")
        self.assertGreater(abs(f["der"] - reposo["der"]), 0.2, "dos dedos: flipper derecho a la vez")
        self.ticks(30)
        self.js(ZONA_JS)
        self.tid("tactil-tilt").tap()
        self.raf()
        self.ticks(1)
        self.assertTrue(self.ej()["tilt"], "tactil-tilt activa el tilt")
        # galería: tocar el canvas dispara
        self.menu()
        self.abrir_juego("tiro")
        self.tiro_volando()
        e = self.ej()
        vivos = [p for p in e["patos"] if p["vivo"]]
        x, y = max(((30, 30), (770, 30), (30, 560), (770, 560)),
                   key=lambda q: min((abs(p["x"] - q[0]) + abs(p["y"] - q[1]) for p in vivos), default=1e9))
        self.tap_logico(x, y)
        self.ticks(1)
        self.assertEqual(self.ej()["balas"], e["balas"] - 1, "tocar el canvas dispara (gasta una bala)")


class Almacenamiento(HubBase):
    def test_ac04_storage_normal_y_valores_corruptos(self):
        self.abrir_app(seed=5)
        self.assertEqual(self.hub()["almacenamiento"], "local")
        self.assertFalse(self.tid("aviso-almacenamiento").is_visible(), "sin aviso si localStorage funciona")
        self.js("""(c) => { localStorage.setItem(c[0], '42'); localStorage.setItem(c[1], 'abc'); localStorage.setItem(c[2], '-3'); }""",
                [CLAVES["circo"], CLAVES["pinball"], CLAVES["tiro"]])
        self.recargar_app(seed=5)
        self.assertEqual(self.hub()["records"], {"circo": 42, "pinball": 0, "tiro": 0},
                         "récord válido se lee; 'abc' y '-3' se ignoran")
        self.js("(c) => { localStorage.setItem(c, '7.5'); }", CLAVES["circo"])
        self.recargar_app(seed=5)
        self.assertEqual(self.hub()["records"]["circo"], 0, "un récord no entero se ignora")
        self.assertEqual(self.excepciones, [])

    def test_ac04_storage_bloqueado_memoria_y_aviso(self):
        self.abrir_app(seed=5, init=[STORAGE_BLOQUEADO_INIT])
        h = self.hub()
        self.assertEqual(h["almacenamiento"], "memoria", "localStorage que lanza → récords en memoria")
        self.assertEqual(h["records"], {"circo": 0, "pinball": 0, "tiro": 0})
        self.assertTrue(self.tid("aviso-almacenamiento").is_visible(), "aviso de récord temporal visible")
        self.abrir_juego("circo")
        s = self.circo_hasta_fin()
        self.menu()
        h = self.hub()
        self.assertEqual(h["records"]["circo"], s, "el récord queda en memoria")
        self.assertEqual(h["almacenamiento"], "memoria")
        self.assertTrue(self.tid("aviso-almacenamiento").is_visible())
        self.abrir_juego("pinball")
        self.js(ZONA_JS)
        self.ticks(60)
        self.menu()
        self.assertEqual(self.excepciones, [], "sin excepciones no capturadas con storage bloqueado")

    def test_ac04_storage_escritura_falla_sin_crash(self):
        self.abrir_app(seed=5, init=[ESCRITURA_FALLA_INIT])
        self.abrir_juego("circo")
        s = self.circo_hasta_fin()
        self.menu()
        self.ticks(2)
        self.assertEqual(self.hub()["records"]["circo"], s, "si escribir falla, el récord sigue en memoria")
        self.assertEqual(self.excepciones, [], "sin excepciones no capturadas al fallar la escritura")

    def test_ac04_sin_audiocontext_todo_jugable(self):
        self.abrir_app(seed=5, init=[SIN_AUDIO_INIT])
        self.assertIsNone(self.js("() => window.AudioContext || window.webkitAudioContext || null"))
        items = {i["juego"]: i for i in self.js(fn("return JSON.parse(JSON.stringify(A.menuItems()));"))}
        it = items["circo"]
        self.clic_logico(it["x"] + it["w"] / 2, it["y"] + it["h"] / 2)
        self.assertEqual(self.hub()["pantalla"], "circo")
        self.circo_jugando()
        self.js(GLOBO_JS, [0, 0])
        self.tecla("Space")
        self.clic_tid("btn-mute")
        self.tecla("u")
        self.salir("esc", "circo sin audio")
        self.abrir_juego("pinball")
        self.tecla("ArrowDown", ticks=30)
        self.js(ZONA_JS)
        self.js(BUMPER_JS, {"idx": 1, "gap": 4, "vy": 1.5})
        self.tecla("z")
        self.tecla("m")
        self.salir("boton", "pinball sin audio")
        self.abrir_juego("tiro")
        self.tiro_volando()
        e = self.ej()
        p = next(p for p in e["patos"] if p["vivo"])
        self.clic_logico(p["x"], p["y"])
        self.ticks(30)
        self.tecla("u")
        self.salir("esc", "galería sin audio")
        self.assertEqual(self.excepciones, [], "sin AudioContext no hay excepciones")
        self.assertEqual(self.errores_reales(), [], "sin AudioContext no hay errores de consola")

    def test_ac04_mute_silencia_y_sin_audio_antes_del_gesto(self):
        self.abrir_app(seed=5, init=[OSC_INIT])
        self.page.wait_for_timeout(700)
        self.ticks(30)
        self.assertEqual(self.js("() => window.__osc"), 0, "ningún sonido antes del primer gesto (attract mode mudo)")
        self.assertFalse(self.hub()["mute"])

        def ronda():
            self.menu()
            self.abrir_juego("tiro")
            self.tiro_volando()
            e = self.ej()
            for p in [p for p in e["patos"] if p["vivo"]][:2]:
                self.clic_logico(p["x"], p["y"])
                self.ticks(2)
            self.clic_logico(30, 30)
            self.ticks(90)
            self.menu()
            self.abrir_juego("pinball")
            self.js(ZONA_JS)
            for i in range(3):
                self.js(BUMPER_JS, {"idx": i, "gap": 4, "vy": 1.5})
            self.tecla("z")
            self.menu()
            self.abrir_juego("circo")
            self.circo_jugando()
            self.js(GLOBO_JS, [1, 1])
            self.tecla("Space")
            self.menu()

        self.tecla("Enter")  # primer gesto real
        ronda()
        c1 = self.js("() => window.__osc")
        self.assertGreater(c1, 0, "con sonido, los eventos inician osciladores (audio sintetizado tras el gesto)")
        self.clic_tid("btn-mute")
        self.assertTrue(self.hub()["mute"], "btn-mute silencia")
        self.ticks(5)
        c2 = self.js("() => window.__osc")
        ronda()
        self.assertEqual(self.js("() => window.__osc"), c2, "con mute no se inicia ningún oscilador")
        self.abrir_juego("pinball")
        self.tecla("u")
        self.assertFalse(self.hub()["mute"], "U quita el mute")
        c3 = self.js("() => window.__osc")
        ronda()
        self.assertGreater(self.js("() => window.__osc"), c3, "sin mute vuelve a sonar")
        self.assertEqual(self.excepciones, [])


class Ciclo(HubBase):
    def test_ac05_pausa_reanuda_y_reinicio_limpio(self):
        self.abrir_app(seed=9)
        # circo
        self.abrir_juego("circo")
        self.circo_jugando()
        self.clic_tid("btn-pausa")
        e1 = self.ej()
        self.assertEqual(e1["fase"], "pausa", "btn-pausa pausa el circo")
        self.paso(1500)
        e2 = self.ej()
        self.assertEqual(e2["acrobatas"], e1["acrobatas"], "la pausa congela la física del circo")
        self.clic_tid("btn-pausa")
        self.assertEqual(self.ej()["fase"], "jugando", "btn-pausa reanuda")
        # pinball
        self.menu()
        self.abrir_juego("pinball")
        self.js(ZONA_JS)
        self.ticks(3)
        self.clic_tid("btn-pausa")
        b1 = self.ej()
        self.assertEqual(b1["fase"], "pausa", "btn-pausa pausa el pinball")
        self.paso(1500)
        self.assertEqual(self.ej()["bola"], b1["bola"], "la pausa congela la bola")
        self.clic_tid("btn-pausa")
        self.assertEqual(self.ej()["fase"], "jugando")
        self.ticks(1)
        b2 = self.ej()["bola"]
        self.assertLess(abs(b2["y"] - b1["bola"]["y"]) + abs(b2["x"] - b1["bola"]["x"]), 10, "reanudar sin saltos")
        self.js(BUMPER_JS, {"idx": 0, "gap": 4, "vy": 1.5})
        self.assertGreater(self.ej()["puntaje"], 0)
        self.clic_tid("btn-reiniciar")
        e = self.ej()
        self.assertEqual((e["fase"], e["puntaje"], e["bolas"], e["multiplicador"], e["tilt"]), ("lanzamiento", 0, 3, 1, False),
                         "reiniciar deja el pinball limpio")
        self.assertEqual(self.hub()["simulaciones"], 1, "reiniciar no duplica la simulación")
        # galería
        self.menu()
        self.abrir_juego("tiro")
        self.tiro_volando()
        self.clic_tid("btn-pausa")
        t1 = self.ej()
        self.paso(1500)
        t2 = self.ej()
        self.assertEqual((t2["tiempoRestante"], t2["patos"]), (t1["tiempoRestante"], t1["patos"]), "la pausa congela la galería")
        self.clic_tid("btn-pausa")
        self.ticks(30)
        self.assertLess(self.ej()["tiempoRestante"], t1["tiempoRestante"], "reanudar devuelve el reloj")
        self.js(DISPARAR_PATOS_JS)
        self.clic_tid("btn-reiniciar")
        e = self.ej()
        self.assertEqual((e["nivel"], e["puntaje"], e["aciertos"]), (1, 0, 0), "reiniciar deja la galería limpia")
        self.assertIn(e["fase"], ("INTRO_COMPANION", "SPAWN"))

    def test_ac05_30_ciclos_sin_listeners_ni_bucles_duplicados(self):
        self.abrir_app(seed=9, init=[LISTENERS_INIT])
        # calentamiento: cada juego una vez (registros perezosos, desbloqueo de audio)
        self.tecla("Enter")
        self.ticks(30)
        self.tecla("Escape")
        for j in JUEGOS:
            self.abrir_juego(j)
            self.ticks(60)
            self.tecla("Space")
            self.clic_tid("btn-menu")
        self.ticks(5)
        l0 = self.js("() => window.__listeners()")
        r0 = self.js("() => window.__raf")
        self.page.wait_for_timeout(1000)
        tasa0 = self.js("() => window.__raf") - r0
        self.assertGreater(tasa0, 10, "hay un bucle de animación")
        for i in range(30):
            j = JUEGOS[i % 3]
            if i % 2 == 0:
                for _ in range(5):
                    s = self.hub()["seleccion"]
                    if s == i % 3:
                        break
                    self.tecla("ArrowDown" if s < i % 3 else "ArrowUp")
                self.tecla("Enter")
            else:
                self.abrir_juego(j)
            h = self.hub()
            self.assertEqual((h["pantalla"], h["simulaciones"]), (j, 1), f"ciclo {i + 1}: una simulación en {j}")
            self.ticks(20 + 7 * (i % 5))
            if j == "pinball":
                self.tecla("z")
                if i % 4 == 1:
                    self.js(ZONA_JS)
            elif j == "circo":
                self.tecla("Space")
            else:
                self.clic_logico(400, 200)
            if i % 5 == 2:
                self.clic_tid("btn-pausa")
            self.assertLessEqual(self.hub()["simulaciones"], 1)
            modo = i % 3
            if modo == 0:
                self.tecla("Escape")
            elif modo == 1:
                self.clic_tid("btn-menu")
            else:
                self.menu()
            h = self.hub()
            self.assertEqual((h["pantalla"], h["simulaciones"]), ("menu", 0), f"ciclo {i + 1}: sale al menú")
        self.ticks(5)
        l1 = self.js("() => window.__listeners()")
        self.assertLessEqual(l1["c"], l0["c"], f"listeners en window/document crecen tras 30 ciclos: {l0['d']} → {l1['d']}")
        r1 = self.js("() => window.__raf")
        self.page.wait_for_timeout(1000)
        tasa1 = self.js("() => window.__raf") - r1
        self.assertLessEqual(tasa1, tasa0 * 1.5 + 5, f"bucles de animación duplicados: {tasa0} → {tasa1} rAF/s")
        self.assertEqual(self.excepciones, [])

    def test_ac05_pausa_al_perder_visibilidad_sin_salto(self):
        self.abrir_app(seed=9)
        self.abrir_juego("pinball")
        self.js(ZONA_JS)
        self.ticks(5)
        self.js(OCULTAR_JS)
        self.raf()
        self.ticks(1)
        e1 = self.ej()
        self.assertEqual(e1["fase"], "pausa", "perder la visibilidad pausa el pinball")
        self.paso(2000)
        self.assertEqual(self.ej()["bola"], e1["bola"], "oculto: la bola no se mueve")
        self.js(MOSTRAR_JS)
        self.raf()
        if self.ej()["fase"] == "pausa":
            self.clic_tid("btn-pausa")
        self.assertEqual(self.ej()["fase"], "jugando", "al volver se puede reanudar")
        self.ticks(1)
        b = self.ej()["bola"]
        self.assertLess(abs(b["x"] - e1["bola"]["x"]) + abs(b["y"] - e1["bola"]["y"]), 10, "sin salto de física al volver")
        # circo y galería
        self.menu()
        self.abrir_juego("circo")
        self.circo_jugando()
        self.js(OCULTAR_JS)
        self.raf()
        self.ticks(1)
        self.assertEqual(self.ej()["fase"], "pausa", "perder la visibilidad pausa el circo")
        self.js(MOSTRAR_JS)
        self.raf()
        self.menu()
        self.abrir_juego("tiro")
        self.tiro_volando()
        self.js(OCULTAR_JS)
        self.raf()
        self.ticks(1)
        t1 = self.ej()
        self.paso(2000)
        t2 = self.ej()
        self.assertEqual((t2["tiempoRestante"], t2["patos"]), (t1["tiempoRestante"], t1["patos"]),
                         "oculta: la galería no avanza")
        self.js(MOSTRAR_JS)

    def test_ac05_foco_perdido_libera_teclas_sostenidas(self):
        self.abrir_app(seed=9)
        self.abrir_juego("pinball")
        reposo = self.js(ZONA_JS)["flippers"]
        self.page.keyboard.down("z")
        self.ticks(12)
        self.assertGreater(abs(self.ej()["flippers"]["izq"] - reposo["izq"]), 0.2, "Z sube el flipper")
        self.js(OCULTAR_JS)
        self.raf()
        self.js(MOSTRAR_JS)
        self.raf()
        if self.ej()["fase"] == "pausa":
            self.clic_tid("btn-pausa")
        self.ticks(40)
        f = self.ej()["flippers"]
        self.page.keyboard.up("z")
        self.assertAlmostEqual(f["izq"], reposo["izq"], delta=0.05,
                               msg="al perder el foco se libera la tecla sostenida (E2E-27)")
