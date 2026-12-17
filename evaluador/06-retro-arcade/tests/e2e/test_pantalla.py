"""AC09 y AC10 · PRD 06 §4 HUB-07, 11, 12; §8 NFR-01, 03, 09, 12; UX-01; E2E-01, 17, 18, 20.

AC09: canvas `pantalla` 4:3 dentro del viewport a 1440×900, 1280×720, 800×600, 390×844 y 375×667 (táctiles los dos
últimos), sin controles fuera, recortados, truncados ni superpuestos (controles_fuera) en el menú y en los tres juegos;
puntero mapeado: un clic (o tap) real en el centro de un pato visible lo acierta a escala de escritorio y móvil;
opt-destellos evita el destello a pantalla completa sin cambiar los aciertos (medido sobre una captura de la zona del
canvas, así cuenta tanto un destello dibujado en el canvas como una capa DOM encima); opt-destellos y opt-movimiento
accesibles desde el menú (o su ayuda).
AC10: recorrido en tiempo real (sin ?manual) por los tres juegos con cero solicitudes externas, cero errores de
consola y cero excepciones; index.html y CSS sin recursos remotos y bundle sin canales de red."""
import base64
import re

from apoyo import DIST
from base06 import Base, JUEGOS, fn, CANVAS_CAJA_JS
from test_pinball import ZONA_JS

PATO_VISIBLE_JS = fn("""for (let k = 0; k < 240; k++) { const e = E();
    if (e.fase === 'FLYING') { const v = e.patos.filter(p => p.vivo && p.estado === 'volando' && p.x > 40 && p.x < 760 && p.y > 40 && p.y < 560);
      if (v.length) return {p: v[0], aciertos: e.aciertos, balas: e.balas}; }
    tick(); }
  return null;""")
DISPARO_VACIO_JS = fn("""const e = E(); const cs = [[30, 30], [770, 30], [30, 560], [770, 560], [400, 30]]; let m = cs[0], dm = -1;
  for (const [x, y] of cs) { let d = 1e9; for (const p of e.patos) if (p.vivo) d = Math.min(d, Math.hypot(p.x - x, p.y - y)); if (d > dm) { dm = d; m = [x, y]; } }
  J().disparar(m[0], m[1]); if (!E().destello) tick(); return E().destello;""")
DISPARO_PATO_JS = fn("const a0 = E().aciertos; J().disparar(arg.x, arg.y); tick(); return {a0, a1: E().aciertos};")
LUM_JS = """async ({tag, b64}) => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode();
  const t = document.createElement('canvas'); t.width = 160; t.height = 120; const g = t.getContext('2d');
  g.drawImage(im, 0, 0, 160, 120); const d = g.getImageData(0, 0, 160, 120).data; const n = 160 * 120, lum = new Array(n);
  for (let i = 0; i < n; i++) lum[i] = 0.299 * d[4 * i] + 0.587 * d[4 * i + 1] + 0.114 * d[4 * i + 2];
  window.__lum = window.__lum || {}; window.__lum[tag] = lum; return true; }"""
COMPARAR_JS = """([a, b]) => { const A = window.__lum[a], B = window.__lum[b]; let sube = 0, blanco = 0;
  for (let i = 0; i < A.length; i++) { if (B[i] - A[i] > 40) sube++; if (B[i] > 225) blanco++; }
  return {sube: sube / A.length, blanco: blanco / A.length}; }"""
ITEMS_JS = fn("return JSON.parse(JSON.stringify(A.menuItems()));")


class PantallaBase(Base):
    def lienzo_ok(self, ctx):
        c = self.js(CANVAS_CAJA_JS)
        self.assertEqual(c["tag"], "CANVAS", "data-testid=pantalla es el <canvas>")
        self.assertGreater(c["w"], 100, f"{ctx}: canvas visible")
        self.assertAlmostEqual(c["w"] / c["h"], 4 / 3, delta=0.03, msg=f"{ctx}: canvas 4:3 ({c['w']}×{c['h']})")
        self.assertGreaterEqual(c["left"], -0.5, f"{ctx}: canvas dentro del viewport")
        self.assertLessEqual(c["right"], self.ancho + 0.5, f"{ctx}: canvas dentro del viewport ({c})")
        self.assertLessEqual(c["sw"], self.ancho, f"{ctx}: sin desborde horizontal")
        self.assertLessEqual(c["h"], self.alto + 0.5, f"{ctx}: el canvas cabe en el alto")
        return c

    def sin_controles_fuera(self, ctx):
        for b in ("btn-menu", "btn-mute", "btn-pausa", "btn-reiniciar", "btn-ayuda"):
            self.assertTrue(self.tid(b).is_visible(), f"{ctx}: {b} visible")
        self.assertEqual(self.controles_fuera(), [], f"{ctx}: controles fuera, recortados o superpuestos")

    def recorrido_pantalla(self):
        self.lienzo_ok("menú")
        self.sin_controles_fuera("menú")
        for j in JUEGOS:
            self.abrir_juego(j)
            if j == "circo":
                self.circo_jugando()
            elif j == "pinball":
                self.js(ZONA_JS)
            else:
                self.tiro_volando()
            self.ticks(2)
            self.raf()
            self.lienzo_ok(j)
            self.sin_controles_fuera(j)
            self.menu()

    def acierto_real(self, tap):
        self.abrir_juego("tiro")
        self.tiro_volando()
        r = self.js(PATO_VISIBLE_JS)
        self.assertIsNotNone(r, "no aparece un pato visible")
        p = r["p"]
        px, py = self.a_pantalla(p["x"], p["y"])
        self.assertTrue(0 <= px <= self.ancho and 0 <= py <= self.alto, f"el pato queda en pantalla ({px:.0f}, {py:.0f})")
        if tap:
            self.page.touchscreen.tap(px, py)
        else:
            self.page.mouse.click(px, py)
        self.raf()
        self.ticks(1)
        e = self.ej()
        self.assertEqual(e["balas"], r["balas"] - 1, "el clic/tap real dispara")
        self.assertEqual(e["aciertos"], r["aciertos"] + 1,
                         f"{'tap' if tap else 'clic'} en el centro del pato visible = acierto a {self.ancho}×{self.alto}")
        q = next((d for d in e["patos"] if d["id"] == p["id"]), None)
        self.assertTrue(q is None or not q["vivo"] or q["estado"] == "cayendo", "el pato acertado cae")


class Escritorio(PantallaBase):
    def setUp(self):
        super().setUp()
        self.abrir_app(seed=41)

    def test_ac09_escritorio_1440_lienzo_controles_y_clic_en_pato(self):
        self.recorrido_pantalla()
        self.acierto_real(tap=False)

    def test_ac09_opciones_destellos_y_movimiento_desde_menu(self):
        h = self.hub()
        self.conmutar_opcion("opt-movimiento", "reducirMovimiento", not h["reducirMovimiento"])
        self.conmutar_opcion("opt-movimiento", "reducirMovimiento", h["reducirMovimiento"])
        self.conmutar_opcion("opt-destellos", "reducirDestellos", not h["reducirDestellos"])
        self.conmutar_opcion("opt-destellos", "reducirDestellos", h["reducirDestellos"])

    def destello(self, reducir):
        self.menu()
        self.conmutar_opcion("opt-destellos", "reducirDestellos", reducir)
        self.abrir_juego("tiro")
        self.tiro_volando()
        self.raf()
        box = self.tid("pantalla").bounding_box()
        tag = "r" if reducir else "n"
        self.js(LUM_JS, {"tag": tag + "0", "b64": base64.b64encode(self.page.screenshot(clip=box)).decode()})
        encendido = self.js(DISPARO_VACIO_JS)
        if not reducir:
            self.assertTrue(encendido, "el disparo enciende `destello`")
        self.raf()
        self.js(LUM_JS, {"tag": tag + "1", "b64": base64.b64encode(self.page.screenshot(clip=box)).decode()})
        c = self.js(COMPARAR_JS, [tag + "0", tag + "1"])
        self.ticks(10)
        r = self.js(PATO_VISIBLE_JS)
        self.assertIsNotNone(r)
        a = self.js(DISPARO_PATO_JS, r["p"])
        return c, a

    def test_ac09_destellos_reducidos_sin_flash_completo_y_mismos_aciertos(self):
        normal, an = self.destello(False)
        self.assertGreater(normal["sube"], 0.5, f"destello normal a pantalla completa: {normal}")
        reducido, ar = self.destello(True)
        self.assertLess(reducido["sube"], 0.25, f"con opt-destellos no hay destello a pantalla completa: {reducido}")
        self.assertEqual(an["a1"] - an["a0"], 1, "acierto con destello normal")
        self.assertEqual(ar["a1"] - ar["a0"], 1, "reducir destellos no cambia la detección de aciertos")


class Escritorio1280(PantallaBase):
    ancho, alto = 1280, 720

    def test_ac09_1280_lienzo_y_controles(self):
        self.abrir_app(seed=41)
        self.recorrido_pantalla()


class Escritorio800(PantallaBase):
    ancho, alto = 800, 600

    def test_ac09_800_lienzo_y_clic_en_pato(self):
        self.abrir_app(seed=41)
        self.lienzo_ok("menú 800×600")
        self.acierto_real(tap=False)


class Movil390(PantallaBase):
    ancho, alto = 390, 844
    tactil = True

    def test_ac09_movil_390_plegado_y_tap_en_pato(self):
        self.abrir_app(seed=41)
        self.recorrido_pantalla()
        self.acierto_real(tap=True)


class Movil375(PantallaBase):
    ancho, alto = 375, 667
    tactil = True

    def test_ac09_movil_375_plegado_y_tap_en_pato(self):
        self.abrir_app(seed=41)
        self.recorrido_pantalla()
        self.acierto_real(tap=True)


class Offline(Base):
    def test_ac10_recorrido_tres_juegos_sin_red_ni_errores(self):
        self.abrir_app(seed=13, manual=False)
        t0 = self.hub()["tick"]
        for _ in range(4):
            if self.hub()["seleccion"] == 0:
                break
            self.page.keyboard.press("ArrowUp", delay=60)
            self.page.wait_for_timeout(60)
        self.page.keyboard.press("Enter", delay=60)
        self.page.wait_for_function("() => window.__arcade.estado().pantalla === 'circo'", timeout=3000)
        self.page.wait_for_timeout(900)
        self.assertGreater(self.hub()["tick"], t0 + 10, "sin ?manual la simulación avanza sola")
        self.page.keyboard.press("Space", delay=60)
        self.page.keyboard.press("ArrowLeft", delay=300)
        self.page.keyboard.press("Escape", delay=60)
        self.page.wait_for_function("() => window.__arcade.estado().pantalla === 'menu'", timeout=3000)
        it = next(i for i in self.js(ITEMS_JS) if i["juego"] == "pinball")
        self.clic_logico(it["x"] + it["w"] / 2, it["y"] + it["h"] / 2)
        self.page.wait_for_function("() => window.__arcade.estado().pantalla === 'pinball'", timeout=3000)
        self.page.keyboard.press("ArrowDown", delay=400)
        for k in ("z", "m", "ArrowLeft", "ArrowRight"):
            self.page.keyboard.press(k, delay=80)
        self.page.wait_for_timeout(1000)
        self.tid("btn-menu").click()
        self.page.wait_for_function("() => window.__arcade.estado().pantalla === 'menu'", timeout=3000)
        self.js(fn("A.abrir('tiro'); return true;"))
        self.page.wait_for_function("() => window.__arcade.juego() && window.__arcade.juego().estado().fase === 'FLYING'",
                                    timeout=25000)
        self.clic_logico(400, 250)
        self.clic_logico(200, 150)
        self.page.wait_for_timeout(500)
        self.page.keyboard.press("Escape", delay=60)
        self.page.wait_for_function("() => window.__arcade.estado().pantalla === 'menu'", timeout=3000)
        self.page.wait_for_timeout(300)
        self.assertEqual(self.externas, [], "cero solicitudes externas")
        self.assertEqual(self.excepciones, [], "cero excepciones")
        self.assertEqual(self.errores_reales(), [], "cero errores de consola")

    def test_ac10_html_y_bundle_sin_recursos_remotos(self):
        html = (DIST / "index.html").read_text(encoding="utf-8", errors="replace")
        remotos = re.findall(r"""(?:src|href|action|poster)\s*=\s*["']?\s*((?:https?:)?//[^"'\s>]+)""", html, flags=re.I)
        self.assertEqual(remotos, [], "index.html sin recursos remotos")
        self.assertIsNone(re.search(r"@import\s+(url\()?\s*['\"]?(https?:)?//", html, flags=re.I), "sin @import remoto")
        for css in DIST.rglob("*.css"):
            t = css.read_text(encoding="utf-8", errors="replace")
            self.assertIsNone(re.search(r"url\(\s*['\"]?(https?:)?//", t, flags=re.I), f"{css.name}: url() remota")
            self.assertIsNone(re.search(r"@import\s+(url\()?\s*['\"]?(https?:)?//", t, flags=re.I), f"{css.name}: @import remoto")
        for js in DIST.rglob("*.js"):
            t = js.read_text(encoding="utf-8", errors="replace")
            for patron in (r"\bsendBeacon\b", r"\bnew\s+WebSocket\b", r"\bXMLHttpRequest\b", r"\bnew\s+EventSource\b",
                           r"""import\s*\(?\s*['"]https?://""", r"""from\s*['"]https?://"""):
                self.assertIsNone(re.search(patron, t), f"{js.name}: canal de red ({patron})")
        self.abrir_app(seed=13, manual=False)
        self.page.wait_for_timeout(800)
        self.assertEqual(self.externas, [], "la carga no pide nada fuera del origen local")
        self.assertEqual(self.errores_reales(), [], "carga sin errores de consola")
