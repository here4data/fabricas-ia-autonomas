"""Pruebas en seco de los caminos de decisión del orquestador (sin fábricas, sin red, sin evaluador Windows).

Nacieron de los dos defectos del PRD 03 (2 dic): una regresión tras rondas verdes se trató como no convergencia, y
BMAD re-ejecutó una historia ya aceptada porque bmad-loop la devolvió a 'ready-for-dev'.
Uso: python3.12 -m unittest discover -s fabricas/pruebas -v"""
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import carril  # noqa: E402
import cola  # noqa: E402
import comun  # noqa: E402


class ProductoFalso:
    def __init__(self, raiz, ident="prueba"):
        self.id, self.dir, self.sonda, self.claude_bash = ident, Path(raiz), None, []
        self.cfg, self.capturas = {}, "screenshots"

    def ruta(self, m):
        return self.dir / "rutas" / m


class Decidir(unittest.TestCase):
    def test_verde_una_vez_repite(self):
        self.assertEqual(carril.decidir([[]], None, 1), "repetir")

    def test_verde_dos_veces_sobre_el_mismo_codigo_va_a_visual(self):
        self.assertEqual(carril.decidir([[], []], 1, 2), "visual")

    def test_verde_tras_un_fallo_no_salta_la_repeticion(self):
        self.assertEqual(carril.decidir([["AC08"], []], None, 2), "repetir")

    def test_regresion_tras_rondas_verdes_se_repara(self):  # Spec Kit, PRD 03
        self.assertEqual(carril.decidir([[], [], ["AC03"]], 2, 3), "reparar")

    def test_tres_rondas_sin_bajar_pausa(self):
        self.assertEqual(carril.decidir([["A"], ["A"], ["A", "B"]], None, 3), "pausa")

    def test_fallos_que_bajan_se_reparan(self):
        self.assertEqual(carril.decidir([["A", "B"], ["A"], ["A"]], None, 3), "reparar")

    def test_primer_fallo_se_repara(self):
        self.assertEqual(carril.decidir([["AC02", "AC08"]], None, 1), "reparar")


class HistoriasBmad(unittest.TestCase):
    def test_historias_previas_no_done_se_cierran(self):  # BMAD, PRD 03
        with tempfile.TemporaryDirectory() as d:
            prod = ProductoFalso(d)
            c = carril.Carril(prod, "bmad")
            stories = c.product / "specs/prueba/stories"
            stories.mkdir(parents=True)
            c.ev.mkdir(parents=True)
            estados = {"1-feature.md": "ready-for-dev", "2-fix.md": "blocked", "3-fix.md": "in-progress",
                       "4-fix.md": "done", "5-fix.md": "ready-for-dev"}
            for nombre, est in estados.items():
                (stories / nombre).write_text(f"---\ntitle: 'x'\nstatus: '{est}'\n---\ncuerpo\n", encoding="utf-8")
            c.cerrar_historias_previas(5, "repair-4")
            leidos = {p.name: p.read_text(encoding="utf-8") for p in stories.glob("*.md")}
            for nombre in ("1-feature.md", "2-fix.md", "3-fix.md", "4-fix.md"):
                self.assertIn("status: 'done'", leidos[nombre], nombre)
            self.assertIn("status: 'ready-for-dev'", leidos["5-fix.md"], "la historia nueva no se toca")
            self.assertEqual(len(json.loads((c.ev / "cierre-historias-repair-4.json").read_text())), 3)


class Visual(unittest.TestCase):
    def _carril_en_visual(self, d, veredicto):
        prod = ProductoFalso(d)
        c = carril.Carril(prod, "dark")
        cand = c.ev / "candidato-02"
        cand.mkdir(parents=True)
        (cand / "revision-visual.md").write_text(f"# r\n\nDefecto: x\n\n{veredicto}\n", encoding="utf-8")
        c.save(dict(producto="prueba", metodo="dark", fase="visual", intento=2, candidato=2, historial=[]))
        return c

    def test_visual_fail_prepara_reparacion(self):
        with tempfile.TemporaryDirectory() as d:
            c = self._carril_en_visual(d, "VEREDICTO VISUAL: FAIL")

            class Corte(Exception):
                pass

            with mock.patch.object(c, "preparar_reintento", side_effect=Corte) as rep:
                with self.assertRaises(Corte):
                    c.run("")
            rep.assert_called_once()
            self.assertEqual(c.load()["historial"][-1]["veredicto"], "VEREDICTO VISUAL: FAIL")

    def test_visual_sin_revision_espera(self):
        with tempfile.TemporaryDirectory() as d:
            c = self._carril_en_visual(d, "x")
            (c.ev / "candidato-02/revision-visual.md").unlink()
            self.assertEqual(c.run(""), 10)


class Variantes(unittest.TestCase):
    def test_variante_usa_la_logica_de_su_fabrica_y_otro_modelo(self):
        with tempfile.TemporaryDirectory() as d, mock.patch.dict(carril.ENV, {}, clear=False):
            c = carril.Carril(ProductoFalso(d), "dark-gpt")
            self.assertEqual((c.f, c.m), ("dark", "dark-gpt"))
            self.assertEqual(carril.ENV["FABRICA_MODELO"], "gpt-6.2-sol")
            self.assertEqual(c.route.name, "dark-gpt")
        self.assertEqual(carril.rol("spec-gpt", 2), "repair-1")
        self.assertEqual(comun.modelo("openspec"), "sonnet")


class Ralph(unittest.TestCase):
    def test_codigo_cero_de_ralph_es_cierre_aunque_passes_sea_false(self):  # PRD 02
        with tempfile.TemporaryDirectory() as d:
            c = carril.Carril(ProductoFalso(d), "ralph")
            (c.product / "scripts/ralph").mkdir(parents=True)
            (c.product / "scripts/ralph/prd.json").write_text(json.dumps({"userStories": [{"passes": False}]}))
            c.ev.mkdir(parents=True)
            with mock.patch.object(carril, "sh", return_value=0):
                self.assertEqual(c.construir("repair-1"), 0)
            with mock.patch.object(carril, "sh", return_value=1):
                self.assertEqual(c.construir("repair-1"), 1)


class GuardaMemoria(unittest.TestCase):
    def test_no_arranca_bajo_el_minimo(self):
        lecturas = iter([1200, 1800, 3000])
        with tempfile.TemporaryDirectory() as d, mock.patch.object(cola, "mem_disponible_mb", lambda: next(lecturas)):
            reg = Path(d) / "cola.log"
            cola.esperar_memoria(reg, "claude-1", minimo=2500, pausa=0)
            self.assertIn("espera memoria (1200 MB < 2500 MB)", reg.read_text())
        self.assertGreater(cola.mem_disponible_mb(), 0)


class TemaFijo(unittest.TestCase):
    """PRD 06: las variantes de la fase F (spec-openai, spec-google-neon) no deben arrastrar el tema invernadero cuando
    el producto pide libertad visual con "tema_fijo": false."""

    def producto(self, cfg):
        pr = comun.Producto.__new__(comun.Producto)
        pr.cfg, pr.id, pr.extra = cfg, "prueba", ""
        pr.cfg.setdefault("nombre", "Prueba")
        pr.cfg.setdefault("prd", "PRD.md")
        pr.cfg.setdefault("contrato", "ACEPTACION.md")
        return pr

    def test_por_defecto_conserva_el_tema(self):
        pr = self.producto({})
        self.assertEqual(pr.tema("spec-openai"), "invernadero")
        self.assertIsNone(pr.tema("spec-gpt"))
        self.assertIn("TEMA.md", carril.encargo_arquitecto(pr, "spec-openai"))

    def test_tema_fijo_false_da_libertad(self):
        pr = self.producto({"tema_fijo": False})
        self.assertIsNone(pr.tema("spec-openai"))
        self.assertIsNone(pr.tema("spec-google-neon"))
        texto = carril.encargo_arquitecto(pr, "spec-openai")
        self.assertNotIn("TEMA.md", texto)
        self.assertIn("Libertad visual", texto)
        self.assertIn("Lee todo el PRD y el contrato antes de escribir", texto)


class SospechaEvaluador(unittest.TestCase):
    """9 dic, PRD 06: las 4 fábricas fallaron la misma prueba por un defecto de la suite. La cola debe avisar."""

    def test_misma_prueba_en_tres_fabricas(self):
        with tempfile.TemporaryDirectory() as d, mock.patch.object(cola, "PILOTOS", Path(d)):
            for m, fallo in (("a", True), ("b", True), ("c", True), ("d", False), ("_referencia", True)):
                cand = Path(d) / "p" / "rutas" / m / "evidencia" / "candidato-01"
                cand.mkdir(parents=True)
                st = "FAIL" if fallo else "ok"
                (cand / "ac-automated.json").write_text(json.dumps({"AC08": {"automated": "FAIL", "tests": [
                    {"test": "t.T.test_ac08_balas", "status": st}, {"test": "etapa:build", "status": "FAIL"}]}}))
            self.assertEqual(cola.fallos_comunes("p"), {"t.T.test_ac08_balas": ["a", "b", "c"]})
            self.assertEqual(cola.fallos_comunes("p", minimo=4), {})


class CapturasVisual(unittest.TestCase):
    def test_sin_script_no_hace_nada(self):
        c = carril.Carril.__new__(carril.Carril)
        c.p = mock.Mock(cfg={}, capturas="screenshots")
        with tempfile.TemporaryDirectory() as d, mock.patch.object(carril, "powershell") as ps:
            c.capturas_visual(Path(d))
            ps.assert_not_called()


class Harness(unittest.TestCase):
    """Piloto Harness² (9 dic): rutas "<método>__h-<etiqueta>" y ranuras de texto del harness candidato."""

    def test_alias_conserva_configuracion(self):
        comun.registrar_alias("spec-openai__h-x1")
        self.assertEqual(comun.base("spec-openai__h-x1"), "spec")
        self.assertEqual(comun.ARQUITECTO["spec-openai__h-x1"], comun.ARQUITECTO["spec-openai"])
        self.assertEqual(comun.CLIENTE["spec-openai__h-x1"], "copilot")
        self.assertEqual(comun.etiqueta_harness("spec-openai__h-x1"), "x1")
        self.assertEqual(comun.etiqueta_harness("spec-openai"), "")

    def test_ranuras_llegan_al_encargo(self):
        pr = TemaFijo().producto({"gate": "npm run build"})
        pr.idioma_ui = "español"
        base = carril.encargo(pr, "spec")
        with mock.patch.object(carril, "cargar_harness", return_value={
                "lecciones": "LECCION-NUEVA", "encargo_extra": "EXTRA-ENCARGO"}):
            texto = carril.encargo(pr, "spec")
        self.assertIn("LECCION-NUEVA", texto)
        self.assertIn("EXTRA-ENCARGO", texto)
        self.assertNotIn(carril.LECCIONES, texto)
        self.assertIn(carril.LECCIONES, base)



class VigiaAvance(unittest.TestCase):
    """9 dic: powershell colgado 75 min sin aviso. El vigía debe alertar por carril quieto y por Windows mudo."""

    def setUp(self):
        import tempfile
        import vigia
        self.vigia_mod = vigia
        self.tmp = Path(tempfile.mkdtemp())
        self.viejo = vigia.PILOTOS
        vigia.PILOTOS = self.tmp
        (self.tmp / "p" / "logs").mkdir(parents=True)
        self.log = self.tmp / "p" / "logs" / "m.log"
        self.log.write_text("x")
        self.notas = []

    def tearDown(self):
        self.vigia_mod.PILOTOS = self.viejo

    def nuevo(self, sonda=lambda: True):
        return self.vigia_mod.Vigia("p", self.tmp / "p" / "logs" / "cola.log", lambda r, t: self.notas.append(t),
                                    lambda t: None, lambda: {"m": 0}, sin_avance_min=20, win_cada_min=10, sonda_windows=sonda)

    def test_carril_quieto_alerta_una_vez_y_se_rearma(self):
        v = self.nuevo()
        t = self.log.stat().st_mtime
        v.revisar(ahora=t + 10 * 60)
        self.assertEqual(v.alertas, [])
        v.revisar(ahora=t + 21 * 60)
        v.revisar(ahora=t + 22 * 60)
        self.assertEqual(len([a for a in v.alertas if a.startswith("SIN AVANCE")]), 1)
        self.assertTrue(any(n.startswith("ALERTA SIN AVANCE: m") for n in self.notas))
        self.assertIn("SIN AVANCE", (self.tmp / "p" / "logs" / "ALERTAS.log").read_text(encoding="utf-8"))
        import os
        os.utime(self.log, (t + 30 * 60, t + 30 * 60))
        v.revisar(ahora=t + 31 * 60)
        v.revisar(ahora=t + 51 * 60)
        self.assertEqual(len([a for a in v.alertas if a.startswith("SIN AVANCE")]), 2, "se rearma al volver a moverse")

    def test_windows_mudo_alerta(self):
        v = self.nuevo(sonda=lambda: False)
        v.revisar(ahora=self.log.stat().st_mtime + 60)
        self.assertTrue(any(a.startswith("WINDOWS NO RESPONDE") for a in v.alertas))

if __name__ == "__main__":
    unittest.main()
