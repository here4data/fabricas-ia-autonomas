"""PRD 04 · criterios AC03-AC08, observables en Chromium (ver ACEPTACION.md). El aspecto es libre: solo se mide
comportamiento (motor en modo manual contra un modelo independiente) y plegado."""
import re

from apoyo import EVIDENCIA, Caso, png_dimensiones
import modelo as m

CAPTURA_TEXTOS = """(() => { window.__textos = [];
  for (const C of [window.CanvasRenderingContext2D, window.OffscreenCanvasRenderingContext2D].filter(Boolean)) {
    const P = C.prototype;
    for (const n of ['fillText', 'strokeText']) { const f = P[n];
      P[n] = function (t, ...r) { if (this.canvas && this.canvas.width === 1080 && this.canvas.height === 1080)
        window.__textos.push(String(t)); return f.call(this, t, ...r); }; } } })();"""
# textos distintos dibujados en cualquier canvas (un Set: el juego dibuja decenas de textos por cuadro)
TODOS_TEXTOS = """(() => { window.__todos = new Set(); const P = CanvasRenderingContext2D.prototype; const f = P.fillText;
  P.fillText = function (t, ...r) { if (window.__todos.size < 5000) window.__todos.add(String(t)); return f.call(this, t, ...r); }; })();"""
# corre un guion de pasos en una sola llamada y devuelve instantáneas del estado
GUION_JS = """(guion) => { const out = [];
  for (const [ms, s, a, foto] of guion) { window.__juego.paso(ms, {saltar: s, agachar: a});
    if (foto) out.push(JSON.parse(JSON.stringify(window.__juego.estado()))); }
  return out; }"""
CAMPOS = ("fase", "semilla", "t", "distancia", "puntaje", "record", "velocidad", "y", "vy", "agachado")


def plano(t):
    return re.sub(r"\s+", "", t or "").lower()


def guion_con_bot(semilla, pasos, ms=16, cada=25, irregular=False):
    """Juega el modelo con el bot y devuelve el guion de entradas y los estados esperados en cada foto."""
    e = m.nuevo(semilla)
    e["fase"] = "jugando"
    guion, esperados = [], []
    tamanos = (16, 7, 33, 40, 16, 5, 24) if irregular else (ms,)
    for i in range(pasos):
        if e["fase"] != "jugando":
            break
        s, a = m.bot(e)
        d = tamanos[i % len(tamanos)]
        m.paso(e, d, s, a)
        foto = i % cada == 0 or e["fase"] != "jugando"
        guion.append([d, s, a, foto])
        if foto:
            esperados.append(m.publico(e))
    return guion, esperados


class Base(Caso):
    def abrir(self, **q):
        self.page.goto(self.url + "?" + "&".join(f"{k}={v}" for k, v in q.items()))
        self.page.wait_for_load_state("networkidle")
        self.page.wait_for_function("() => window.__juego && typeof window.__juego.estado === 'function'", timeout=10000)

    def estado(self):
        return self.page.evaluate("() => window.__juego.estado()")

    def tecla(self, n):
        self.page.evaluate(f"() => window.__juego.tecla('{n}')")

    def igual(self, obs, esp, ctx):
        for k in CAMPOS:
            if isinstance(esp[k], float):
                self.assertAlmostEqual(obs[k], esp[k], delta=1e-6, msg=f"{k} {ctx}")
            else:
                self.assertEqual(obs[k], esp[k], f"{k} {ctx}")
        self.assertEqual(len(obs["obstaculos"]), len(esp["obstaculos"]), f"cantidad de obstáculos {ctx}")
        for i, (o, p) in enumerate(zip(obs["obstaculos"], esp["obstaculos"])):
            for k in ("tipo", "ancho", "alto", "base"):
                self.assertEqual(o[k], p[k], f"obstáculo {i}.{k} {ctx}")
            self.assertAlmostEqual(o["x"], p["x"], delta=1e-6, msg=f"obstáculo {i}.x {ctx}")

    def jugar_guion(self, semilla, guion, esperados):
        self.abrir(manual=1, seed=semilla)
        self.tecla("saltar")
        self.assertEqual(self.estado()["fase"], "jugando", "saltar desde inicio empieza la partida")
        fotos = []
        for k in range(0, len(guion), 400):
            fotos += self.page.evaluate(GUION_JS, guion[k:k + 400])
        self.assertEqual(len(fotos), len(esperados))
        for i, (o, e) in enumerate(zip(fotos, esperados)):
            self.igual(o, e, f"semilla {semilla}, foto {i} (t esperado {e['t']:.0f} ms)")
        return fotos


class Motor(Base):
    # AC03 ------------------------------------------------------------------------------------------------------
    def test_ac03_estado_inicial_y_titulo(self):
        self.assertEqual(self.page.title(), "Sin Conexión | Runner")
        self.abrir(manual=1, seed=2026)
        self.igual(self.estado(), m.publico(m.nuevo(2026)), "estado inicial")
        self.page.evaluate("() => window.__juego.paso(500, {})")
        self.igual(self.estado(), m.publico(m.nuevo(2026)), "paso en inicio no cambia nada")
        self.tecla("saltar")
        e = self.estado()
        self.assertEqual((e["fase"], e["y"], e["vy"]), ("jugando", 0, 0), "el primer saltar empieza sin saltar")

    def test_ac03_motor_exacto_con_bot(self):
        for semilla in (7, 42):
            guion, esp = guion_con_bot(semilla, 2600)  # ~42 s de juego: pasa por obstáculos de aire y velocidad alta
            self.jugar_guion(semilla, guion, esp)
            self.assertGreater(esp[-1]["puntaje"], 400)
            self.assertTrue(any(o["tipo"] == "aire" for f in esp for o in f["obstaculos"]), "el guion llega a obstáculos de aire")

    def test_ac03_subpasos_de_16_ms_con_deltas_irregulares(self):
        guion, esp = guion_con_bot(31337, 1200, irregular=True, cada=17)
        self.jugar_guion(31337, guion, esp)

    def test_ac03_salto_unico_y_agacharse(self):
        self.abrir(manual=1, seed=5)
        self.tecla("saltar")
        e = m.nuevo(5)
        e["fase"] = "jugando"
        seq = [(16, True, False), (16, True, False), (100, False, False), (16, True, False), (400, False, False),
               (16, False, True), (16, True, True), (50, False, True), (16, False, False)]
        for i, (ms, s, a) in enumerate(seq):
            m.paso(e, ms, s, a)
            self.page.evaluate(f"() => window.__juego.paso({ms}, {{saltar: {str(s).lower()}, agachar: {str(a).lower()}}})")
            self.igual(self.estado(), m.publico(e), f"secuencia salto/agacharse, paso {i}")

    # AC04 ------------------------------------------------------------------------------------------------------
    def test_ac04_colision_fin_y_nueva_partida(self):
        semilla = 99
        e = m.nuevo(semilla)
        e["fase"] = "jugando"
        guion = []
        while e["fase"] == "jugando":
            m.paso(e, 16)
            guion.append([16, False, False, e["fase"] != "jugando"])
        self.abrir(manual=1, seed=semilla)
        self.tecla("saltar")
        fotos = self.page.evaluate(GUION_JS, guion)
        self.igual(fotos[-1], m.publico(e), "choque sin jugar")
        self.assertEqual(fotos[-1]["fase"], "fin")
        self.tecla("saltar")
        self.assertEqual(self.estado()["fase"], "fin", "saltar antes de 400 ms (reloj real) no reinicia")
        self.page.evaluate("() => window.__juego.paso(1000, {})")
        self.assertEqual(self.estado()["t"], fotos[-1]["t"], "en fin el estado no avanza")
        self.page.wait_for_timeout(450)
        self.tecla("saltar")
        n = self.estado()
        esperado = m.nuevo(semilla, record=e["puntaje"])
        esperado["fase"] = "jugando"
        self.igual(n, m.publico(esperado), "nueva partida tras 400 ms")
        e2 = m.nuevo(semilla, record=e["puntaje"])
        e2["fase"] = "jugando"
        m.paso(e2, 800)
        self.page.evaluate("() => window.__juego.paso(800, {})")
        self.igual(self.estado(), m.publico(e2), "la nueva partida reinicia el PRNG con la misma semilla")

    def test_ac04_pausa_congela_el_motor(self):
        self.abrir(manual=1, seed=8)
        self.tecla("saltar")
        self.page.evaluate("() => window.__juego.paso(1000, {})")
        antes = self.estado()
        self.tecla("pausa")
        self.assertEqual(self.estado()["fase"], "pausa")
        self.page.evaluate("() => window.__juego.paso(1000, {saltar: true})")
        self.igual(self.estado(), {**antes, "fase": "pausa"}, "en pausa nada avanza")
        self.tecla("pausa")
        self.assertEqual(self.estado()["fase"], "jugando")


class Controles(Base):
    # AC05 ------------------------------------------------------------------------------------------------------
    def test_ac05_teclado_pausa_por_foco_y_puntaje_en_canvas(self):
        # Con la semilla 12 y sin saltar, el primer choque llega a t≈1856 ms de juego: las pausas y el agacharse se
        # prueban antes, y el salto se pulsa con t entre 1560 y 1800 ms para que salte el primer obstáculo.
        self.abrir(seed=12)
        juego = self.tid("juego")
        self.assertEqual(juego.get_attribute("data-fase"), "inicio")
        self.page.keyboard.press("Space")
        self.page.wait_for_function("() => document.querySelector('[data-testid=juego]').dataset.fase === 'jugando'", timeout=3000)
        self.assertEqual(self.estado()["y"], 0, "la pulsación que empieza no salta")
        self.page.keyboard.press("p")
        self.page.wait_for_timeout(100)
        self.assertEqual(self.estado()["fase"], "pausa", "P pausa")
        t = self.estado()["t"]
        self.page.wait_for_timeout(500)
        self.assertEqual(self.estado()["t"], t, "en pausa no avanza")
        self.page.keyboard.press("Space")
        self.page.wait_for_timeout(100)
        self.assertEqual(self.estado()["fase"], "jugando", "Espacio reanuda")
        self.assertEqual(self.estado()["y"], 0, "la pulsación que reanuda no salta")
        self.page.evaluate("() => window.dispatchEvent(new Event('blur'))")
        self.page.wait_for_timeout(100)
        self.assertEqual(self.estado()["fase"], "pausa", "perder el foco (blur de window) pausa")
        self.page.keyboard.press("Escape")
        self.page.wait_for_timeout(100)
        self.assertEqual(self.estado()["fase"], "jugando", "Escape reanuda")
        self.page.keyboard.down("ArrowDown")
        self.page.wait_for_timeout(120)
        self.assertTrue(self.estado()["agachado"], "Flecha abajo mantenida agacha")
        self.page.keyboard.up("ArrowDown")
        self.page.wait_for_timeout(120)
        self.assertFalse(self.estado()["agachado"])
        self.assertLess(self.estado()["t"], 1500, "la prueba de controles debe terminar antes del primer obstáculo")
        self.page.wait_for_function("() => window.__juego.estado().t >= 1560", timeout=5000, polling="raf")
        self.page.keyboard.press("Space")
        self.page.wait_for_timeout(60)
        self.assertGreater(self.estado()["y"], 0, "Espacio salta en juego")
        self.page.wait_for_timeout(400)
        self.assertGreater(int(juego.get_attribute("data-puntaje")), 0, "data-puntaje del canvas")
        self.assertEqual(self.estado()["fase"], "jugando", "saltó el primer obstáculo")

    # AC06 ------------------------------------------------------------------------------------------------------
    def test_ac06_record_persistente(self):
        self.page.evaluate("() => localStorage.setItem('sin-conexion:record', 'abc')")
        self.abrir(manual=1, seed=99)
        self.assertEqual(self.estado()["record"], 0, "récord inválido se lee como 0")
        self.tecla("saltar")
        self.page.evaluate("() => { for (let i = 0; i < 3000 && window.__juego.estado().fase === 'jugando'; i++) window.__juego.paso(16, {}); }")
        e = self.estado()
        self.assertEqual(e["fase"], "fin")
        self.page.wait_for_timeout(200)
        self.assertEqual(self.page.evaluate("() => localStorage.getItem('sin-conexion:record')"), str(e["puntaje"]))
        self.abrir(manual=1, seed=3)
        self.assertEqual(self.estado()["record"], e["puntaje"], "el récord se lee al cargar")
        self.assertIn(str(e["puntaje"]), self.tid("record").text_content(), "el récord se muestra")

    # AC07 ------------------------------------------------------------------------------------------------------
    def test_ac07_tarjeta_png(self):
        self.ctx.add_init_script(CAPTURA_TEXTOS)
        self.abrir(manual=1, seed=42)
        self.tecla("saltar")
        guion, esp = guion_con_bot(42, 700)
        self.page.evaluate(GUION_JS, guion)
        self.page.evaluate("() => { for (let i = 0; i < 5000 && window.__juego.estado().fase === 'jugando'; i++) window.__juego.paso(16, {}); }")
        e = self.estado()
        self.assertEqual(e["fase"], "fin")
        self.tid("nueva-partida").wait_for(state="visible", timeout=2000)
        nombre, data = self.descargar("compartir")
        self.assertEqual(nombre, f"sin-conexion-{e['puntaje']}.png")
        self.assertEqual(png_dimensiones(data), (1080, 1080))
        textos = self.page.evaluate("() => window.__textos")
        todos = plano(" ".join(textos))
        self.assertIn(plano("Sin Conexión"), todos, "la tarjeta no dibuja el nombre")
        for etiqueta, n in (("Puntaje", e["puntaje"]), ("Récord", e["record"]), ("Semilla", 42)):
            self.assertIn(plano(etiqueta), todos, f"la tarjeta no dibuja '{etiqueta}'")
            self.assertTrue(re.search(rf"(?<!\d){n}(?!\d)", " ".join(textos)), f"la tarjeta no dibuja el valor {n} ({etiqueta})")
        self.tid("nueva-partida").click()
        self.page.wait_for_timeout(150)
        self.assertEqual(self.estado()["fase"], "jugando", "nueva partida")
        self.assertEqual(self.estado()["puntaje"], 0)


class Clic(Base):
    def test_ac05_clic_y_otras_teclas(self):
        self.abrir(seed=12)
        self.tid("juego").click()
        self.page.wait_for_timeout(200)
        self.assertEqual(self.estado()["fase"], "jugando", "clic en el canvas empieza")
        self.page.keyboard.press("P")
        self.page.wait_for_timeout(100)
        self.assertEqual(self.estado()["fase"], "pausa")
        self.page.keyboard.press("w")
        self.page.wait_for_timeout(100)
        self.assertEqual(self.estado()["fase"], "jugando", "W reanuda")
        self.page.keyboard.down("s")
        self.page.wait_for_timeout(120)
        self.assertTrue(self.estado()["agachado"], "S mantenida agacha")
        self.page.keyboard.up("s")
        self.page.evaluate("() => { Object.defineProperty(document, 'hidden', {configurable: true, get: () => true});"
                           " Object.defineProperty(document, 'visibilityState', {configurable: true, get: () => 'hidden'});"
                           " document.dispatchEvent(new Event('visibilitychange')); }")
        self.page.wait_for_timeout(100)
        self.assertEqual(self.estado()["fase"], "pausa", "ocultar la pestaña pausa")


class Pantalla(Base):
    vigilar_canvas = True

    # AC08 ------------------------------------------------------------------------------------------------------
    def test_ac08_escritorio_canvas_textos_y_sin_red(self):
        self.ctx.add_init_script(TODOS_TEXTOS)
        self.abrir(manual=1, seed=42)
        self.page.wait_for_timeout(400)
        c = self.tid("juego")
        w, h, cw = c.evaluate("e => [e.clientWidth, e.clientHeight, e.width]")
        self.assertLessEqual(w, 1100.5, "canvas hasta 1100 px")
        self.assertAlmostEqual(h, w / 3, delta=3, msg="proporción 3:1")
        self.assertAlmostEqual(cw, w * self.page.evaluate("devicePixelRatio"), delta=3, msg="canvas nítido (× devicePixelRatio)")
        textos = plano(" ".join(self.page.evaluate("() => [...window.__todos]")) + self.page.evaluate("() => document.body.innerText"))
        self.assertIn(plano("Pulsa espacio o toca para correr"), textos, "texto de inicio")
        cuerpo_inicio = plano(self.page.evaluate("() => document.body.innerText")).count(plano("Sin conexión"))
        self.page.screenshot(path=str(EVIDENCIA / "escritorio-inicio.png"))
        self.tecla("saltar")
        guion, _ = guion_con_bot(42, 1500)
        self.page.evaluate(GUION_JS, guion)
        self.page.wait_for_timeout(300)
        self.page.screenshot(path=str(EVIDENCIA / "escritorio-juego.png"))
        self.page.evaluate("() => { window.__todos.clear(); for (let i = 0; i < 5000 && window.__juego.estado().fase === 'jugando'; i++) window.__juego.paso(16, {}); }")
        self.page.wait_for_timeout(300)
        lienzo = plano(" ".join(self.page.evaluate("() => [...window.__todos]")))
        cuerpo_fin = plano(self.page.evaluate("() => document.body.innerText")).count(plano("Sin conexión"))
        self.assertTrue(plano("Sin conexión") in lienzo or cuerpo_fin > cuerpo_inicio, "texto 'Sin conexión' al terminar")
        self.page.screenshot(path=str(EVIDENCIA / "escritorio-fin.png"))
        self.assertEqual(self.textos_canvas_fuera(), [], "textos del canvas cortados")
        self.assertEqual(self.controles_fuera(), [], "controles fuera o superpuestos")
        self.assertEqual(self.externas, [], "solicitudes externas")
        errores = [e for e in self.errores if "Failed to load resource" not in e or "404" not in e]
        self.assertEqual(errores, [], "errores de consola")


class Movil(Base):
    ancho, alto = 390, 844
    tactil = True
    vigilar_canvas = True
    escala = 2

    def test_ac08_plegado_movil_y_toque(self):
        self.abrir(seed=21)
        self.page.wait_for_timeout(500)
        self.assertLessEqual(self.page.evaluate("() => document.documentElement.scrollWidth"), 390, "desborde en móvil")
        w, cw = self.tid("juego").evaluate("e => [e.clientWidth, e.width]")
        self.assertGreaterEqual(w, 370, "el canvas ocupa el ancho en móvil")
        self.assertAlmostEqual(cw, w * 2, delta=4, msg="canvas nítido con devicePixelRatio 2")
        self.assertEqual(self.controles_fuera(), [], "plegado móvil (inicio)")
        self.page.screenshot(path=str(EVIDENCIA / "movil-inicio.png"), full_page=True)
        self.tid("juego").tap()
        self.page.wait_for_timeout(400)
        self.assertEqual(self.estado()["fase"], "jugando", "tocar el canvas empieza")
        self.assertEqual(self.estado()["y"], 0, "el toque que empieza no salta")
        self.page.wait_for_timeout(300)  # sin saltar, el primer choque llega a t≈1856 ms: el toque va antes
        self.tid("juego").tap()
        self.page.wait_for_timeout(50)
        self.assertGreater(self.estado()["y"], 0, "tocar salta")
        self.page.screenshot(path=str(EVIDENCIA / "movil-juego.png"), full_page=True)
        self.page.wait_for_function("() => window.__juego.estado().fase === 'fin'", timeout=30000)
        self.page.wait_for_timeout(300)
        self.assertLessEqual(self.page.evaluate("() => document.documentElement.scrollWidth"), 390, "desborde en móvil (fin)")
        self.assertEqual(self.controles_fuera(), [], "plegado móvil (fin)")
        self.assertEqual(self.textos_canvas_fuera(), [], "textos del canvas cortados en móvil")
        self.page.screenshot(path=str(EVIDENCIA / "movil-fin.png"), full_page=True)
