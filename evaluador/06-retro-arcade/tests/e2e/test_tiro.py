"""AC08 · PRD 06 §7 (DUCK-01..10) y E2E-15, 16, 24: Galería Alada con Bruma.

Cubre: intro antes del primer pato sin aceptar disparos (DUCK-01); 1–2 patos por oleada dentro del canvas (DUCK-02);
3 balas por oleada, el cuarto disparo no dispara y la oleada siguiente recarga (DUCK-04); exactamente 10 patos por
nivel y umbral exacto: 5/10 pierde y 6/10 pasa al nivel 2 con umbral 7 (DUCK-07/08, E2E-15); timeout de vuelo entre
5 y 15 s con huida y Bruma encogiéndose (DUCK-09, E2E-16); tres fallos → huida inmediata (E2E-24); captura total →
HIT_FALL y COMPANION_RETRIEVE (DUCK-06); destello de disparo de 2 ticks (DUCK-05). Los aciertos se hacen con
juego().disparar(x, y) en la posición del pato en modo manual."""
from base06 import Base, fn

FASES = {"INTRO_COMPANION", "SPAWN", "FLYING", "HIT_FALL", "FLY_AWAY", "COMPANION_RETRIEVE", "COMPANION_SHRUG",
         "NEXT_WAVE", "LEVEL_RESULT", "NEXT_LEVEL", "GAME_OVER"}

# punto vacío: el candidato más lejano de todo pato vivo
VACIO = """const vacio = e => { const cs = [[30, 30], [770, 30], [400, 30], [30, 300], [770, 300], [400, 560], [30, 560], [770, 560]];
    let mejor = cs[0], dm = -1;
    for (const [x, y] of cs) { let d = 1e9; for (const p of e.patos) if (p.vivo) d = Math.min(d, Math.hypot(p.x - x, p.y - y));
      if (d > dm) { dm = d; mejor = [x, y]; } }
    return mejor; };
  """

# juega el nivel actual acertando exactamente arg.k patos; registra fases, oleadas (balas y patos al entrar en
# FLYING) y la foto de LEVEL_RESULT; termina en GAME_OVER o al subir de nivel
NIVEL_JS = fn(VACIO + """const nivel0 = E().nivel; const fases = [], oleadas = []; let ult = null, mios = 0, foto = null, malos = [];
  for (let i = 0; i < 40000; i++) {
    const e = E();
    if (e.fase !== ult) { fases.push(e.fase); ult = e.fase;
      if (e.fase === 'FLYING') oleadas.push({balas: e.balas, n: e.patos.filter(p => p.vivo && p.estado === 'volando').length, patosNivel: e.patosNivel});
      if (e.fase === 'LEVEL_RESULT' && !foto) foto = {aciertos: e.aciertos, patosNivel: e.patosNivel, umbral: e.umbral, nivel: e.nivel}; }
    if (e.patosNivel > 10 || e.patosNivel < 0) malos.push({patosNivel: e.patosNivel});
    if (e.fase === 'GAME_OVER' || e.nivel !== nivel0) {
      return {fases, oleadas, foto, mios, final: e, malos, nivel0}; }
    if (e.fase === 'FLYING' && e.balas > 0) {
      const vivos = e.patos.filter(p => p.vivo && p.estado === 'volando');
      if (mios < arg.k && vivos.length) { const p = vivos[0]; J().disparar(p.x, p.y); tick();
        const q = E().patos.find(x => x.id === p.id); if (q && (!q.vivo || q.estado === 'cayendo')) mios++; continue; }
      const [x, y] = vacio(e); J().disparar(x, y);
    }
    tick();
  }
  return {fases, oleadas, foto, mios, final: E(), malos, nivel0, error: 'sin terminar'};""")

# una oleada sin disparar: ticks en FLYING, patos dentro del canvas, fases hasta el siguiente FLYING
TIMEOUT_JS = fn("""const e0 = E(); let enVuelo = 0, fuera = [], fases = [], ult = 'FLYING', t0 = e0.tiempoRestante, tr = [];
  for (let i = 0; i < 2400; i++) { tick(); const e = E();
    if (e.fase === 'FLYING' && ult === 'FLYING' && fases.length === 0) { enVuelo++; tr.push(e.tiempoRestante);
      for (const p of e.patos) if (p.vivo && (p.x < 0 || p.x > 800 || p.y < 0 || p.y > 600)) fuera.push(p); }
    if (e.fase !== ult) { fases.push(e.fase); ult = e.fase; if (e.fase === 'FLYING' || e.fase === 'GAME_OVER' || e.fase === 'LEVEL_RESULT') break; } }
  const e = E(); return {enVuelo, fuera: fuera.slice(0, 5), fases, balas: e.balas, patosNivel: e.patosNivel, aciertos: e.aciertos,
    t0, tr: [tr[0], tr[Math.floor(tr.length / 2)], tr[tr.length - 1]]};""")

# Cada disparo se lee tras un tick: ACEPTACION §9 dice que disparar se resuelve en el tick siguiente (defecto de suite
# del 9 dic: el tercer disparo se leía sin tick y las 4 fábricas, fieles al contrato, mostraban 1 bala).
TRES_FALLOS_JS = fn(VACIO + """const e0 = E(); const res = {balas: [e0.balas]};
  for (let k = 0; k < 3; k++) { const [x, y] = vacio(E()); J().disparar(x, y); tick(); res.balas.push(E().balas); }
  const vivos = E().patos.filter(p => p.vivo && p.estado === 'volando');
  if (vivos.length) J().disparar(vivos[0].x, vivos[0].y);
  tick(); const e1 = E(); res.cuarto = {balas: e1.balas, aciertos: e1.aciertos, a0: e0.aciertos};
  let n = 0; for (; n < 10; n++) { if (E().fase !== 'FLYING') break; tick(); } res.salida = n;
  const fases = []; let ult = E().fase; fases.push(ult);
  for (let i = 0; i < 2400; i++) { tick(); const e = E(); if (e.fase !== ult) { fases.push(e.fase); ult = e.fase; if (ult === 'FLYING' || ult === 'LEVEL_RESULT' || ult === 'GAME_OVER') break; } }
  const e = E(); res.fases = fases; res.siguiente = {balas: e.balas, fase: e.fase}; return res;""")

TODOS_JS = fn("""const e0 = E(); const res = {a0: e0.aciertos, p0: e0.puntaje, tiros: []};
  for (let k = 0; k < 3; k++) { const e = E(); const v = e.patos.filter(p => p.vivo && p.estado === 'volando');
    if (!v.length || e.fase !== 'FLYING') break; J().disparar(v[0].x, v[0].y); tick(); res.tiros.push(E().aciertos); }
  const e1 = E(); res.a1 = e1.aciertos; res.p1 = e1.puntaje; res.nPatos = e0.patos.filter(p => p.vivo && p.estado === 'volando').length;
  const fases = [e1.fase]; let ult = e1.fase;
  for (let i = 0; i < 2400; i++) { tick(); const e = E(); if (e.fase !== ult) { fases.push(e.fase); ult = e.fase; if (ult === 'FLYING' || ult === 'LEVEL_RESULT' || ult === 'GAME_OVER') break; } }
  res.fases = fases; return res;""")

INTRO_JS = fn("""const e0 = E(); J().disparar(400, 300); tick(); const e1 = E(); const fases = [e0.fase]; let ult = e0.fase;
  for (let i = 0; i < 1500; i++) { const e = E(); if (e.fase !== ult) { fases.push(e.fase); ult = e.fase; } if (e.fase === 'FLYING') break;
    if (e.fase === 'INTRO_COMPANION' || e.fase === 'SPAWN') { if (i % 30 === 0) J().disparar(400, 300); } tick(); }
  const e = E(); return {e0, e1, fases, e};""")

DESTELLO_JS = fn(VACIO + """const [x, y] = vacio(E()); const pre = E().destello; J().disparar(x, y); const obs = [E().destello];
  for (let k = 0; k < 8; k++) { tick(); obs.push(E().destello); }
  return {pre, obs};""")


class Galeria(Base):
    def setUp(self):
        super().setUp()
        self.abrir_app(seed=31)
        self.abrir_juego("tiro")

    def test_ac08_intro_de_bruma_sin_disparos_y_primera_oleada(self):
        r = self.js(INTRO_JS)
        self.assertEqual(r["e0"]["fase"], "INTRO_COMPANION", "la galería empieza con la intro de Bruma")
        self.assertEqual(r["e1"]["aciertos"], 0)
        self.assertEqual(r["e1"]["balas"], r["e0"]["balas"], "en la intro no se aceptan disparos")
        self.assertEqual(r["e"]["fase"], "FLYING", f"la intro termina y empiezan los patos: {r['fases']}")
        self.assertTrue(set(r["fases"]) <= FASES, f"fases fuera del contrato: {r['fases']}")
        self.assertIn("SPAWN", r["fases"], "SPAWN antes de FLYING")
        e = r["e"]
        self.assertEqual((e["nivel"], e["umbral"], e["balas"], e["aciertos"]), (1, 6, 3, 0), "nivel 1: umbral 6/10 y 3 balas")
        vivos = [p for p in e["patos"] if p["vivo"] and p["estado"] == "volando"]
        self.assertIn(len(vivos), (1, 2), "1 o 2 patos por oleada")
        self.assertTrue(0 < e["tiempoRestante"], "tiempo restante visible y positivo")

    def test_ac08_tres_balas_por_oleada_y_cuarto_disparo(self):
        self.tiro_volando()
        r = self.js(TRES_FALLOS_JS)
        self.assertEqual(r["balas"], [3, 2, 1, 0], "cada disparo en FLYING gasta una bala")
        self.assertEqual(r["cuarto"]["balas"], 0, "el cuarto clic no dispara (sin balas negativas)")
        self.assertEqual(r["cuarto"]["aciertos"], r["cuarto"]["a0"], "el cuarto clic no acierta")
        self.assertLessEqual(r["salida"], 3, "agotar las balas cierra la oleada de inmediato (E2E-24)")
        self.assertIn("FLY_AWAY", r["fases"], f"los supervivientes huyen: {r['fases']}")
        self.assertIn("COMPANION_SHRUG", r["fases"], f"Bruma se encoge de alas: {r['fases']}")
        self.assertNotIn("HIT_FALL", r["fases"])
        self.assertEqual(r["siguiente"]["fase"], "FLYING", f"llega la siguiente oleada: {r['fases']}")
        self.assertEqual(r["siguiente"]["balas"], 3, "la oleada siguiente recarga 3 balas (por oleada, no por nivel)")

    def test_ac08_umbral_5_de_10_pierde(self):
        self.tiro_volando()
        r = self.js(NIVEL_JS, {"k": 5})
        self.assertNotIn("error", r, str(r)[:400])
        self.assertEqual(r["mios"], 5, "se acertaron 5 patos")
        self.assertEqual(r["malos"], [], "patosNivel en [0, 10]")
        self.assertEqual(sum(o["n"] for o in r["oleadas"]), 10, f"exactamente 10 patos en el nivel: {r['oleadas']}")
        self.assertTrue(all(o["n"] in (1, 2) for o in r["oleadas"]), f"1–2 patos por oleada: {r['oleadas']}")
        self.assertTrue(all(o["balas"] == 3 for o in r["oleadas"]), f"3 balas al empezar cada oleada: {r['oleadas']}")
        self.assertIsNotNone(r["foto"], f"LEVEL_RESULT antes del desenlace: {r['fases']}")
        self.assertEqual((r["foto"]["aciertos"], r["foto"]["patosNivel"], r["foto"]["umbral"]), (5, 10, 6))
        self.assertEqual(r["final"]["fase"], "GAME_OVER", "5/10 en el nivel 1 es game over")
        self.assertEqual(r["final"]["nivel"], 1)
        self.assertTrue(set(r["fases"]) <= FASES, f"fases fuera del contrato: {set(r['fases']) - FASES}")
        self.paso(3000)
        self.assertEqual(self.ej()["fase"], "GAME_OVER", "el game over se mantiene")

    def test_ac08_umbral_6_de_10_pasa_y_nivel_2_pide_7(self):
        self.tiro_volando()
        r = self.js(NIVEL_JS, {"k": 6})
        self.assertNotIn("error", r, str(r)[:400])
        self.assertEqual(r["mios"], 6)
        self.assertEqual(sum(o["n"] for o in r["oleadas"]), 10, f"exactamente 10 patos en el nivel: {r['oleadas']}")
        self.assertTrue(all(o["balas"] == 3 for o in r["oleadas"]), f"3 balas al empezar cada oleada: {r['oleadas']}")
        self.assertIsNotNone(r["foto"], f"LEVEL_RESULT: {r['fases']}")
        self.assertEqual((r["foto"]["aciertos"], r["foto"]["patosNivel"]), (6, 10))
        self.assertNotEqual(r["final"]["fase"], "GAME_OVER", "6/10 en el nivel 1 pasa")
        self.assertEqual(r["final"]["nivel"], 2, "sube al nivel 2")
        self.assertEqual(r["final"]["umbral"], 7, "el nivel 2 pide 7/10")
        self.assertLessEqual(r["final"]["patosNivel"], 1, "el contador de patos se reinicia en el nivel nuevo")
        self.assertGreaterEqual(self.hasta_fase(["FLYING"], 1500), 0, "el nivel 2 empieza")
        e = self.ej()
        self.assertEqual((e["nivel"], e["umbral"], e["balas"]), (2, 7, 3))

    def test_ac08_timeout_huida_y_bruma_sin_atascos(self):
        self.tiro_volando()
        r = self.js(TIMEOUT_JS)
        self.assertTrue(300 <= r["enVuelo"] <= 900, f"la oleada sin disparos termina entre 5 y 15 s: {r['enVuelo']} ticks")
        self.assertEqual(r["fuera"], [], "los patos quedan dentro del espacio permitido")
        self.assertTrue(r["tr"][0] is not None and r["tr"][0] > r["tr"][-1], f"el tiempo restante baja en FLYING: {r['tr']}")
        self.assertIn("FLY_AWAY", r["fases"], f"timeout: los patos huyen: {r['fases']}")
        self.assertIn("COMPANION_SHRUG", r["fases"], f"timeout: Bruma se encoge: {r['fases']}")
        self.assertNotIn("HIT_FALL", r["fases"])
        self.assertEqual(r["aciertos"], 0)
        self.assertEqual(r["fases"][-1], "FLYING", f"sigue la oleada siguiente: {r['fases']}")
        self.assertEqual(r["balas"], 3, "recarga al empezar la oleada siguiente")

    def test_ac08_captura_total_hit_fall_y_retrieve(self):
        self.tiro_volando()
        r = self.js(TODOS_JS)
        self.assertEqual(r["a1"] - r["a0"], r["nPatos"], f"disparar al centro de cada pato lo acierta: {r}")
        self.assertGreaterEqual(r["p1"] - r["p0"], 100 * r["nPatos"], "cada pato acertado suma al menos 100")
        self.assertIn("HIT_FALL", r["fases"], f"captura: el pato cae: {r['fases']}")
        self.assertIn("COMPANION_RETRIEVE", r["fases"], f"Bruma recoge la captura: {r['fases']}")
        self.assertNotIn("COMPANION_SHRUG", r["fases"], "sin encogerse si no escapó ninguno")
        self.assertTrue(set(r["fases"]) <= FASES)

    def test_ac08_destello_dos_ticks(self):
        self.menu()
        self.conmutar_opcion("opt-destellos", "reducirDestellos", False)
        self.abrir_juego("tiro")
        self.tiro_volando()
        r = self.js(DESTELLO_JS)
        self.assertFalse(r["pre"])
        obs = r["obs"]
        # obs[0] = justo tras el clic; obs[k] = tras k ticks. El destello dura 2 ticks lógicos: según se encienda en el
        # clic o en el tick siguiente se observa en 2 o 3 muestras, nunca después del tercer tick.
        self.assertTrue(obs[0] or obs[1], f"el disparo produce destello: {obs}")
        self.assertTrue(1 <= sum(1 for v in obs[:4] if v) <= 3, f"el destello dura 2 ticks: {obs}")
        self.assertFalse(any(obs[4:]), f"el destello dura 2 ticks, no más: {obs}")
