"""AC03 · PRD 07 §4.1, §4.2, §4.6; AC-01, AC-02, AC-03: carcasa con nombre visible, escala entera, CRT, arranque y
selectores.

Cubre: <title> y texto visible LAS MAQUINITAS DEL BARRIO en `consola`, cruceta, A, B, START y SONIDO visibles, ningún
texto visible "MICROFERIA" (AC-01); canvas `pantalla` 320×240 a escala entera (el mayor k que cabe en su contenedor),
pixelado, dentro de la vista y sin controles fuera ni solapados en 1440×900, 1280×720, 800×600, 390×844 y 375×667
(táctiles los dos últimos); capa `crt` hermana del canvas que lo cubre y que `opt-crt` apaga (AC-02); arranque de 1,5 s
que cualquier botón salta, selector de 3 cartuchos con ◀▶, A con animación de inserción de 0,4 a 0,8 s, selector de
modo ▲▼, cuenta PREPARADOS de 1,4 s, B y ESC que vuelven, ESC y `btn-menu` desde cualquier estado, resultados con A que
repite y B que vuelve (AC-03). Todo con ?manual=1 y paso()."""
from base07 import Base, CARTUCHOS, CANVAS_CAJA_JS, fn

BOTONES = ("btn-arriba", "btn-abajo", "btn-izquierda", "btn-derecha", "btn-a", "btn-b", "btn-start", "btn-sonido")
JUGANDO = ("jugando", "esperando", "apuntando")
ORDEN_MODOS = ["1J", "2J", "RETO"]

CRT_JS = """() => { const c = document.querySelector('[data-testid="pantalla"]'), k = document.querySelector('[data-testid="crt"]');
  if (!k) return null; const a = c.getBoundingClientRect(), b = k.getBoundingClientRect(), s = getComputedStyle(k);
  const ix = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
  const iy = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  return {hermana: k.parentElement === c.parentElement, esCanvas: k === c, dentroDelCanvas: c.contains(k),
    cubre: (ix * iy) / Math.max(1, a.width * a.height), display: s.display, visibility: s.visibility, opacity: +s.opacity}; }"""
CONTENEDOR_JS = """() => { const p = document.querySelector('[data-testid="marco-pantalla"]');
  const s = getComputedStyle(p); const w = p.clientWidth - (parseFloat(s.paddingLeft) || 0) - (parseFloat(s.paddingRight) || 0);
  const h = p.clientHeight - (parseFloat(s.paddingTop) || 0) - (parseFloat(s.paddingBottom) || 0);
  return {w, h}; }"""
CAJAS_JS = """(ids) => ids.map(id => { const e = document.querySelector(`[data-testid="${id}"]`); if (!e) return {id, falta: true};
  const r = e.getBoundingClientRect(); return {id, left: r.left, top: r.top, right: r.right, bottom: r.bottom}; })"""
TEXTO_VISIBLE_JS = "() => document.body.innerText + ' ' + document.title"
# tras la pulsación de A en el selector de modo: ticks hasta 'preparados' y cuántos ticks se observa 'preparados'
PREPARADOS_JS = fn("""const t0 = hasta(() => H().pantalla === 'juego' && E() !== null && E().fase === 'preparados', 10);
  let n = 0; if (t0 >= 0) { while (n < 300 && E() && E().fase === 'preparados') { tick(); n++; } }
  return {t0, n, fase: E() && E().fase};""")
# lleva el cartucho activo a 'fin' con fixtures del contrato (herir, escape, tirar) y espera 'resultados'
FIN_JS = fn("""const c = H().cartucho; let i = 0;
  if (c === 'callebravo') { for (; i < 3000 && E() && E().fase !== 'fin'; i++) { const e = E();
      if (e.fase === 'jugando' && i % 5 === 0) for (const p of e.jugadores) if (p.corazones > 0) J().fixture('herir', p.n);
      tick(); } }
  else if (c === 'acropop') { for (; i < 6000 && E() && E().fase !== 'fin'; i++) { const e = E();
      if (e.fase === 'esperando' && i % 4 === 0) tap(e.turno || 1, 'A');
      if (e.fase === 'jugando' && i % 8 === 0) J().fixture('escape'); tick(); } }
  else { for (; i < 8000 && E() && E().fase !== 'fin'; i++) { const e = E();
      if (e.fase === 'apuntando' && i % 3 === 0) J().fixture('tirar', 20, -160, 0); tick(); } }
  const fase = E() ? E().fase : null;
  return {fase, i, t: hasta(() => H().pantalla === 'resultados', 900), h: H()};""")


class ConsolaBase(Base):
    def assert_en_selector(self, ctx):
        self.ticks(1)
        h = self.h()
        self.assertEqual(h["pantalla"], "selector", f"{ctx}: vuelve al selector")
        self.assertEqual(h["simulaciones"], 0, f"{ctx}: sin simulaciones en el selector")
        self.assertIsNone(self.ej(), f"{ctx}: juego() es null en el selector")

    def ir_a_seleccion(self, idx):
        for _ in range(6):
            s = self.h()["seleccion"]
            if s == idx:
                break
            self.tecla("d" if s < idx else "a")
        self.assertEqual(self.h()["seleccion"], idx, f"◀▶ (A/D) llegan a la selección {idx}")

    def insertar(self):
        """A en el selector: devuelve los ticks hasta la pantalla 'modo' (animación de inserción)."""
        self.page.keyboard.down("f")
        self.ticks(1)
        self.page.keyboard.up("f")
        t = self.hasta_pantalla(["modo"], 120)
        self.raf()
        return t + 1 if t >= 0 else -1

    def elegir_modo(self, objetivo, contar=False):
        """▲▼ (W/S) hasta `objetivo` y A. Con `contar`, mide cuántos ticks dura 'preparados' desde que aparece."""
        h = self.h()
        self.assertEqual(h["pantalla"], "modo")
        actual = h["modo"] if h["modo"] in ORDEN_MODOS else "1J"
        delta = ORDEN_MODOS.index(objetivo) - ORDEN_MODOS.index(actual)
        for _ in range(abs(delta)):
            self.tecla("s" if delta > 0 else "w")
        if not contar:
            self.tecla("f", ticks=1)
            return None
        self.page.keyboard.down("f")
        self.ticks(1)
        self.page.keyboard.up("f")  # se suelta enseguida: A sostenida cargaría el tiro de CANICAZO al empezar
        return self.js(PREPARADOS_JS)

    def a_fin(self):
        r = self.js(FIN_JS)
        self.assertEqual(r["fase"], "fin", f"{r['h']['cartucho']}: la partida llega a 'fin' con fixtures: {r}")
        self.assertGreaterEqual(r["t"], 0, f"tras 'fin' se muestran los resultados: {r['h']}")
        self.raf()


class Carcasa(ConsolaBase):
    def setUp(self):
        super().setUp()
        self.abrir_app(seed=3)

    def test_ac03_carcasa_nombre_titulo_y_botones(self):
        self.assertIn("Las Maquinitas del Barrio", self.page.title(), "<title> contiene el nombre")
        self.assertTrue(self.tid("consola").is_visible(), "la carcasa `consola` es visible")
        texto = " ".join(self.tid("consola").inner_text().split())
        self.assertIn("LAS MAQUINITAS DEL BARRIO", texto, "la carcasa muestra LAS MAQUINITAS DEL BARRIO")
        for b in BOTONES:
            self.assertTrue(self.tid(b).is_visible(), f"{b} visible en la carcasa")
        self.assertTrue(self.tid("pantalla").is_visible())
        caja = self.js(CANVAS_CAJA_JS)
        self.assertEqual((caja["tag"], caja["aw"], caja["ah"]), ("CANVAS", "320", "240"), "pantalla es <canvas width=320 height=240>")
        for c in CARTUCHOS:
            self.abrir_cart(c)
            self.ticks(30)
            self.raf()
            self.assertNotIn("MICROFERIA", self.js(TEXTO_VISIBLE_JS).upper(), f"ningún texto visible dice MICROFERIA ({c})")
            self.menu()
        self.assertNotIn("MICROFERIA", self.js(TEXTO_VISIBLE_JS).upper())

    def test_ac03_crt_fuera_del_canvas_y_opt_crt_la_apaga(self):
        c = self.js(CRT_JS)
        self.assertIsNotNone(c, "existe la capa data-testid=crt")
        self.assertFalse(c["esCanvas"] or c["dentroDelCanvas"], "la capa crt no es el canvas")
        self.assertTrue(c["hermana"], "la capa crt es hermana del canvas")
        self.assertGreaterEqual(c["cubre"], 0.9, f"la capa crt cubre la pantalla: {c}")
        self.conmutar_opcion("opt-crt", "crt", True)
        self.assertTrue(self.tid("crt").is_visible(), "con crt encendido la capa se ve")
        self.conmutar_opcion("opt-crt", "crt", False)
        c = self.js(CRT_JS)
        apagada = (c is None or c["display"] == "none" or c["visibility"] == "hidden" or c["opacity"] == 0
                   or not self.tid("crt").is_visible())
        self.assertTrue(apagada, f"opt-crt apaga la capa crt: {c}")
        self.assert_paleta("selector sin crt")
        self.conmutar_opcion("opt-crt", "crt", True)
        self.assert_paleta("selector con crt (la capa no altera el canvas)")

    def test_ac03_ayuda_de_controles(self):
        visible0 = self.tid("ayuda").is_visible()
        self.clic_tid("btn-ayuda")
        self.assertNotEqual(self.tid("ayuda").is_visible(), visible0, "btn-ayuda muestra u oculta el panel de ayuda")
        self.clic_tid("btn-ayuda")
        self.assertEqual(self.tid("ayuda").is_visible(), visible0, "btn-ayuda alterna el panel")

    def test_ac03_selector_insercion_modo_y_preparados(self):
        h = self.h()
        self.assertEqual((h["pantalla"], h["simulaciones"]), ("selector", 0), "tras el arranque se ve el selector")
        self.assertIn(h["seleccion"], (0, 1, 2))
        s0 = h["seleccion"]
        self.tecla("d" if s0 < 2 else "a")
        self.assertNotEqual(self.h()["seleccion"], s0, "◀▶ cambia el cartucho elegido")
        for idx, cart in enumerate(CARTUCHOS):
            self.ir_a_seleccion(idx)
            t = self.insertar()
            self.assertTrue(23 <= t <= 49, f"{cart}: la animación de inserción dura 0,4 a 0,8 s (24 a 48 ticks ±1): {t}")
            h = self.h()
            self.assertEqual((h["pantalla"], h["cartucho"]), ("modo", cart), f"A abre el selector de modo de {cart}")
            for m in ORDEN_MODOS:
                self.assertIn(m, h["modosDisponibles"], f"{cart}: modo {m} disponible en escritorio")
            self.tecla("g")
            self.assertEqual(self.h()["pantalla"], "selector", f"{cart}: B vuelve del selector de modo")
            self.assertGreaterEqual(self.insertar(), 0)
            self.tecla("Escape")
            self.assert_en_selector(f"{cart}: ESC desde el selector de modo")
            self.ir_a_seleccion(idx)
            self.assertGreaterEqual(self.insertar(), 0)
            r = self.elegir_modo("1J", contar=True)
            h = self.h()
            self.assertEqual((h["pantalla"], h["cartucho"], h["modo"]), ("juego", cart, "1J"), f"A inicia {cart} en 1J")
            self.assertEqual(h["simulaciones"], 1, f"{cart}: una simulación activa")
            self.assertGreaterEqual(r["t0"], 0, f"{cart}: el juego empieza con la cuenta PREPARADOS: {r}")
            self.assertIn(r["fase"], JUGANDO, f"{cart}: tras PREPARADOS se juega: {r}")
            self.assertTrue(82 <= r["n"] <= 86, f"{cart}: PREPARADOS dura 1,4 s (84 ticks ±1 y muestreo): {r['n']}")
            self.tecla("Escape")
            self.assert_en_selector(f"{cart}: ESC desde el juego")

    def test_ac03_modos_2j_y_reto_desde_el_selector_de_modo(self):
        for idx, cart in enumerate(CARTUCHOS):
            self.ir_a_seleccion(idx)
            self.assertGreaterEqual(self.insertar(), 0)
            self.elegir_modo("2J")
            h = self.h()
            self.assertEqual((h["pantalla"], h["cartucho"], h["modo"]), ("juego", cart, "2J"), f"▼ y A inician {cart} en 2J")
            self.tecla("Escape")
            self.assert_en_selector(f"{cart} 2J: ESC")
            self.ir_a_seleccion(idx)
            self.assertGreaterEqual(self.insertar(), 0)
            self.elegir_modo("RETO")
            self.assertGreaterEqual(self.hasta_pantalla(["reto"], 120), 0, f"{cart}: RETO lleva a la pantalla del reto")
            self.assertIsNotNone(self.er(), f"{cart}: reto() existe en la pantalla del reto")
            self.assertTrue(self.tid("btn-crear-reto").is_visible(), "CREAR RETO visible en la pantalla del reto")
            self.tecla("Escape")
            self.assert_en_selector(f"{cart}: ESC desde la pantalla del reto")

    def test_ac03_esc_y_menu_desde_cada_estado(self):
        for cart in CARTUCHOS:
            self.abrir_cart(cart, listo=False)
            self.assertEqual(self.ej()["fase"], "preparados")
            self.clic_tid("btn-menu")
            self.assert_en_selector(f"{cart}: btn-menu en preparados")
            self.abrir_cart(cart)
            self.tecla("Escape")
            self.assert_en_selector(f"{cart}: ESC jugando")
            self.abrir_cart(cart)
            self.tecla("Enter")
            self.assertEqual(self.ej()["fase"], "pausa", f"{cart}: START pausa")
            self.tecla("Escape")
            self.assert_en_selector(f"{cart}: ESC en pausa")
            self.abrir_cart(cart)
            self.tecla("Enter")
            self.clic_tid("btn-menu")
            self.assert_en_selector(f"{cart}: btn-menu en pausa")
            self.abrir_cart(cart)
            self.a_fin()
            self.tecla("Escape")
            self.assert_en_selector(f"{cart}: ESC en resultados")

    def test_ac03_resultados_a_repite_b_vuelve(self):
        for cart in CARTUCHOS:
            self.abrir_cart(cart)
            self.a_fin()
            self.assertEqual(self.h()["pantalla"], "resultados")
            self.tecla("f", ticks=1)
            h, e = self.h(), self.ej()
            self.assertEqual((h["pantalla"], h["cartucho"], h["modo"]), ("juego", cart, "1J"), f"{cart}: A repite la partida")
            self.assertIsNotNone(e)
            self.assertEqual(e["fase"], "preparados", f"{cart}: la partida repetida empieza de nuevo")
            p = e["jugadores"][0]["puntaje"] if cart == "callebravo" else e["puntaje"][0]
            self.assertEqual(p, 0, f"{cart}: la partida repetida empieza con puntaje 0")
            self.assertEqual(h["simulaciones"], 1, f"{cart}: repetir no duplica la simulación")
            self.hasta_fase(list(JUGANDO), 200)
            self.a_fin()
            self.tecla("g")
            self.assert_en_selector(f"{cart}: B en resultados vuelve al selector")


class Arranque(ConsolaBase):
    def test_ac03_arranque_dura_1_5_s(self):
        self.abrir_app(seed=3, selector=False)
        self.assertEqual(self.h()["pantalla"], "arranque", "al cargar se muestra el arranque")
        self.ticks(87)
        self.assertEqual(self.h()["pantalla"], "arranque", "el arranque sigue a los 87 ticks (1,5 s = 90)")
        t = self.hasta_pantalla(["selector"], 30)
        self.assertTrue(1 <= t <= 5, f"el selector aparece a los 1,5 s (90 ticks ±2): {87 + t}")
        self.assertEqual(self.h()["simulaciones"], 0)

    def test_ac03_cualquier_boton_salta_el_arranque(self):
        for modo in ("tecla", "boton"):
            self.abrir_app(seed=3, selector=False)
            self.ticks(5)
            self.assertEqual(self.h()["pantalla"], "arranque")
            if modo == "tecla":
                self.tecla("f", ticks=1)
            else:
                self.clic_tid("btn-a")
            t = self.hasta_pantalla(["selector"], 3)
            self.assertGreaterEqual(t, 0, f"{modo}: un botón salta el arranque: {self.h()['pantalla']}")


class TamanoBase(ConsolaBase):
    def setUp(self):
        super().setUp()
        self.abrir_app(seed=3)

    def medir(self, ctx):
        self.raf()
        c = self.js(CANVAS_CAJA_JS)
        self.assertEqual((c["tag"], c["aw"], c["ah"]), ("CANVAS", "320", "240"), f"{ctx}: canvas 320×240")
        k = round(c["w"] / 320)
        self.assertGreaterEqual(k, 1, f"{ctx}: escala mínima 1×")
        self.assertAlmostEqual(c["w"], 320 * k, delta=0.5, msg=f"{ctx}: ancho CSS {c['w']} = 320·k con k entero")
        self.assertAlmostEqual(c["h"], 240 * k, delta=0.5, msg=f"{ctx}: alto CSS {c['h']} = 240·k con k entero")
        self.assertEqual(c["render"], "pixelated", f"{ctx}: image-rendering: pixelated")
        cont = self.js(CONTENEDOR_JS)
        self.assertTrue(320 * (k + 1) > cont["w"] + 1 or 240 * (k + 1) > cont["h"] + 1,
                        f"{ctx}: k={k} no es el mayor que cabe en su contenedor ({cont['w']:.0f}×{cont['h']:.0f})")
        if self.ancho >= 1440 and self.alto >= 900:
            self.assertGreaterEqual(k, 2, f"{ctx}: en 1440×900 la pantalla se ve al menos a 2×")
        self.assertGreaterEqual(c["left"], -0.5, f"{ctx}: canvas dentro de la vista")
        self.assertLessEqual(c["right"], self.ancho + 0.5, f"{ctx}: canvas dentro de la vista ({c})")
        self.assertLessEqual(c["sw"], self.ancho, f"{ctx}: sin desborde horizontal")
        return k, c

    def botones_en_vista(self, ctx):
        self.js("() => window.scrollTo(0, 0)")
        for b in self.js(CAJAS_JS, list(BOTONES) + ["pantalla"]):
            self.assertNotIn("falta", b, f"{ctx}: falta {b['id']}")
            self.assertTrue(b["left"] >= -0.5 and b["right"] <= self.ancho + 0.5 and b["top"] >= -0.5
                            and b["bottom"] <= self.alto + 0.5, f"{ctx}: {b['id']} fuera de la vista {self.ancho}×{self.alto}: {b}")

    def recorrido(self):
        k, _ = self.medir("selector")
        self.botones_en_vista("selector")
        self.assertEqual(self.controles_fuera(), [], "selector: controles fuera, recortados o superpuestos")
        c = self.js(CRT_JS)
        self.assertTrue(c and c["hermana"] and c["cubre"] >= 0.9, f"capa crt hermana que cubre el canvas: {c}")
        for cart in CARTUCHOS:
            self.abrir_cart(cart)
            self.ticks(20)
            k2, _ = self.medir(cart)
            self.assertEqual(k2, k, f"{cart}: la escala no cambia al jugar")
            self.botones_en_vista(cart)
            self.assertEqual(self.controles_fuera(), [], f"{cart}: controles fuera, recortados o superpuestos")
            self.menu()
        return k


class T1440(TamanoBase):
    ancho, alto = 1440, 900

    def test_ac03_escala_entera_y_vista_1440x900(self):
        self.recorrido()


class T1280(TamanoBase):
    ancho, alto = 1280, 720

    def test_ac03_escala_entera_y_vista_1280x720(self):
        self.recorrido()


class T800(TamanoBase):
    ancho, alto = 800, 600

    def test_ac03_escala_entera_y_vista_800x600(self):
        self.recorrido()


class T390(TamanoBase):
    ancho, alto = 390, 844
    tactil = True

    def test_ac03_escala_entera_y_vista_390x844_tactil(self):
        self.recorrido()
        cajas = {b["id"]: b for b in self.js(CAJAS_JS, ["pantalla", "btn-arriba", "btn-a", "btn-izquierda", "btn-b"])}
        tope = min(cajas[i]["top"] for i in ("btn-arriba", "btn-a", "btn-izquierda", "btn-b"))
        self.assertLessEqual(cajas["pantalla"]["bottom"], tope + 1, "móvil vertical: pantalla arriba y controles abajo, sin solaparse")


class T375(TamanoBase):
    ancho, alto = 375, 667
    tactil = True

    def test_ac03_escala_entera_y_vista_375x667_tactil(self):
        self.recorrido()


class EscalaMonotona(ConsolaBase):
    def test_ac03_escala_no_crece_al_achicar_la_ventana(self):
        self.abrir_app(seed=3)
        ks = []
        for w, h in ((1440, 900), (1280, 720), (800, 600)):
            self.page.set_viewport_size({"width": w, "height": h})
            self.raf()
            self.raf()
            c = self.js(CANVAS_CAJA_JS)
            k = c["w"] / 320
            self.assertAlmostEqual(k, round(k), delta=0.01, msg=f"{w}×{h}: escala entera tras redimensionar ({c['w']})")
            ks.append(round(k))
        self.assertTrue(ks[0] >= ks[1] >= ks[2] >= 1, f"la escala se adapta al tamaño (no crece al achicar): {ks}")
