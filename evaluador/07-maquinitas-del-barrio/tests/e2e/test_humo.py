"""Humo obligatorio sobre el artefacto final (ACEPTACION "Artefacto final"; PRD 07 §9.4 y ronda 5 de §16).

El mismo dist/ se empaqueta en el index.html único con el empaquetador del programa (fabricas/html_unico.py, ver
empaquetado.py) y se abre como file: sin servidor. Sobre ese archivo: carga sin errores de consola y con cero
solicitudes (ni red ni archivos aparte), arranque y selector (AC03); mute que persiste (AC04); cada cartucho en 1J y 2J
durante 600 ticks con entradas guionadas y el mismo puntaje que en dist/ servido con la misma semilla (AC05, AC06,
AC07); crear un reto sin enlace ("COMPARTE EL CODIGO") y cargar un código (AC09); récords que persisten (AC10). Si el
empaquetado falla, fallan todas (setUpClass)."""
from contextlib import contextmanager
from pathlib import Path
import shutil
import tempfile

from apoyo import DIST
from base07 import Base, CARTUCHOS, CLAVE_BEST, CLAVE_MUTE, codigo_reto, fn
import empaquetado
from test_callebravo import MATAR_JS
from test_consola import FIN_JS
from test_reto import MORIR_JS

HUMO_SEMILLA = 81


class Humo(Base):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        try:
            html = empaquetado.empaquetar(DIST)  # AssertionError si el empaquetador rechaza el build
        except Exception:
            super().tearDownClass()
            raise
        cls.origen_empaquetador = empaquetado.ORIGEN
        cls.tmp = Path(tempfile.mkdtemp(prefix="maquinitas-humo-"))  # pauta 8: fuera del proyecto
        cls.html = cls.tmp / "index.html"
        cls.html.write_text(html, encoding="utf-8")

    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        shutil.rmtree(cls.tmp, ignore_errors=True)

    def abrir_file(self, extra=""):
        ctx, page, url = self.contexto_archivo(self.html)
        self._ir(page, url, HUMO_SEMILLA, True, extra, True)
        return page, url

    @contextmanager
    def en(self, page):
        anterior = self.page
        self.page = page
        try:
            yield
        finally:
            self.page = anterior

    def limpio(self, ctx):
        self.assertEqual(self.solicitudes_archivo, [], f"{ctx}: cero solicitudes bajo file: (ni red ni archivos aparte)")
        self.assertEqual(self.errores_reales(), [], f"{ctx}: cero errores de consola")
        self.assertEqual(self.excepciones, [], f"{ctx}: cero excepciones")

    def puntajes(self, cart):
        """Puntajes de 600 ticks guionados en 1J y 2J en la página actual."""
        out = {}
        for jug in (1, 2):
            self.menu()
            self.abrir_cart(cart, f"{jug}J")
            out[jug] = self.guion(cart, jug, 600)["puntaje"]
        self.menu()
        return out

    def comparar_con_dist(self, cart):
        self.abrir_app(seed=HUMO_SEMILLA)
        servido = self.puntajes(cart)
        page, _ = self.abrir_file()
        with self.en(page):
            archivo = self.puntajes(cart)
        self.assertEqual(archivo, servido, f"{cart}: mismo puntaje bajo file: que en dist/ con la misma semilla y entradas")
        self.limpio(cart)

    def test_ac03_humo_file_carga_arranque_y_selector(self):
        ctx, page, url = self.contexto_archivo(self.html)
        self._ir(page, url, HUMO_SEMILLA, True, "", False)
        with self.en(page):
            self.assertTrue(url.startswith("file:"))
            self.assertIn("Las Maquinitas del Barrio", page.title())
            self.assertEqual(self.h()["pantalla"], "arranque", f"bajo file: arranca ({self.origen_empaquetador})")
            self.assertGreaterEqual(self.hasta_pantalla(["selector"], 300), 0, "y llega al selector")
            self.assertTrue(self.tid("consola").is_visible())
            self.assertIn("LAS MAQUINITAS DEL BARRIO", " ".join(self.tid("consola").inner_text().split()))
            self.assert_paleta("selector bajo file:")
            for cart in CARTUCHOS:
                self.abrir_cart(cart)
                self.tecla("Escape")
                self.assertEqual(self.h()["pantalla"], "selector")
        self.limpio("arranque bajo file:")

    def test_ac04_humo_file_mute_persiste(self):
        page, url = self.abrir_file()
        with self.en(page):
            self.assertFalse(self.h()["mute"])
            self.clic_tid("btn-sonido")
            self.assertTrue(self.h()["mute"], "SONIDO silencia bajo file:")
            self.assertEqual(self.storage([CLAVE_MUTE])[CLAVE_MUTE], "1")
            self._ir(page, url, HUMO_SEMILLA, True, "", True)
            self.assertTrue(self.h()["mute"], "el mute persiste bajo file:")
        self.limpio("mute bajo file:")

    def test_ac05_humo_file_calle_bravo_1j_2j_igual_que_dist(self):
        self.comparar_con_dist("callebravo")

    def test_ac06_humo_file_acro_pop_1j_2j_igual_que_dist(self):
        self.comparar_con_dist("acropop")

    def test_ac07_humo_file_canicazo_1j_2j_igual_que_dist(self):
        self.comparar_con_dist("canicazo")

    def test_ac09_humo_file_reto_sin_enlace_y_codigo(self):
        page, _ = self.abrir_file()
        with self.en(page):
            self.abrir_cart("canicazo", "RETO")
            r = self.js(fn("R().crear('canicazo'); tick(2); return ER();"))
            self.assertIsNone(r["enlace"], "bajo file: no hay enlace")
            self.assertEqual(r["aviso"], "COMPARTE EL CODIGO", "bajo file: se muestra COMPARTE EL CODIGO")
            btn = self.tid("btn-copiar-enlace")
            self.assertTrue(btn.count() == 0 or not btn.first.is_visible(), "btn-copiar-enlace ausente u oculto bajo file:")
            self.assertIn(r["codigo"], self.tid("reto-codigo").evaluate(
                "(el) => (el.value !== undefined && el.value !== '' ? el.value : el.textContent) || ''"), "el código se muestra")
            cod = codigo_reto("callebravo", 2024)
            r = self.js(fn("R().cargar(arg); tick(2); return ER();"), cod)
            self.assertIn(r["aviso"], (None, "COMPARTE EL CODIGO"), "un código válido se carga bajo file: sin aviso de error")
            self.assertEqual((r["cartucho"], r["semilla"]), ("callebravo", 2024), "un código se carga bajo file:")
            j = self.js(MORIR_JS, {})
            self.assertEqual(j["r"]["fase"], "resultado", "el reto se juega hasta el resultado bajo file:")
            self.assertTrue(j["r"]["oficial"])
        self.limpio("reto bajo file:")

    def test_ac10_humo_file_records_persisten(self):
        page, url = self.abrir_file()
        with self.en(page):
            self.abrir_cart("callebravo")
            r = self.js(MATAR_JS, 1)
            self.assertTrue(r["ok"], f"el matón cae: {r}")
            p = r["s1"][0]
            f = self.js(FIN_JS)
            self.assertGreaterEqual(f["t"], 0)
            self.menu()
            self.assertEqual(self.h()["records"]["callebravo"], p, "récord bajo file:")
            self.assertEqual(self.h()["almacenamiento"], "local", "localStorage disponible bajo file:")
            self._ir(page, url, HUMO_SEMILLA, True, "", True)
            self.assertEqual(self.h()["records"]["callebravo"], p, "el récord persiste bajo file:")
            self.assertEqual(self.storage([CLAVE_BEST["callebravo"]])[CLAVE_BEST["callebravo"]], str(p))
        self.limpio("récords bajo file:")
