"""PRD 03 v2 · criterios AC03-AC09, observables en Chromium (ver ACEPTACION.md)."""
import json
from pathlib import Path
import re
import tempfile
from urllib.parse import parse_qs, urlparse

from apoyo import DIST, EVIDENCIA, Caso, png_dimensiones
from modelo import (COMPRESION, INSTANTES, INVALIDO, bundle_prueba, invalidos, ordenar, reloj, replay_prueba,
                    usd_txt, vista)

TITULO = "AI Factory Mission Control | Cómo trabaja cada fábrica"
CAPTURA_TEXTOS = """(() => { window.__textos = []; const P = CanvasRenderingContext2D.prototype;
  for (const n of ['fillText', 'strokeText']) { const f = P[n];
    P[n] = function (t, ...r) { if (this.canvas && this.canvas.width === 1080 && this.canvas.height === 1080)
      window.__textos.push(String(t)); return f.call(this, t, ...r); }; } })();"""
DROP_JS = """(texto) => { const dt = new DataTransfer();
  dt.items.add(new File([texto], 'replay.json', {type: 'application/json'}));
  const punto = () => document.elementFromPoint(innerWidth / 2, innerHeight / 2) || document.body;
  const ev = (el, tipo) => el.dispatchEvent(new DragEvent(tipo, {bubbles: true, cancelable: true, dataTransfer: dt,
                                                                    clientX: innerWidth / 2, clientY: innerHeight / 2}));
  ev(punto(), 'dragenter'); ev(punto(), 'dragover');
  return new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(() => {
    const d = punto(); ev(d, 'dragover'); ev(d, 'drop'); ok(); }))); }"""
# texto de cada etapa dentro de su caja (SVG o HTML): el PRD prohíbe recortar etiquetas
ETAPAS_DENTRO_JS = """() => [...document.querySelectorAll('[data-testid^="etapa-"]')].flatMap(el => {
  const caja = el.getBoundingClientRect(), malos = [];
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) { if (!n.textContent.trim() || /^[\\d\\s]+$/.test(n.textContent)) continue;
    const r = document.createRange(); r.selectNodeContents(n); const q = r.getBoundingClientRect();
    if (q.width && (q.left < caja.left - 1 || q.right > caja.right + 1 || q.right > innerWidth + 1 || q.left < -1))
      malos.push(el.dataset.testid + ': ' + n.textContent.trim()); }
  return malos; })"""


def numero(t):
    m = re.search(r"-?\d+(?:[.,]\d+)?", t or "")
    return float(m.group(0).replace(",", ".")) if m else None


def js_num(x):
    """String(n) de JS para los números del PRD: 6.0 -> '6', 7.4 -> '7.4'."""
    return str(int(x)) if float(x) == int(x) else repr(float(x))


def plano(t):
    return re.sub(r"\s+", "", t or "").lower()


def abc_t():
    return "abc"


def real():
    return json.loads((DIST / "replays.json").read_text(encoding="utf-8"))


class Base(Caso):
    def tiempo(self):
        return int(float(self.tid("scrubber").input_value()))

    def scrub(self, t):
        self.tid("scrubber").evaluate(
            "(el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, String(v));"
            " el.dispatchEvent(new Event('input', {bubbles: true})); el.dispatchEvent(new Event('change', {bubbles: true})); }", t)
        self.page.wait_for_timeout(150)
        self.assertEqual(self.tiempo(), t, f"el scrubber no quedó en {t}")

    def pausar(self):
        if self.tid("btn-play").get_attribute("data-estado") == "playing":
            self.tid("btn-play").click()
        self.page.wait_for_timeout(100)
        self.assertEqual(self.tid("btn-play").get_attribute("data-estado"), "paused")

    def cargar(self, datos, via="input"):
        texto = datos if isinstance(datos, str) else json.dumps(datos, ensure_ascii=False)
        if via == "input":
            with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False, encoding="utf-8") as f:
                f.write(texto)
            self.tid("input-json").set_input_files(f.name)
        else:
            self.page.evaluate(DROP_JS, texto)
        self.page.wait_for_timeout(400)

    def abrir(self, **q):
        self.page.goto(self.url + "?" + "&".join(f"{k}={v}" for k, v in q.items()))
        self.page.wait_for_load_state("networkidle")
        self.page.wait_for_timeout(400)

    def comprobar_fabrica(self, r, t):
        s = vista(r, t)
        ctx = f"{r['factory']['id']} t={t}"
        for st in r["factory"]["etapas"]:
            el = self.tid(f"etapa-{st['id']}")
            self.assertEqual(el.get_attribute("data-estado"), s["estados"][st["id"]], f"etapa {st['id']} {ctx}")
            self.assertEqual(int(el.get_attribute("data-cuenta")), s["cuentas"][st["id"]], f"cuenta {st['id']} {ctx}")
        for tid, v in (("kpi-tokens", s["tokens"]), ("kpi-archivos", s["archivos"]), ("kpi-reparaciones", s["reparaciones"]),
                       ("kpi-fallos", s["fallos"]), ("kpi-rechazos", s["rechazos"])):
            self.assertEqual(int(float(self.tid(tid).get_attribute("data-valor"))), v, f"{tid} {ctx}")
        self.assertAlmostEqual(float(self.tid("kpi-usd").get_attribute("data-valor")), s["usd"], delta=0.0051,
                               msg=f"kpi-usd {ctx}")
        u = s["ultimo"] or {}
        for tid, campo in (("paso-resumen", "summary"), ("paso-actor", "actor"), ("paso-archivo", "filePath"),
                           ("paso-comando", "command")):
            self.assertEqual(self.tid(tid).text_content().strip(), (u.get(campo) or "").strip(), f"{tid} {ctx}")
        ids = self.tid("log-eventos").get_by_test_id("evento").evaluate_all("l => l.map(e => e.dataset.eventoId)")
        self.assertEqual(ids, s["log"], f"log {ctx}")
        self.assertEqual(self.tid("resultado").text_content().strip(),
                         "Aceptada" if r["resultado"]["aceptada"] else "No aceptada")

    def comprobar_todas(self, rs, t):
        orden = [r["factory"]["id"] for r in ordenar(rs)]
        vistos = self.tid("vista-todas").locator('[data-testid^="carril-"]').evaluate_all(
            "l => l.map(e => e.dataset.testid.slice(7))")
        self.assertEqual(vistos, orden, "orden de carriles (§4.3)")
        for r in rs:
            s = vista(r, t)
            c = self.tid(f"carril-{r['factory']['id']}")
            ctx = f"carril {r['factory']['id']} t={t}"
            self.assertEqual(c.get_attribute("data-etapa") or "", s["activa"] or "", ctx)
            self.assertEqual(int(c.get_attribute("data-progreso")), s["progreso"], ctx)
            self.assertEqual(c.get_attribute("data-terminada"), "true" if s["terminada"] else "false", ctx)


class Control(Base):
    # AC03 ------------------------------------------------------------------------------------------------------
    def test_ac03_arranque_automatico_todas_a_2x(self):
        self.assertEqual(self.page.title(), TITULO)
        rs = real()
        ultimo = sorted({r["prd"]["id"] for r in rs})[-1]
        self.assertEqual(self.tid("select-prd").input_value(), ultimo, "arranca en el último PRD (§4.4)")
        self.assertEqual(self.tid("select-fabrica").input_value(), "todas")
        self.assertEqual(self.tid("vista-todas").count(), 1)
        self.assertEqual(self.tid("btn-play").get_attribute("data-estado"), "playing", "no arranca en play")
        self.assertEqual(self.tid("velocidad-2").get_attribute("aria-pressed"), "true", "no arranca a 2x")
        t0 = self.tiempo()
        self.page.wait_for_timeout(2000)
        avance = self.tiempo() - t0
        self.assertAlmostEqual(avance, 2000 * COMPRESION * 2, delta=2000 * COMPRESION * 2 * 0.35,
                               msg="a 2x, 2 s reales deben ser ~240 s de réplica (§4.1)")
        del_prd = [r for r in rs if r["prd"]["id"] == ultimo]
        self.assertEqual(int(self.tid("scrubber").get_attribute("max")), max(r["totalDurationMs"] for r in del_prd),
                         "en 'todas' durationMs es el máximo del PRD")

    # AC04 ------------------------------------------------------------------------------------------------------
    def test_ac04_vista_fabrica_estado_exacto(self):
        r = replay_prueba()
        self.cargar(r)
        self.assertEqual(self.tid("select-prd").input_value(), "zz-prueba")
        self.assertEqual(self.tid("select-fabrica").input_value(), "alfa")
        self.assertEqual(self.tid("vista-fabrica").count(), 1)
        self.pausar()
        for st in r["factory"]["etapas"]:
            self.assertIn(plano(st["label"]), plano(self.tid(f"etapa-{st['id']}").text_content()), "etiqueta completa de la etapa")
        for t in INSTANTES:
            self.scrub(t)
            self.comprobar_fabrica(r, t)

    def test_ac04_enlace_fija_el_estado_con_datos_reales(self):
        rs = real()
        for r in [x for x in rs if x["prd"]["id"] == "03-mission-control" and x["factory"]["id"] in ("bmad", "mini-swe")]:
            for frac in (0.15, 0.6):
                t = int(r["totalDurationMs"] * frac)
                self.abrir(prd=r["prd"]["id"], fabrica=r["factory"]["id"], t=t, play=0)
                self.assertEqual(self.tid("btn-play").get_attribute("data-estado"), "paused", "play=0 arranca en pausa")
                self.assertEqual(self.tiempo(), t)
                self.comprobar_fabrica(r, t)

    # AC05 ------------------------------------------------------------------------------------------------------
    def test_ac05_play_pausa_velocidades_reloj_y_fin(self):
        r = replay_prueba()
        self.cargar(r)
        self.assertEqual(self.tid("btn-play").get_attribute("data-estado"), "playing", "cargar arranca en play")
        for v, ms in ((1, 800), (5, 600), (10, 400)):
            self.tid(f"velocidad-{v}").click()
            self.assertEqual(self.tid(f"velocidad-{v}").get_attribute("aria-pressed"), "true")
            for otra in (1, 2, 5, 10):
                if otra != v:
                    self.assertEqual(self.tid(f"velocidad-{otra}").get_attribute("aria-pressed"), "false")
            self.pausar()
            self.scrub(0)
            self.tid("btn-play").click()
            t0 = self.tiempo()
            self.page.wait_for_timeout(ms)
            dt = self.tiempo() - t0
            esperado = ms * COMPRESION * v
            self.assertAlmostEqual(dt, esperado, delta=max(8000, esperado * 0.45), msg=f"avance a {v}x")
        self.pausar()
        self.scrub(123456)
        t = self.tiempo()
        self.page.wait_for_timeout(500)
        self.assertEqual(self.tiempo(), t, "en pausa el tiempo no avanza")
        self.assertEqual(self.tid("reloj").text_content().strip(), reloj(123456))
        self.scrub(r["totalDurationMs"] - 2000)
        self.tid("velocidad-10").click()
        self.tid("btn-play").click()
        self.page.wait_for_timeout(1200)
        self.assertEqual(self.tid("btn-play").get_attribute("data-estado"), "paused", "al llegar al final se detiene")
        self.assertEqual(self.tiempo(), r["totalDurationMs"])
        self.comprobar_fabrica(r, r["totalDurationMs"])
        self.tid("btn-play").click()
        self.page.wait_for_timeout(150)
        self.assertLess(self.tiempo(), r["totalDurationMs"] * 0.5, "play al final vuelve a 0")
        self.tid("select-fabrica").select_option("todas")
        self.page.wait_for_timeout(200)
        self.assertEqual(self.tid("btn-play").get_attribute("data-estado"), "playing", "cambiar de vista arranca en play")
        self.assertLess(self.tiempo(), 0.6 * r["totalDurationMs"], "cambiar de vista vuelve a 0")

    def test_ac05_copiar_enlace(self):
        self.abrir(prd="02-simulador-caos", fabrica="ralph", t=90000, play=0)
        self.tid("copiar-enlace").click()
        self.page.wait_for_timeout(200)
        q = parse_qs(urlparse(self.page.evaluate("() => navigator.clipboard.readText()")).query)
        self.assertEqual({k: v[0] for k, v in q.items()}, {"prd": "02-simulador-caos", "fabrica": "ralph", "t": "90000", "play": "0"})

    def test_ac05_parametros_de_url_invalidos_y_cambio_de_prd(self):
        rs = real()
        ultimo = sorted({r["prd"]["id"] for r in rs})[-1]
        self.abrir(prd="no-existe", fabrica="dark", t=5000, play=0)
        self.assertEqual((self.tid("select-prd").input_value(), self.tid("select-fabrica").input_value()), (ultimo, "todas"),
                         "prd inexistente: selección por defecto")
        self.assertEqual(self.tid("btn-play").get_attribute("data-estado"), "playing")
        larga = max((r for r in rs if r["prd"]["id"] == "01-sobrevive-comite"), key=lambda r: r["totalDurationMs"])
        self.abrir(prd="01-sobrevive-comite", fabrica=larga["factory"]["id"], t=99999999999, play=0)
        self.assertEqual(self.tiempo(), larga["totalDurationMs"], "t se acota a durationMs")
        self.abrir(prd="01-sobrevive-comite", fabrica=larga["factory"]["id"], t=7507000, play=0)
        self.assertEqual(self.tid("reloj").text_content().strip(), "125:07", "reloj con más de 59 minutos")
        self.abrir(prd="01-sobrevive-comite", fabrica="no-existe", t=60000, play=0)
        self.assertEqual(self.tid("select-fabrica").input_value(), "todas", "fábrica inexistente: todas")
        self.assertEqual(self.tiempo(), 60000)
        self.abrir(prd="01-sobrevive-comite", fabrica="todas", t=abc_t(), play=1)
        self.assertEqual(self.tid("btn-play").get_attribute("data-estado"), "playing")
        self.pausar()
        self.tid("select-prd").select_option("02-simulador-caos")
        self.page.wait_for_timeout(200)
        self.assertEqual(self.tid("select-fabrica").input_value(), "todas", "cambiar de PRD selecciona todas")
        self.assertEqual(self.tid("btn-play").get_attribute("data-estado"), "playing", "cambiar de PRD arranca en play")
        self.assertLess(self.tiempo(), 600000, "cambiar de PRD vuelve a 0")

    # AC06 ------------------------------------------------------------------------------------------------------
    def test_ac06_vista_todas_tiempo_absoluto_y_tabla(self):
        rs = bundle_prueba()
        self.cargar(rs)
        self.assertEqual(self.tid("select-prd").input_value(), "zz-prueba")
        self.assertEqual(self.tid("select-fabrica").input_value(), "todas")
        self.pausar()
        self.assertEqual(int(self.tid("scrubber").get_attribute("max")), 900000, "durationMs = máximo del PRD")
        for t in (0, 30000, 260000, 479999, 480000, 600000, 899999, 900000):
            self.scrub(t)
            self.comprobar_todas(rs, t)
        for r in rs:
            fila = self.tid(f"fila-{r['factory']['id']}")
            res = r["resultado"]
            celdas = {c: fila.locator(f'[data-col="{c}"]').text_content().strip() for c in
                      ("minutos", "tokens", "usd", "curva", "rechazos", "resultado")}
            self.assertEqual(numero(celdas["minutos"]), res["minutos"], "minutos")
            self.assertEqual(int(re.sub(r"[^\d]", "", celdas["tokens"])), res["tokens"], "tokens")
            if res["usd"] is None:
                self.assertEqual(celdas["usd"], "sin precio")
            else:
                self.assertAlmostEqual(numero(celdas["usd"]), res["usd"], places=2, msg="usd")
            self.assertEqual(celdas["curva"], " → ".join(map(str, res["curva"])))
            self.assertEqual(int(celdas["rechazos"]), res["rechazosVisuales"])
            self.assertEqual(celdas["resultado"], "Aceptada" if res["aceptada"] else "No aceptada")
        self.tid("carril-mini-swe").click()
        self.page.wait_for_timeout(300)
        self.assertEqual(self.tid("select-fabrica").input_value(), "mini-swe", "clic en carril abre la fábrica")
        self.assertEqual(self.tid("vista-fabrica").count(), 1)
        self.assertEqual(self.tid("vista-todas").count(), 0)

    def test_ac06_vista_todas_con_datos_reales(self):
        rs = [r for r in real() if r["prd"]["id"] == "01-sobrevive-comite"]
        t = 1800000
        self.abrir(prd="01-sobrevive-comite", fabrica="todas", t=t, play=0)
        self.comprobar_todas(rs, t)

    # AC07 ------------------------------------------------------------------------------------------------------
    def test_ac07_json_invalido_muestra_alerta_y_no_cambia_nada(self):
        self.abrir(prd="03-mission-control", fabrica="spec", t=60000, play=0)
        antes = (self.tid("select-prd").input_value(), self.tid("select-fabrica").input_value(), self.tiempo())
        for nombre, dato in invalidos().items():
            self.cargar(dato)
            self.assertEqual(self.tid("alerta-json").count(), 1, f"{nombre}: falta la alerta")
            self.assertIn(INVALIDO, self.tid("alerta-json").text_content(), nombre)
            self.assertEqual((self.tid("select-prd").input_value(), self.tid("select-fabrica").input_value(), self.tiempo()),
                             antes, f"{nombre}: el estado cambió")
            self.assertNotIn("zz-prueba", self.tid("select-prd").evaluate("s => [...s.options].map(o => o.value)"), nombre)
        self.cargar(invalidos()["etapa-desconocida"], via="arrastre")
        self.assertEqual(self.tid("alerta-json").count(), 1, "arrastre inválido: falta la alerta")
        self.assertEqual(self.tid("select-fabrica").input_value(), antes[1])
        self.assertEqual(self.excepciones, [], "excepciones de página con JSON inválido")

    def test_ac07_cargar_por_arrastre_y_reemplazo(self):
        r = replay_prueba()
        self.cargar(r, via="arrastre")
        self.assertEqual(self.tid("select-fabrica").input_value(), "alfa", "el arrastre no cargó la réplica")
        r2 = replay_prueba(nombre="Alfa reemplazada")
        r2["resultado"]["aceptada"] = False
        self.cargar(r2)
        self.assertEqual(self.tid("resultado").text_content().strip(), "No aceptada", "misma clave reemplaza la réplica")
        opciones = self.tid("select-fabrica").evaluate("s => [...s.options].map(o => o.value)")
        self.assertEqual(opciones.count("alfa"), 1)

    # AC08 ------------------------------------------------------------------------------------------------------
    def test_ac08_recibo_png(self):
        self.ctx.add_init_script(CAPTURA_TEXTOS)
        self.recargar()
        r = real()
        rb = next(x for x in r if x["prd"]["id"] == "03-mission-control" and x["factory"]["id"] == "bmad")
        self.abrir(prd="03-mission-control", fabrica="bmad", t=1000, play=0)
        nombre, data = self.descargar("descargar-recibo")
        self.assertEqual(nombre, "factory-replay-03-mission-control-bmad.png")
        self.assertEqual(png_dimensiones(data), (1080, 1080))
        todos = plano(" ".join(self.page.evaluate("() => window.__textos")))
        res = rb["resultado"]
        for v in ("AI FACTORY MISSION CONTROL", rb["prd"]["nombre"], rb["factory"]["nombre"],
                  f"{rb['factory']['cliente']} · {rb['factory']['modelo']}", f"{js_num(res['minutos'])} min",
                  "sin precio" if res["usd"] is None else f"USD {res['usd']:.2f}",
                  "Curva " + " → ".join(map(str, res["curva"])), "Aceptada" if res["aceptada"] else "No aceptada"):
            self.assertIn(plano(v), todos, f"el recibo no dibuja '{v}'")
        self.assertIn(f"{res['tokens']}tokens", re.sub(r"[.,   ]", "", todos), "tokens en el recibo")
        self.page.evaluate("() => { window.__textos = []; }")
        self.tid("select-fabrica").select_option("todas")
        nombre, data = self.descargar("descargar-recibo")
        self.assertEqual(nombre, "factory-replay-03-mission-control-todas.png")
        self.assertEqual(png_dimensiones(data), (1080, 1080))
        todos = plano(" ".join(self.page.evaluate("() => window.__textos")))
        for x in (y for y in r if y["prd"]["id"] == "03-mission-control"):
            self.assertIn(plano(x["factory"]["nombre"]), todos)
            self.assertIn(plano(f"{js_num(x['resultado']['minutos'])} min"), todos)

    # AC09 ------------------------------------------------------------------------------------------------------
    def test_ac09_estetica_escritorio_y_sin_red(self):
        self.page.wait_for_timeout(1000)
        self.assertEqual(round(self.tid("barra-superior").bounding_box()["height"]), 64, "barra de 64 px en escritorio")
        fondos = self.page.evaluate("() => [document.documentElement, document.body, document.getElementById('root'),"
                                    " document.getElementById('root')?.firstElementChild].filter(Boolean)"
                                    ".map(e => getComputedStyle(e).backgroundColor)")
        self.assertIn("rgb(5, 5, 7)", fondos, "fondo #050507")
        self.assertLessEqual(self.page.evaluate("() => document.documentElement.scrollWidth"), 1440)
        self.assertEqual(self.controles_fuera(), [], "controles fuera o superpuestos en escritorio")
        self.page.screenshot(path=str(EVIDENCIA / "escritorio-todas.png"), full_page=True)
        self.abrir(prd="03-mission-control", fabrica="openspec", t=420000, play=0)
        self.assertEqual(self.page.evaluate(ETAPAS_DENTRO_JS), [], "etiquetas de etapa recortadas")
        self.page.screenshot(path=str(EVIDENCIA / "escritorio-fabrica.png"), full_page=True)
        self.assertEqual(self.externas, [], "solicitudes externas")
        errores = [e for e in self.errores if "Failed to load resource" not in e or "404" not in e]
        self.assertEqual(errores, [], "errores de consola")


class Movil(Base):
    ancho, alto = 390, 844
    tactil = True

    def test_ac09_plegado_movil(self):
        self.page.wait_for_timeout(1000)
        for nombre, q in (("todas", dict(prd="03-mission-control", fabrica="todas", t=600000, play=0)),
                          ("fabrica", dict(prd="03-mission-control", fabrica="cc-sdd", t=600000, play=0))):
            self.abrir(**q)
            self.assertLessEqual(self.page.evaluate("() => document.documentElement.scrollWidth"), 390, f"desborde en móvil ({nombre})")
            self.assertEqual(self.controles_fuera(), [], f"plegado móvil §5.2 ({nombre})")
            for t in ("btn-play", "scrubber", "select-prd", "select-fabrica", "cargar-json", "copiar-enlace", "descargar-recibo"):
                self.assertTrue(self.tid(t).is_visible(), f"{t} no visible en móvil ({nombre})")
            if nombre == "fabrica":
                self.assertEqual(self.page.evaluate(ETAPAS_DENTRO_JS), [], "etiquetas de etapa recortadas en móvil")
            self.page.screenshot(path=str(EVIDENCIA / f"movil-{nombre}.png"), full_page=True)
