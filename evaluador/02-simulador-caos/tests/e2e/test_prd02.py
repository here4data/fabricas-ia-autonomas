"""PRD-02 · criterios AC03-AC09, observables en Chromium (ver ACEPTACION.md)."""
from pathlib import Path
import re

from apoyo import EVIDENCIA, Caso, png_dimensiones
from modelo import PRESET_TEXTO, PRESETS, REGIMENES, kpis, rgb

SLIDERS = ("slider-hype", "slider-gobernanza", "slider-alineacion")
ETIQUETAS = ("Velocidad e Inversión en IA (Hype)", "Gobernanza y Calidad del Dato", "Alineación Ejecutiva (Negocio + TI)")
CAPTURA_TEXTOS = """(() => { window.__textos = []; const f = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function (t, x, y, ...r) {
    if (this.canvas && this.canvas.width === 1080 && this.canvas.height === 1080)
      window.__textos.push({t: String(t), c: String(this.fillStyle), font: String(this.font), x, y});
    return f.call(this, t, x, y, ...r); }; })();"""


def entero(texto):
    """Valor del KPI: el entero seguido de % (el contrato); si no hay %, el primer entero."""
    pct = re.findall(r"(-?\d+)\s*%", texto)
    nums = pct or re.findall(r"-?\d+", texto)
    return int(nums[0]) if nums else None


class Simulador(Caso):
    def attr(self, nombre):
        return int(self.tid("canvas-particulas").get_attribute(f"data-{nombre}") or -1)

    def fijar(self, h, g, a):
        for t, v in zip(SLIDERS, (h, g, a)):
            self.rango(t, v)

    def comprobar(self, h, g, a):
        k = kpis(h, g, a)
        nombre, diag, color = REGIMENES[k["regimen"]]
        obs = (entero(self.tid("kpi-valor").inner_text()), entero(self.tid("kpi-alucinacion").inner_text()),
               entero(self.tid("kpi-friccion").inner_text()))
        self.assertEqual(obs, (k["valor"], k["alucinacion"], k["friccion"]), f"KPIs con {h}/{g}/{a}")
        self.assertEqual(self.tid("regimen-nombre").text_content().strip(), nombre, f"régimen con {h}/{g}/{a}")
        self.assertEqual(self.tid("regimen-diagnostico").text_content().strip(), diag)
        # una transición CSS de color (transition-colors) devuelve tonos intermedios unos cientos de ms
        try:
            self.page.wait_for_function("([c]) => getComputedStyle(document.querySelector("
                                        "'[data-testid=regimen-nombre]')).color === c", arg=[rgb(color)], timeout=2000)
        except Exception:  # noqa: BLE001 — la aserción de abajo da el mensaje
            pass
        self.assertEqual(self.tid("regimen-nombre").evaluate("e => getComputedStyle(e).color"), rgb(color))
        return k

    def test_ac03_arranque_automatico_en_caos(self):
        self.assertEqual(self.page.title(), "Simulador de Caos: Datos vs. IA | Laboratorio Interactivo")
        self.assertEqual([self.tid(t).input_value() for t in SLIDERS], ["85", "20", "35"])
        for e in ETIQUETAS:
            self.assertGreater(self.page.get_by_text(e, exact=False).count(), 0, f"falta la etiqueta '{e}'")
        self.comprobar(85, 20, 35)
        f0 = self.attr("frames")
        self.page.wait_for_timeout(2000)
        self.assertGreaterEqual(self.attr("frames") - f0, 60, "la animación no corre sola (< 30 fps en 2 s)")
        self.assertEqual(self.attr("activas"), 140, "partículas activas distintas de 140")
        self.page.wait_for_function("() => +document.querySelector('[data-testid=canvas-particulas]')"
                                    ".getAttribute('data-corruptas') > 0", timeout=5000)

    def test_ac04_formulas_y_regimenes(self):
        vistos = set()
        casos = [(h, g, a) for h in (0, 15, 30, 45, 60, 75, 90, 100) for g in (0, 20, 40, 60, 80, 100)
                 for a in (0, 35, 70, 100)]
        casos += [(85, 20, 35), (50, 50, 50), (70, 70, 88), (39, 0, 100), (40, 1, 100), (100, 100, 100)]
        for h, g, a in casos:
            self.fijar(h, g, a)
            vistos.add(self.comprobar(h, g, a)["regimen"])
        self.assertEqual(vistos, set(REGIMENES), "la grilla debe recorrer los 4 regímenes")

    def test_ac05_presets_instantaneos(self):
        for testid, (h, g, a) in PRESETS.items():
            boton = self.tid(testid)
            self.assertEqual(boton.text_content().strip(), PRESET_TEXTO[testid])
            boton.click()
            self.assertEqual([self.tid(t).input_value() for t in SLIDERS], [str(h), str(g), str(a)], testid)
            self.comprobar(h, g, a)

    def medir(self, h, g, a, minimo=400, espera=60000):
        self.fijar(h, g, a)
        self.page.wait_for_function(f"() => +document.querySelector('[data-testid=canvas-particulas]')"
                                    f".getAttribute('data-evaluadas') < {minimo}", timeout=5000)
        self.page.wait_for_function(f"() => +document.querySelector('[data-testid=canvas-particulas]')"
                                    f".getAttribute('data-evaluadas') >= {minimo}", timeout=espera)
        ev, c, b, s = (self.attr(n) for n in ("evaluadas", "corruptas", "bloqueadas", "sanas"))
        self.assertEqual(c + b + s, ev, "corruptas + bloqueadas + sanas debe ser igual a evaluadas")
        return ev, c, b

    def test_ac06_fisica_respeta_las_tasas(self):
        for h, g, a in ((85, 20, 35), (25, 85, 20), (80, 85, 90), (60, 40, 50)):
            k = kpis(h, g, a)
            ev, c, b = self.medir(h, g, a)
            p_c = k["alucinacion"] / 100
            p_b = min(1 - p_c, k["friccion"] * 0.5 / 100)
            self.assertAlmostEqual(c / ev, p_c, delta=0.08, msg=f"fracción corrupta con {h}/{g}/{a}")
            self.assertAlmostEqual(b / ev, p_b, delta=0.08, msg=f"fracción bloqueada con {h}/{g}/{a}")
            self.assertEqual(self.attr("activas"), 140)

    def test_ac06_evaluacion_unica_por_cruce(self):
        """Una partícula se evalúa una sola vez por viaje: las evaluaciones por cuadro tienen un tope físico."""
        for h in (85, 30):
            self.fijar(h, 50, 50)
            self.page.wait_for_timeout(1500)
            e0, f0, t0 = self.attr("evaluadas"), self.attr("frames"), self.page.evaluate("() => performance.now()")
            self.page.wait_for_timeout(3000)
            de, df = self.attr("evaluadas") - e0, self.attr("frames") - f0
            df = max(df, (self.page.evaluate("() => performance.now()") - t0) / 1000 * 60)
            ancho = self.tid("canvas-particulas").evaluate("e => e.clientWidth")
            vx = 1.2 + (h / 100) * 3.8
            tope = 140 * vx / (0.36 * ancho)  # viaje mínimo: de 0,12 a 0,48 del ancho
            self.assertGreater(de, 0, "no hay evaluaciones en la barrera")
            self.assertLessEqual(de / df, tope * 1.2 + 140 / df,
                                 f"{de} evaluaciones en {df:.0f} cuadros: se evalúa más de una vez")

    def test_ac06_velocidad_crece_con_hype(self):
        tasas = []
        for h in (10, 100):
            self.fijar(h, 50, 50)
            self.page.wait_for_timeout(1500)
            e0 = self.attr("evaluadas")
            self.page.wait_for_timeout(3000)
            tasas.append(self.attr("evaluadas") - e0)
        self.assertGreater(tasas[1], tasas[0] * 1.8, f"vx debe crecer con aiHype (cruces en 3 s: {tasas})")

    def test_ac08_radiografia_png_con_valores_actuales(self):
        self.ctx.add_init_script(CAPTURA_TEXTOS)
        self.recargar()
        self.tid("preset-root").click()
        k = kpis(80, 85, 90)
        nombre, diag, color = REGIMENES[k["regimen"]]
        with self.page.expect_download(timeout=10000) as d:
            self.tid("descargar-radiografia").click()
        dl = d.value
        data = Path(dl.path()).read_bytes()
        self.assertEqual(dl.suggested_filename, "radiografia-datos-ia.png")
        self.assertEqual(png_dimensiones(data), (1080, 1080))
        textos = self.page.evaluate("() => window.__textos")
        todos = " ".join(t["t"] for t in textos)
        self.assertIn("SIMULADOR DE ARQUITECTURA DE DATOS E IA", todos)
        self.assertIn("Simula tu organización antes de escalar IA.", todos)
        titulo = [t for t in textos if t["t"] == nombre]
        self.assertTrue(titulo, f"el PNG no dibuja el régimen '{nombre}'")
        self.assertEqual(titulo[0]["c"].lower(), color.lower(), "color del régimen en el PNG")
        for v in (f"{k['valor']}%", f"{k['alucinacion']}%", f"{k['friccion']}%", "80%", "85%", "90%"):
            self.assertIn(v, todos, f"el PNG no muestra {v}")

    def test_ac09_sin_red_ni_errores_y_captura(self):
        self.page.wait_for_timeout(1500)
        self.assertLessEqual(self.page.evaluate("() => document.documentElement.scrollWidth"), 1440)
        self.page.screenshot(path=str(EVIDENCIA / "escritorio-caos.png"), full_page=True)
        self.tid("preset-root").click()
        self.page.wait_for_timeout(1500)
        self.page.screenshot(path=str(EVIDENCIA / "escritorio-root.png"), full_page=True)
        self.assertEqual(self.externas, [], "solicitudes externas")
        errores = [e for e in self.errores if "Failed to load resource" not in e or "404" not in e]
        self.assertEqual(errores, [], "errores de consola")


class Retina(Caso):
    ancho, alto = 390, 844

    def setUp(self):
        self.browser_ctx_kwargs = {}
        super().setUp()

    def test_ac07_canvas_nitido_y_responsivo(self):
        ctx = self.browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
        page = ctx.new_page()
        page.goto(self.url)
        page.wait_for_timeout(1200)
        c = page.get_by_test_id("canvas-particulas")
        w, cw = c.evaluate("e => [e.width, e.clientWidth]")
        self.assertGreater(cw, 0)
        self.assertAlmostEqual(w, cw * 2, delta=max(6, 0.02 * w), msg="canvas.width debe ser clientWidth * devicePixelRatio")
        # el contrato fija móvil a 390 px (ACEPTACION.md); no se exige nada más angosto
        self.assertLessEqual(page.evaluate("() => document.documentElement.scrollWidth"), 390, "desborde en móvil")
        page.screenshot(path=str(EVIDENCIA / "movil-retina.png"), full_page=True)
        # ResizeObserver (§6): al cambiar el ancho, el canvas sigue a su contenedor y conserva la nitidez
        page.set_viewport_size({"width": 1024, "height": 800})
        page.wait_for_timeout(800)
        w2, cw2 = c.evaluate("e => [e.width, e.clientWidth]")
        self.assertNotEqual(cw2, cw, "el contenedor del canvas no cambió de ancho al redimensionar")
        self.assertAlmostEqual(w2, cw2 * 2, delta=max(6, 0.02 * w2), msg="el canvas no sigue al contenedor (ResizeObserver)")
        ctx.close()
