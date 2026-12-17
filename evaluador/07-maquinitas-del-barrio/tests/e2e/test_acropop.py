"""AC06 · PRD 07 §5.2, §5.5; AC-08, AC-09: ACRO-POP.

Cubre, con ?manual=1, paso() y las fixtures del contrato: apogeo del rebote con la lona centrada entre 150 y 190 px;
vy de rebote −(420 + 5·min(oleada − 1, 4)) en las oleadas 1, 3 y 4 y vx = ±20 al caer en el centro; vx = 170·off fuera del
centro; ancho de lona 48/40/32 por oleada; lona a 280 px/s con teclas; globos que suben a 18 + 3·(oleada − 1) px/s (tope
45); racha ×1..×8 con tope y reinicio al tocar la lona; combo de color +50; globo pesado de 2 impactos (30 × racha);
escape que resta 1 de público; público en 0 que cuesta una vida y vuelve a 10; cuota 12 + 4·(oleada − 1) que cierra la
oleada con +100 × vidas, borra los globos y deja al acróbata en la lona; vidas extra a 5000 y 15 000 (sin pasar de 5);
60 s con seguidor guionado con puntaje > 0 y deterministas; 2J por turnos: al perder una vida pasa el turno si al otro le
quedan, el que queda solo juega todos los turnos, fin solo con ambos en 0 en los dos órdenes, el globo sigue subiendo en
el cambio de turno y resultados al terminar."""
from base07 import Base, fn

LISTO_AP_JS = fn("""for (let i = 0; i < 400; i++) { const e = E(); if (e.fase === 'jugando') return i;
    if (e.fase === 'esperando' && i % 3 === 0) tap(e.turno || 1, 'A'); tick(); } return -1;""")
# revienta globos con la fixture 'globo' (uno tras otro, sin tocar la lona) y devuelve el puntaje que suma cada uno
GLOBOS_JS = fn("""const out = [];
  for (const [x, y, color, pesado] of arg.globos) { const e0 = E(); const n = e0.turno || 1; const ids = new Set(e0.globos.map(g => g.id));
    J().fixture('globo', x, y, color, !!pesado); tick();
    const g = E().globos.find(q => !ids.has(q.id)); let impacto1 = null;
    let t = -1; for (let k = 1; k <= arg.max; k++) { const e = E();
      if (g && impacto1 === null) { const q = e.globos.find(z => z.id === g.id); if (q && q.impactos === 1) impacto1 = {k, puntaje: e.puntaje[n - 1]}; }
      if (e.reventados > e0.reventados || e.oleada !== e0.oleada) { t = k; break; } tick(); }  // cerrar la oleada pone reventados en 0
    const e2 = E(); out.push({t, d: e2.puntaje[n - 1] - e0.puntaje[n - 1], racha: e2.racha, rev: e2.reventados - e0.reventados,
      nuevo: g || null, impacto1, p0: e0.puntaje[n - 1], vidas: e2.vidas.slice(), oleada: e2.oleada}); }
  return out;""")
# deja que el acróbata caiga y rebote en la lona, que sigue al acróbata con las teclas del jugador activo
REBOTAR_JS = fn("""const n = E().turno || 1; let prev = E().acrobata.vy, t = -1;
  for (let k = 0; k < 400; k++) { const e = E(); const dx = e.acrobata.x - e.lona.x;
    ent(n, 'izquierda', dx < -2); ent(n, 'derecha', dx > 2); tick(); const a = E().acrobata;
    if (prev > 0 && a.vy < 0) { t = k; break; } prev = a.vy; }
  ent(n, 'izquierda', false); ent(n, 'derecha', false); tick(); return {t, e: E()};""")
# lanzarCentro: mide el primer rebote en la lona (vy, vx, y) y el apogeo que sigue; arg.mover = ticks de lona antes
LANZAR_JS = fn("""J().fixture('lanzarCentro'); tick(); const e0 = E(); const n = e0.turno || 1;
  if (arg.mover) { ent(n, 'derecha', true); tick(arg.mover); ent(n, 'derecha', false); }
  let prev = E().acrobata, reb = null, antes = null;
  for (let k = 0; k < 300 && !reb; k++) { tick(); const e = E(); const a = e.acrobata;
    if (prev.vy > 0 && a.vy < 0) reb = {a: C(a), lona: C(e.lona), k}; else antes = {a: C(a), lona: C(e.lona)}; prev = a; }
  if (!reb) return {error: 'sin rebote', e: E(), e0};
  let ymin = reb.a.y, k2 = 0; while (k2 < 200) { tick(); k2++; const a = E().acrobata; ymin = Math.min(ymin, a.y); if (a.vy >= 0) break; }
  return {e0, reb, antes, ymin, k2};""")
CAER_JS = fn("""// el jugador activo pierde una vida cayendo al piso: se lanza desde el centro y la lona se aparta
  const e0 = E(); const n = e0.turno || 1; const v0 = e0.vidas[0] + e0.vidas[1];
  J().fixture('lanzarCentro'); tick(); const dir = E().lona.x > 160 ? 'izquierda' : 'derecha';
  ent(n, dir, true); const t = hasta(() => { const e = E(); return e.vidas[0] + e.vidas[1] < v0 || e.fase === 'fin'; }, 900);
  ent(n, dir, false); tick();
  const t2 = hasta(() => ['esperando', 'jugando', 'fin'].includes(E().fase), 600);
  const e = E(); return {t, t2, n, antes: e0.vidas, despues: e.vidas, turno: e.turno, fase: e.fase, globos0: e0.globos, puntaje: e.puntaje};""")
# sigue 1 s a un globo recién nacido lejos del acróbata (para que no lo reviente)
GLOBO_SUBE_JS = fn("""const ids = new Set(E().globos.map(g => g.id));
  const nuevo = () => { const e = E(); return e.globos.find(g => !ids.has(g.id) && Math.abs(g.x - e.acrobata.x) > 40 && g.y > 200); };
  const t = hasta(() => !!nuevo(), 400); const g = nuevo(); if (!g) return {t};
  const ys = []; for (let k = 0; k < 61; k++) { const q = E().globos.find(z => z.id === g.id); ys.push(q ? q.y : null); tick(); }
  return {t, g, ys};""")
LONA_TECLAS_JS = fn("""const n = E().turno || 1; const x0 = E().lona.x; const dir = x0 > 160 ? 'izquierda' : 'derecha';
  ent(n, dir, true); const xs = []; for (let k = 1; k <= 16; k++) { tick(); xs.push(E().lona.x); } ent(n, dir, false); tick();
  return {x0, xs, dir};""")


class AcroPop(Base):
    def setUp(self):
        super().setUp()
        self.abrir_app(seed=31)

    def nuevo(self, modo="1J", lanzar=True):
        self.menu()
        self.abrir_cart("acropop", modo)
        if lanzar:
            self.assertGreaterEqual(self.js(LISTO_AP_JS), 0, f"ACRO-POP llega a 'jugando' tras A: {self.ej()['fase']}")
        return self.ej()

    def globos(self, lista, maximo=40):
        r = self.js(GLOBOS_JS, {"globos": lista, "max": maximo})
        for i, g in enumerate(r):
            self.assertGreaterEqual(g["t"], 0, f"globo {i + 1} {lista[i]}: el acróbata lo revienta: {g}")
        return r

    def test_ac06_estado_inicial(self):
        e = self.nuevo(lanzar=False)
        self.assertIn(e["fase"], ("esperando", "jugando"))
        self.assertEqual((e["oleada"], e["cuota"], e["reventados"], e["publico"]), (1, 12, 0, 10),
                         "oleada 1 con cuota 12 y público 10")
        self.assertEqual(e["vidas"][0], 3, "3 vidas")
        self.assertEqual(e["lona"]["ancho"], 48, "lona de 48 en las oleadas 1-3")
        self.assertEqual(e["puntaje"][0], 0)
        e = self.nuevo("2J", lanzar=False)
        self.assertEqual((e["vidas"], e["turno"]), ([3, 3], 1), "2J: 3 vidas cada uno y empieza J1")

    def test_ac06_apogeo_del_rebote_con_lona_centrada(self):
        self.nuevo(lanzar=False)
        r = self.js(LANZAR_JS, {})
        self.assertNotIn("error", r, str(r))
        lona, a = r["reb"]["lona"], r["e0"]["acrobata"]
        self.assertTrue(abs(a["x"] - lona["x"]) < 2 or abs(a["x"] - (lona["x"] + lona["ancho"] / 2)) < 2,
                        f"lanzarCentro deja al acróbata sobre el centro de la lona: {a} {lona}")
        apogeo = r["reb"]["a"]["y"] - r["ymin"]
        self.assertTrue(150 <= apogeo <= 190, f"apogeo del rebote entre 150 y 190 px sobre la lona: {apogeo:.1f}")
        vy = r["reb"]["a"]["vy"]
        self.assertTrue(-421 <= vy <= -420 + 520 / 60 + 1, f"rebote en la oleada 1: vy = −420 (más un tick de gravedad): {vy}")
        self.assertAlmostEqual(abs(r["reb"]["a"]["vx"]), 20, delta=0.5, msg="al caer en el centro con vx ≈ 0 sale con vx = ±20")

    def test_ac06_rebote_por_oleada_y_ancho_de_lona(self):
        for oleada, ancho, vy in ((3, 48, -430), (4, 40, -435)):
            self.nuevo(lanzar=False)
            self.js(fn("J().fixture('oleada', arg); tick(2); return E();"), oleada)
            self.hasta_fase(["esperando", "jugando"], 300)
            e = self.ej()
            self.assertEqual((e["oleada"], e["lona"]["ancho"]), (oleada, ancho), f"oleada {oleada}: lona de {ancho}")
            r = self.js(LANZAR_JS, {})
            self.assertNotIn("error", r, str(r))
            v = r["reb"]["a"]["vy"]
            self.assertTrue(vy - 1 <= v <= vy + 520 / 60 + 1, f"oleada {oleada}: rebote con vy = {vy}: {v}")
        for oleada, ancho in ((6, 40), (7, 32), (9, 32)):
            self.nuevo(lanzar=False)
            self.js(fn("J().fixture('oleada', arg); tick(2); return E();"), oleada)
            self.assertEqual(self.ej()["lona"]["ancho"], ancho, f"oleada {oleada}: lona de {ancho}")

    def test_ac06_rebote_fuera_del_centro(self):
        self.nuevo(lanzar=False)
        r = self.js(LANZAR_JS, {"mover": 3})
        self.assertNotIn("error", r, str(r))
        a, lona = r["antes"]["a"], r["antes"]["lona"]
        centro = lona["x"] if abs(r["e0"]["acrobata"]["x"] - r["e0"]["lona"]["x"]) < 2 else lona["x"] + lona["ancho"] / 2
        off = max(-1, min(1, (a["x"] - centro) / (lona["ancho"] / 2)))
        self.assertGreater(abs(off), 0.08, f"la lona se apartó del centro: off={off:.2f}")
        esperado = max(-220, min(220, 0.35 * a["vx"] + 170 * off))
        self.assertAlmostEqual(r["reb"]["a"]["vx"], esperado, delta=4,
                               msg=f"vx = clamp(0,35·vx + 170·off, ±220) con off={off:.3f}: {r['reb']['a']['vx']}")

    def test_ac06_lona_con_teclas_a_280_px_s(self):
        self.nuevo(lanzar=False)
        r = self.js(LONA_TECLAS_JS)
        xs = r["xs"]
        self.assertAlmostEqual(abs(xs[14] - xs[4]), 280 * 10 / 60, delta=2, msg=f"la lona se mueve a 280 px/s: {xs}")

    def test_ac06_globos_suben_segun_la_oleada(self):
        for oleada, v in ((1, 18), (4, 27), (10, 45), (12, 45)):
            self.nuevo(lanzar=False)
            if oleada > 1:
                self.js(fn("J().fixture('oleada', arg); tick(2); return true;"), oleada)
            self.assertGreaterEqual(self.js(LISTO_AP_JS), 0)
            r = self.js(GLOBO_SUBE_JS)
            self.assertGreaterEqual(r["t"], 0, f"oleada {oleada}: aparece un globo")
            ys = [y for y in r["ys"] if y is not None]
            self.assertEqual(len(ys), 61, f"oleada {oleada}: el globo sigue en pantalla 1 s")
            self.assertAlmostEqual(ys[0] - ys[60], v, delta=2, msg=f"oleada {oleada}: el globo sube a {v} px/s (tope 45)")
            self.assertTrue(24 - 7 <= r["g"]["x"] <= 296 + 7, f"nace en x ∈ [24, 296] (oscila ±6): {r['g']}")

    def test_ac06_racha_con_tope_8_y_reinicio_en_la_lona(self):
        self.nuevo()
        colores = ["rojo", "azul", "amarillo"]
        lista = [[60 + 22 * i, 100, colores[i % 3], False] for i in range(10)]
        r = self.globos(lista)
        self.assertEqual([g["d"] for g in r], [10, 20, 30, 40, 50, 60, 70, 80, 80, 80],
                         "globo 10 × racha; la racha sube 1 por globo y tope ×8 (sin repetir color 3 veces)")
        self.nuevo()
        r = self.globos([[150, 110, "rojo", False], [170, 110, "azul", False]])
        self.assertEqual([g["d"] for g in r], [10, 20])
        b = self.js(REBOTAR_JS)
        self.assertGreaterEqual(b["t"], 0, "el acróbata rebota en la lona")
        r = self.globos([[160, 110, "amarillo", False]])
        self.assertEqual(r[0]["d"], 10, "tocar la lona reinicia la racha")

    def test_ac06_combo_de_color(self):
        self.nuevo()
        r = self.globos([[120, 100, "rojo", False], [150, 100, "rojo", False], [180, 100, "rojo", False]])
        self.assertEqual([g["d"] for g in r], [10, 20, 30 + 50], "3 globos seguidos del mismo color sin tocar la lona: +50")
        self.nuevo()
        r = self.globos([[120, 100, "azul", False], [150, 100, "azul", False], [180, 100, "rojo", False]])
        self.assertEqual([g["d"] for g in r], [10, 20, 30], "sin combo si el tercero es de otro color")

    def test_ac06_globo_pesado_de_2_impactos(self):
        self.nuevo()
        r = self.globos([[160, 110, "azul", True]], maximo=200)
        g = r[0]
        self.assertIsNotNone(g["nuevo"], "la fixture agrega el globo")
        self.assertTrue(g["nuevo"]["pesado"], "el globo es pesado")
        self.assertIsNotNone(g["impacto1"], f"el primer impacto deja el globo con 1 impacto sin reventar: {g}")
        self.assertEqual(g["impacto1"]["puntaje"], g["p0"], "el primer impacto no da puntos")
        self.assertEqual(g["d"], 30, "el pesado revienta al segundo impacto y vale 30 × racha")

    def test_ac06_escape_resta_publico_y_publico_0_cuesta_vida(self):
        e = self.nuevo()
        self.assertEqual(e["publico"], 10)
        r = self.js(fn("""const p0 = E().publico; J().fixture('escape'); const t = hasta(() => E().publico !== p0, 90); tick(10);
          return {t, p0, p1: E().publico};"""))
        self.assertGreaterEqual(r["t"], 0, "el globo se escapa")
        self.assertEqual(r["p1"], 9, "un escape resta 1 de público")
        r = self.js(fn("""const v0 = E().vidas[0]; const serie = [];
          for (let i = 0; i < 9; i++) { const e = E(); if (e.fase === 'esperando') { tap(1, 'A'); tick(); }
            const p0 = E().publico; J().fixture('escape'); hasta(() => E().publico !== p0 || E().vidas[0] !== v0, 90); serie.push(C(E().publico)); }
          tick(2); return {v0, v1: E().vidas[0], publico: E().publico, serie};"""))
        self.assertEqual(r["v1"], r["v0"] - 1, f"con el público en 0 se pierde una vida: {r}")
        self.assertEqual(r["publico"], 10, "y la barra vuelve a 10")

    def test_ac06_cuota_cierra_la_oleada_con_bono(self):
        self.nuevo()
        r = self.js(fn("J().fixture('cuota', 1); tick(); const e = E(); return {cuota: e.cuota, reventados: e.reventados, ids: e.globos.map(g => g.id)};"))
        self.assertEqual(r["cuota"] - r["reventados"], 1, f"la fixture deja la oleada a 1 globo de su cuota: {r}")
        antes = self.ej()
        g = self.js(GLOBOS_JS, {"globos": [[160, 100, "rojo", False]], "max": 40})[0]
        self.assertGreaterEqual(g["t"], 0)
        ids_antes = set(r["ids"]) | ({g["nuevo"]["id"]} if g["nuevo"] else set())
        t = self.js(fn("return hasta(() => E().oleada === 2, 600);"))
        self.assertGreaterEqual(t, 0, "reventar la cuota cierra la oleada y empieza la 2")
        e = self.ej()
        self.assertFalse(ids_antes & {q["id"] for q in e["globos"]}, "los globos en pantalla desaparecen al cerrar la oleada")
        self.assertEqual((e["reventados"], e["cuota"], e["publico"]), (0, 16, 10), "oleada 2: cuota 16 y público 10")
        t2 = self.hasta_fase(["esperando", "jugando"], 600)
        self.assertGreaterEqual(t2, 0)
        e = self.ej()
        self.assertTrue(e["fase"] == "esperando" or e["acrobata"]["enLona"], f"la oleada 2 arranca con el acróbata en la lona: {e['fase']}")
        self.assertEqual(e["puntaje"][0] - antes["puntaje"][0], 10 + 100 * antes["vidas"][0], "globo (10) + 100 × vidas al cerrar la oleada")

    def test_ac06_vidas_extra_a_5000_y_15000(self):
        self.nuevo()
        self.js(fn("J().fixture('puntaje', 4990); tick(); return true;"))
        g = self.globos([[150, 100, "rojo", False]])[0]
        self.assertEqual(self.ej()["puntaje"][0], 5000)
        self.assertEqual(g["vidas"][0], 4, "vida extra al llegar a 5000")
        self.js(fn("J().fixture('puntaje', 14990); tick(); return true;"))
        self.globos([[170, 100, "azul", False]])
        e = self.ej()
        self.assertGreaterEqual(e["puntaje"][0], 15000)
        self.assertEqual(e["vidas"][0], 5, "vida extra al llegar a 15 000")
        self.js(fn("J().fixture('puntaje', 4990); tick(); return true;"))
        self.globos([[150, 100, "amarillo", False]])
        self.assertEqual(self.ej()["vidas"][0], 5, "máximo 5 vidas y sin repetir el umbral")

    def test_ac06_60_s_con_seguidor_guionado_deterministas(self):
        res = []
        for _ in range(2):
            self.recargar_app(seed=31)
            self.abrir_cart("acropop")
            res.append(self.guion("acropop", 1, 3600)["puntaje"])
        self.assertEqual(res[0], res[1], "misma semilla y entradas → mismo puntaje")
        self.assertGreater(res[0][0], 0, "60 s con seguidor guionado: puntaje > 0")
        self.recargar_app(seed=31)
        self.abrir_cart("acropop", "2J")
        r = self.guion("acropop", 2, 3600)
        self.assertIsNotNone(r["puntaje"])
        self.assertEqual(self.excepciones, [])


ANUNCIO_JS = "() => (document.querySelector('[data-testid=\"anuncio\"]') || {}).textContent || ''"


def anuncio(caso):
    import unicodedata
    t = unicodedata.normalize("NFD", caso.js(ANUNCIO_JS))
    return " ".join("".join(ch for ch in t if unicodedata.category(ch) != "Mn").upper().split())


class AcroPopResultados(Base):
    def setUp(self):
        super().setUp()
        self.abrir_app(seed=34)
        self.abrir_cart("acropop", "1J")

    def terminar(self, puntaje):
        from test_consola import FIN_JS
        self.js(fn("J().fixture('puntaje', arg); tick(); return true;"), puntaje)
        self.js(FIN_JS)
        final = self.ej()["puntaje"][0]
        self.assertGreaterEqual(self.hasta_pantalla(["resultados"], 900), 0, "fin → resultados")
        self.raf()
        return final, anuncio(self)

    def test_ac06_resultados_anuncian_puntaje_record_y_nuevo_record(self):
        p, texto = self.terminar(1234)
        self.assertIn(str(p), texto, f"el anuncio trae el puntaje: {texto!r}")
        self.assertIn("NUEVO RECORD", texto, "superar el récord (0) anuncia NUEVO RECORD")
        self.assertEqual(self.h()["records"]["acropop"], p)
        self.tecla("f")  # A repite
        self.assertGreaterEqual(self.hasta_fase(["esperando", "jugando"], 600), 0, "A repite el cartucho")
        p2, texto = self.terminar(10)
        self.assertLess(p2, p)
        self.assertNotIn("NUEVO RECORD", texto, f"sin superar el récord no hay NUEVO RECORD: {texto!r}")
        self.assertIn(str(p), texto, "el anuncio trae el récord vigente")


class AcroPop2J(Base):
    def setUp(self):
        super().setUp()
        self.abrir_app(seed=33)
        self.abrir_cart("acropop", "2J")

    def anuncio_2j(self, fin):
        p1, p2 = self.ej_puntaje_final
        self.raf()
        texto = anuncio(self)
        esperado = "GANA J1" if p1 > p2 else "GANA J2" if p2 > p1 else "EMPATE"
        self.assertIn(esperado, texto, f"resultados 2J anuncian el ganador ({p1} vs {p2}): {texto!r}")
        self.assertIn(str(p1), texto, "el anuncio trae el puntaje de J1")
        self.assertIn(str(p2), texto, "el anuncio trae el puntaje de J2")

    def caer(self, esperado_turno, ctx):
        r = self.js(CAER_JS)
        self.ej_puntaje_final = r.get("puntaje")
        self.assertGreaterEqual(r["t"], 0, f"{ctx}: el jugador {r['n']} cae y pierde una vida: {r}")
        self.assertEqual(sum(r["despues"]), sum(r["antes"]) - 1, f"{ctx}: se pierde exactamente una vida")
        if esperado_turno is None:
            self.assertEqual(r["fase"], "fin", f"{ctx}: con ambos en 0 la partida termina: {r}")
        else:
            self.assertNotEqual(r["fase"], "fin", f"{ctx}: la partida sigue mientras alguien tenga vidas: {r}")
            self.assertEqual(r["turno"], esperado_turno, f"{ctx}: turno tras perder la vida ({r['antes']} → {r['despues']})")
        return r

    def vida_extra(self, ctx):
        e0 = self.ej()
        n = e0["turno"]
        if e0["fase"] == "esperando":
            self.js(fn("tap(arg, 'A'); tick(2); return true;"), n)
        self.js(fn("J().fixture('puntaje', 4990 + (E().puntaje[E().turno - 1] >= 5000 ? 10000 : 0)); tick(); return true;"))
        g = self.js(GLOBOS_JS, {"globos": [[160, 100, "rojo", False]], "max": 40})[0]
        self.assertGreaterEqual(g["t"], 0)
        self.assertEqual(self.ej()["vidas"][n - 1], e0["vidas"][n - 1] + 1, f"{ctx}: vida extra para J{n}")
        self.assertEqual(self.ej()["turno"], n, "ganar una vida no cambia el turno")

    def test_ac06_2j_turnos_j1_llega_primero_a_0(self):
        self.assertEqual(self.ej()["turno"], 1, "empieza J1")
        self.caer(2, "J1 [3,3]→[2,3]")
        self.vida_extra("J2 gana una vida")  # [2,4]
        g = self.ej()["globos"]
        r = self.caer(1, "J2 [2,4]→[2,3]")
        vivos = [x for x in g if x["id"] in {q["id"] for q in self.ej()["globos"]}]
        if vivos:  # el globo que sube no se detiene durante el cambio de turno
            x = vivos[0]
            ahora = next(q for q in self.ej()["globos"] if q["id"] == x["id"])
            self.assertLess(ahora["y"], x["y"] - 1, "los globos siguen subiendo durante el cambio de turno")
        self.caer(2, "J1 [2,3]→[1,3]")
        self.caer(1, "J2 [1,3]→[1,2]")
        self.caer(2, "J1 [1,2]→[0,2]: J1 sin vidas")
        self.caer(2, "J2 [0,2]→[0,1]: J2 juega todos los turnos")
        fin = self.caer(None, "J2 [0,1]→[0,0]")
        self.assertGreaterEqual(self.hasta_pantalla(["resultados"], 900), 0, "fin → resultados")
        self.anuncio_2j(fin)
        self.assertIsNotNone(r)

    def test_ac06_2j_turnos_j2_llega_primero_a_0(self):
        self.vida_extra("J1 gana una vida")  # [4,3]
        self.vida_extra("J1 gana otra vida")  # [5,3]
        self.caer(2, "J1 [5,3]→[4,3]")
        self.caer(1, "J2 [4,3]→[4,2]")
        self.caer(2, "J1 [4,2]→[3,2]")
        self.caer(1, "J2 [3,2]→[3,1]")
        self.caer(2, "J1 [3,1]→[2,1]")
        self.caer(1, "J2 [2,1]→[2,0]: J2 sin vidas")
        self.caer(1, "J1 [2,0]→[1,0]: J1 juega todos los turnos")
        fin = self.caer(None, "J1 [1,0]→[0,0]")
        self.assertGreaterEqual(self.hasta_pantalla(["resultados"], 900), 0, "fin → resultados")
        self.anuncio_2j(fin)

    def test_ac06_2j_puntaje_y_racha_por_jugador(self):
        g = self.js(GLOBOS_JS, {"globos": [[150, 100, "rojo", False], [170, 100, "azul", False]], "max": 40})
        self.assertEqual([x["d"] for x in g], [10, 20])
        e = self.ej()
        self.assertEqual(e["puntaje"], [30, 0], "los puntos van al jugador activo (J1)")
        self.caer(2, "J1 pierde una vida")
        if self.ej()["fase"] == "esperando":
            self.js(fn("tap(2, 'A'); tick(2); return true;"))
        p1 = self.ej()["puntaje"][0]  # al caer, J1 pudo reventar globos que suben solos: eso es legítimo
        g = self.js(GLOBOS_JS, {"globos": [[160, 100, "amarillo", False]], "max": 40})
        self.assertEqual(g[0]["d"], 10, "J2 empieza su racha desde ×1")
        self.assertEqual(self.ej()["puntaje"][0], p1, "el puntaje de J1 no cambia en el turno de J2")
