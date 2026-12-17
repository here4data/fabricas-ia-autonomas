"""AC05 · PRD 07 §5.1, §5.5, §4.7; AC-06, AC-07: CALLE BRAVO.

Cubre, con ?manual=1, paso() y las fixtures del contrato: puñetazo (alcance 20, golpea a 0,08 s, daño 1) y patada
(alcance 28, golpea a 0,16 s, daño 2) que alcanzan según alcance y |Δy suelo| < 26; hitstop de 4 ticks con la acción
congelada y empuje (mayor con la patada); invulnerabilidad de 1,3 s tras el daño; 5 corazones; caminata a 95 px/s y salto
vy −250 con g 800; velocidades de matón, rápido y bruto; puntos por enemigo (+100, +150) para quien da el golpe final;
jefe de 14 PV a las 10 bajas; churro que cura 1 y dura 8 s; tramo completo a las 8 bajas que se desplaza en 1 s;
tope de enemigos, aparición de rápidos desde t=10 s y brutos desde t=25 s e intervalo mínimo de aparición en 60 s
guionados; 60 s guionados 1J y 2J con puntaje > 0, sin excepciones y deterministas; 2J con un jugador en 0 que sigue
solo y fin con ambos en 0; puntajes separados en 2J. Tolerancias del PRD: posiciones ±2 px, tiempos ±1 tick (más el
tick de respuesta y el de muestreo, pauta 4)."""
from base07 import Base, fn

# Golpe contra un enemigo puesto con la fixture: mira hacia él, lo pone a dx/dy y pulsa el botón; registra el tick del
# impacto (PV que bajan), el hitstop y la x del enemigo en cada tick desde el impacto.
GOLPE_JS = fn("""const dir = arg.dx >= 0 ? 'derecha' : 'izquierda';
  tap(1, dir); tick(2);
  const ids = new Set(E().enemigos.map(x => x.id));
  J().fixture('enemigo', arg.tipo, arg.dx, arg.dy || 0); tick();
  const e1 = E(); const en = e1.enemigos.find(x => !ids.has(x.id));
  if (!en) return {error: 'la fixture enemigo no agrega un enemigo', e: e1};
  const p1 = J1(e1); const s0 = J1(e1).puntaje, pv0 = en.pv;
  tap(1, arg.boton);
  let tGolpe = -1; const hs = [], xs = [], acc = [];
  for (let k = 1; k <= 45; k++) { tick(); const e = E(); const q = e.enemigos.find(x => x.id === en.id);
    acc.push(J1(e).accion);
    if (tGolpe < 0 && (!q || q.pv < pv0)) tGolpe = k;
    if (tGolpe >= 0) { hs.push(e.hitstop); xs.push(q ? q.x : null); if (hs.length >= 24) break; } }
  const e2 = E(); const q2 = e2.enemigos.find(x => x.id === en.id);
  return {tipo: en.tipo, dxReal: en.x - p1.x, x0: en.x, pv0, pv1: q2 ? q2.pv : 0, vivo: !!q2 && q2.pv > 0, tGolpe, hs, xs,
    acc, s0, s1: J1(e2).puntaje, fase: e2.fase};""")

INVULNERABLE_JS = fn("""const c0 = J1(E()).corazones; J().fixture('herir', 1); const serie = [];
  for (let k = 1; k <= 100; k++) { tick(); const p = J1(E()); serie.push([p.invulnerable ? 1 : 0, p.corazones]); }
  return {c0, serie};""")

SALTO_JS = fn("""tick(); const y0 = J1(E()).y; tap(1, 'arriba'); const ys = [];
  for (let k = 1; k <= 70; k++) { tick(); const p = J1(E()); ys.push([p.y, p.accion]); }
  return {y0, ys};""")
CAMINAR_JS = fn("""const dir = J1(E()).x < 160 ? 'derecha' : 'izquierda'; ent(1, dir, true); const xs = [];
  for (let k = 1; k <= 26; k++) { tick(); xs.push(J1(E()).x); } ent(1, dir, false); tick();
  return {dir, xs};""")
CUADROS_JS = fn("""const dir = J1(E()).x < 160 ? 'derecha' : 'izquierda'; ent(1, dir, true); const cs = new Set(), acc = new Set();
  for (let k = 1; k <= 40; k++) { tick(); const p = J1(E()); cs.add(String(p.cuadro)); acc.add(p.accion); }
  ent(1, dir, false); tick(20); return {cuadros: [...cs], acciones: [...acc]};""")
VELOCIDAD_ENEMIGO_JS = fn("""const dx = J1(E()).x < 160 ? 110 : -110; const ids = new Set(E().enemigos.map(x => x.id));
  J().fixture('enemigo', arg, dx, 0); tick(); const en = E().enemigos.find(x => !ids.has(x.id));
  if (!en) return {error: 'sin enemigo'}; const xs = [];
  for (let k = 1; k <= 100; k++) { tick(); const q = E().enemigos.find(x => x.id === en.id); xs.push(q ? q.x : null); }
  return {xs, dx};""")
# mata un matón con una patada (2 de daño ≥ 2 PV) del jugador n puesto a 20 px hacia el centro de la pantalla
MATAR_JS = fn("""const n = arg || 1; const e0 = E(); const p = e0.jugadores.find(q => q.n === n) || e0.jugadores[n - 1];
  const dir = p.x < 160 ? 1 : -1; tap(n, dir > 0 ? 'derecha' : 'izquierda'); tick(2);
  const e1 = E(); const pn = e1.jugadores.find(q => q.n === n) || e1.jugadores[n - 1];
  const ids = new Set(e1.enemigos.map(x => x.id));
  J().fixture('enemigo', 'maton', (pn.x - J1(e1).x) + 20 * dir, 0); tick();
  const en = E().enemigos.find(x => !ids.has(x.id)); if (!en) return {ok: false, error: 'sin enemigo'};
  const s0 = punt(E()); tap(n, 'B');
  const t = hasta(() => { const q = E().enemigos.find(x => x.id === en.id); return !q || q.pv <= 0; }, 45);
  tick(); return {ok: t >= 0, t, s0, s1: punt(E()), e: E()};""")
DESPLAZAR_JS = fn("""// espera la fase 'desplazando' (caminando a la derecha por si el tramo pide avanzar) y mide su duración
  ent(1, 'derecha', true); const t0 = hasta(() => E().fase === 'desplazando', 600);
  let n = 0; if (t0 >= 0) while (n < 600 && E().fase === 'desplazando') { tick(); n++; }
  ent(1, 'derecha', false); tick(); return {t0, n, e: E()};""")
JEFES_JS = fn("return E().enemigos.filter(x => x.tipo === 'jefe').map(x => C(x));")
# espera al jefe; con arg.bot el jugador pelea mientras tanto (el tope de enemigos puede retrasar la entrada) y, si le
# quedan pocos corazones, recibe un churro a sus pies para no perder la partida durante la espera
ESPERAR_JEFE_JS = fn("""let jefe = null, k = 0; const bot = botCB(1);
  const t = hasta(() => { const e = E(); const j = e.enemigos.find(x => x.tipo === 'jefe'); if (j) { jefe = j; return true; }
    if (arg.bot) { if (J1(e).corazones < 3 && k % 30 === 0) J().fixture('churro', 0); bot(k); } k++; return false; }, arg.max);
  soltar(1); tick(); return {t, jefe, fase: E().fase};""")
CHURRO_CURA_JS = fn("""J().fixture('herir', 1); tick(); const c1 = J1(E()).corazones; tick(90);
  const dir = J1(E()).x < 160 ? 1 : -1; J().fixture('churro', 30 * dir); tick(); const n0 = E().churros.length;
  ent(1, dir > 0 ? 'derecha' : 'izquierda', true); const t = hasta(() => E().churros.length < n0, 90);
  ent(1, dir > 0 ? 'derecha' : 'izquierda', false); tick(); return {c1, c2: J1(E()).corazones, n0, t};""")
CHURRO_DURA_JS = fn("""const dir = J1(E()).x < 160 ? 1 : -1; J().fixture('churro', 120 * dir); tick();
  const n0 = E().churros.length; const t = hasta(() => E().churros.length < n0, 700); return {n0, t: t + 1};""")
# 60 s con el bot registrando el tope de enemigos, la primera aparición de cada tipo y los intervalos de aparición
ESTADISTICA_JS = fn("""const bot = botCB(arg.jug); const vistos = new Set(); const primero = {}; const altas = []; let peor = null, k = 0;
  for (; k < 3600; k++) { const e = E(); if (!e || e.fase === 'fin') break;
    if (e.fase === 'jugando') { const normales = e.enemigos.filter(x => x.tipo !== 'jefe').length;
      const tope = 2 + Math.min(3, Math.floor((e.t + 1 / 60) / 25)) + (arg.jug - 1);
      if (normales > tope && !peor) peor = {t: e.t, normales, tope}; }
    for (const x of e.enemigos) if (!vistos.has(x.id)) { vistos.add(x.id);
      if (!(x.tipo in primero)) primero[x.tipo] = e.t; if (x.tipo !== 'jefe') altas.push(e.t); }
    bot(k); tick(); }
  for (let n = 1; n <= arg.jug; n++) soltar(n); tick();
  return {k, peor, primero, altas, puntaje: punt(E()), fase: E().fase};""")
# hiere al jugador arg hasta 0; mientras tanto, el otro jugador (si lo hay) recibe churros a sus pies cuando le quedan
# pocos corazones, para que los enemigos naturales no terminen la partida antes de tiempo
HERIR_HASTA_0_JS = fn("""const n = arg; for (let i = 0; i < 1500; i++) { const e = E(); const p = e.jugadores.find(q => q.n === n);
    if (!p || p.corazones <= 0 || e.fase === 'fin') break; if (i % 5 === 0) J().fixture('herir', n);
    const o = e.jugadores.find(q => q.n !== n); if (o && o.corazones > 0 && o.corazones < 3 && i % 30 === 0 && o.n === 1) J().fixture('churro', 0);
    tick(); }
  tick(); return E();""")
MOVER_JS = fn("""const n = arg.n; const x0 = (E().jugadores.find(q => q.n === n) || {}).x; ent(n, arg.dir, true); tick(arg.t);
  ent(n, arg.dir, false); tick(); const e = E(); return {x0, x1: (e.jugadores.find(q => q.n === n) || {}).x, fase: e.fase};""")


class CalleBravo(Base):
    def setUp(self):
        super().setUp()
        self.abrir_app(seed=21)

    def nuevo(self, modo="1J"):
        """Partida nueva (pauta 3: cada caso empieza de cero)."""
        self.menu()
        self.abrir_cart("callebravo", modo)
        e = self.ej()
        self.assertEqual(e["fase"], "jugando", "tras PREPARADOS CALLE BRAVO está jugando")
        return e

    def golpe(self, tipo, dx, boton, dy=0):
        self.nuevo()
        r = self.js(GOLPE_JS, {"tipo": tipo, "dx": dx, "dy": dy, "boton": boton})
        self.assertNotIn("error", r, str(r))
        self.assertAlmostEqual(r["dxReal"], dx, delta=2, msg=f"la fixture pone el enemigo a dx={dx} px del jugador 1")
        return r

    def test_ac05_estado_inicial_5_corazones(self):
        e = self.nuevo()
        self.assertEqual(len(e["jugadores"]), 1, "1J: un jugador")
        p = e["jugadores"][0]
        self.assertEqual((p["corazones"], p["puntaje"]), (5, 0), "el jugador empieza con 5 corazones y 0 puntos")
        self.assertEqual((e["tramo"] >= 0, e["bajasTramo"]), (True, 0))
        e = self.nuevo("2J")
        self.assertEqual([q["corazones"] for q in e["jugadores"]], [5, 5], "2J: cada jugador con 5 corazones")

    def test_ac05_alcance_de_puno_y_patada(self):
        r = self.golpe("bruto", 16, "A")
        self.assertEqual(r["pv1"], r["pv0"] - 1, f"el puñetazo a 16 px (alcance 20) quita 1 PV: {r}")
        self.assertTrue(4 <= r["tGolpe"] <= 7, f"el puñetazo golpea a 0,08 s del inicio (≈5 ticks ±1, más el de respuesta): {r['tGolpe']}")
        self.assertIn("puno", r["acc"][:3], "la acción del puñetazo empieza en el tick siguiente a la pulsación")
        r = self.golpe("bruto", 24, "A")
        self.assertEqual(r["pv1"], r["pv0"], f"el puñetazo a 24 px (alcance 20) no alcanza: {r}")
        r = self.golpe("bruto", 24, "B")
        self.assertEqual(r["pv1"], r["pv0"] - 2, f"la patada a 24 px (alcance 28) quita 2 PV: {r}")
        self.assertTrue(9 <= r["tGolpe"] <= 12, f"la patada golpea a 0,16 s del inicio (≈10 ticks ±1, más el de respuesta): {r['tGolpe']}")
        self.assertIn("patada", r["acc"][:3])
        r = self.golpe("bruto", 32, "B")
        self.assertEqual(r["pv1"], r["pv0"], f"la patada a 32 px (alcance 28) no alcanza: {r}")
        r = self.golpe("bruto", -16, "A")
        self.assertEqual(r["pv1"], r["pv0"] - 1, f"el puñetazo también alcanza hacia la izquierda: {r}")

    def test_ac05_golpe_solo_con_delta_y_menor_que_26(self):
        r = self.golpe("bruto", 16, "A", dy=20)
        self.assertEqual(r["pv1"], r["pv0"] - 1, f"|Δy suelo| = 20 < 26: el golpe alcanza: {r}")
        r = self.golpe("bruto", 16, "A", dy=32)
        self.assertEqual(r["pv1"], r["pv0"], f"|Δy suelo| = 32 ≥ 26: el golpe no alcanza: {r}")
        r = self.golpe("bruto", 24, "B", dy=-32)
        self.assertEqual(r["pv1"], r["pv0"], f"|Δy suelo| = 32 ≥ 26 (del otro lado): la patada no alcanza: {r}")

    def test_ac05_hitstop_4_ticks_y_empuje(self):
        empuje = {}
        for boton in ("A", "B"):
            r = self.golpe("bruto", 16, boton)
            self.assertGreater(r["tGolpe"], 0, f"{boton}: el golpe conecta: {r}")
            hs = r["hs"]
            n = 0
            while n < len(hs) and hs[n] > 0:
                n += 1
            self.assertTrue(3 <= n <= 5, f"{boton}: el golpe conectado congela 4 ticks (±1): hitstop desde el impacto {hs[:8]}")
            self.assertIn(hs[0], (3, 4), f"{boton}: hitstop al conectar = ticks de congelamiento restantes: {hs[:6]}")
            for a, b in zip(hs[:n], hs[1:n + 1]):
                self.assertEqual(b, a - 1, f"{boton}: el hitstop baja de a 1 por tick: {hs[:8]}")
            xs = [x for x in r["xs"][:n] if x is not None]
            self.assertTrue(all(abs(x - xs[0]) < 0.01 for x in xs), f"{boton}: durante el hitstop la acción está congelada: {xs}")
            fin = [x for x in r["xs"] if x is not None][-1]
            empuje[boton] = (fin - r["x0"]) * (1 if r["dxReal"] > 0 else -1)
            self.assertGreater(empuje[boton], 0, f"{boton}: el golpe empuja al enemigo lejos del jugador: {r['xs']}")
        self.assertGreater(empuje["B"], empuje["A"], f"la patada empuja más que el puñetazo: {empuje}")

    def test_ac05_invulnerabilidad_1_3_s_tras_el_dano(self):
        self.nuevo()
        r = self.js(INVULNERABLE_JS)
        s = r["serie"]
        self.assertEqual(r["c0"], 5)
        self.assertEqual(s[0][1], 4, "la fixture herir quita 1 corazón")
        self.assertEqual(s[0][0], 1, "tras el daño el jugador queda invulnerable")
        self.assertEqual(s[75][0], 1, "sigue invulnerable a los 76 ticks (1,3 s = 78)")
        self.assertEqual(s[79][0], 0, f"la invulnerabilidad termina a los 1,3 s (78 ticks ±2): {[i + 1 for i, v in enumerate(s) if v[0]][-1:]}")

    def test_ac05_caminata_salto_y_cuadros(self):
        self.nuevo()
        r = self.js(CAMINAR_JS)
        xs = r["xs"]
        self.assertAlmostEqual(abs(xs[25] - xs[5]), 95 * 20 / 60, delta=2, msg=f"caminata a 95 px/s: {xs}")
        r = self.js(SALTO_JS)
        y0, ys = r["y0"], [y for y, _ in r["ys"]]
        apice = y0 - min(ys)
        self.assertAlmostEqual(apice, 250 ** 2 / (2 * 800), delta=4,
                               msg=f"salto vy −250 con g 800: apogeo ≈ 39 px (±2 px y la integración de un tick): {apice:.1f}")
        self.assertIn("salta", [a for _, a in r["ys"][:3]], "la acción salta empieza en el tick siguiente")
        aterriza = next((i + 1 for i, y in enumerate(ys) if i > 3 and abs(y - y0) < 0.5), None)
        self.assertIsNotNone(aterriza, f"el jugador vuelve al suelo: {ys}")
        self.assertTrue(36 <= aterriza <= 40, f"tiempo de vuelo 2·250/800 s = 37,5 ticks (±1, respuesta y muestreo): {aterriza}")
        self.nuevo()
        r = self.js(CUADROS_JS)
        self.assertGreaterEqual(len(r["cuadros"]), 2, f"al menos 2 cuadros de caminata: {r}")
        self.assertIn("camina", r["acciones"])

    def test_ac05_velocidades_de_los_enemigos(self):
        for tipo, v in (("maton", 38), ("rapido", 72), ("bruto", 26)):
            self.nuevo()
            r = self.js(VELOCIDAD_ENEMIGO_JS, tipo)
            self.assertNotIn("error", r, f"{tipo}: {r}")
            xs = r["xs"]
            self.assertTrue(all(abs(x - xs[0]) < 0.01 for x in xs[:55] if x is not None), f"{tipo}: quieto 1 s tras la fixture: {xs[:60]}")
            self.assertAlmostEqual(abs(xs[90] - xs[70]), v * 20 / 60, delta=2, msg=f"{tipo}: camina a {v} px/s hacia el jugador: {xs[60:95]}")
            self.assertLess(abs(xs[90] - (xs[0] - r["dx"])), abs(xs[70] - (xs[0] - r["dx"])), f"{tipo}: camina hacia el jugador")

    def test_ac05_puntos_para_quien_da_el_golpe_final(self):
        r = self.golpe("maton", 20, "B")
        self.assertFalse(r["vivo"], f"la patada (2) deja al matón (2 PV) fuera de combate: {r}")
        self.assertEqual(r["s1"] - r["s0"], 100, "matón +100")
        r = self.golpe("rapido", 16, "A")
        self.assertFalse(r["vivo"], f"el puñetazo (1) deja al rápido (1 PV) fuera de combate: {r}")
        self.assertEqual(r["s1"] - r["s0"], 150, "rápido +150")
        r = self.golpe("maton", 16, "A")
        self.assertTrue(r["vivo"], "un puñetazo no basta contra el matón (2 PV)")
        self.assertEqual(r["s1"], r["s0"], "sin puntos hasta el golpe final")

    def test_ac05_tramo_completo_se_desplaza_en_1_s(self):
        e0 = self.nuevo()
        self.js(fn("J().fixture('bajas', 7); tick(); return E();"))
        self.assertEqual(self.ej()["bajasTramo"], 7, "la fixture bajas cuenta 7 bajas")
        r = self.js(MATAR_JS, 1)
        self.assertTrue(r["ok"], f"el matón cae: {r}")
        d = self.js(DESPLAZAR_JS)
        self.assertGreaterEqual(d["t0"], 0, f"al completar 8 bajas aparece el desplazamiento: {d['e']['fase']}")
        self.assertTrue(59 <= d["n"] <= 61, f"la pantalla se desplaza en 1 s (60 ticks ±1): {d['n']}")
        self.assertEqual(d["e"]["tramo"], e0["tramo"] + 1, "tras desplazarse se está en el tramo siguiente")
        self.assertEqual(d["e"]["bajasTramo"], 0, "el tramo nuevo empieza sin bajas")

    def test_ac05_jefe_de_14_pv_a_las_10_bajas(self):
        self.nuevo()
        self.js(fn("J().fixture('bajas', 7); tick(); return true;"))
        self.assertTrue(self.js(MATAR_JS, 1)["ok"])
        d = self.js(DESPLAZAR_JS)
        self.assertGreaterEqual(d["t0"], 0, "el tramo 1 se completa con 8 bajas")
        self.js(fn("J().fixture('bajas', 1); tick(); return true;"))
        self.assertEqual(self.js(JEFES_JS), [], "sin jefe con 9 bajas")
        r = self.js(ESPERAR_JEFE_JS, {"max": 120, "bot": False})
        self.assertEqual(r["t"], -1, "sin jefe antes de la baja 10")
        self.assertTrue(self.js(MATAR_JS, 1)["ok"], "décima baja")
        r = self.js(ESPERAR_JEFE_JS, {"max": 900, "bot": True})
        self.assertGreaterEqual(r["t"], 0, "a las 10 bajas aparece el jefe de tramo")
        self.assertEqual(r["jefe"]["pv"], 14, f"el primer jefe tiene 14 PV: {r['jefe']}")

    def test_ac05_churro_cura_1_y_dura_8_s(self):
        self.nuevo()
        r = self.js(CHURRO_CURA_JS)
        self.assertEqual(r["c1"], 4)
        self.assertGreaterEqual(r["n0"], 1, "la fixture churro deja un churro")
        self.assertGreaterEqual(r["t"], 0, "el jugador toma el churro al pasar")
        self.assertEqual(r["c2"], 5, "el churro cura 1 corazón")
        self.nuevo()
        r = self.js(CHURRO_DURA_JS)
        self.assertTrue(478 <= r["t"] <= 482, f"un churro sin tomar dura 8 s (480 ticks ±1 y muestreo): {r}")

    def test_ac05_tope_aparicion_y_60_s_guionados_1j(self):
        self.nuevo()
        r = self.js(ESTADISTICA_JS, {"jug": 1})
        self.assertIsNone(r["peor"], f"tope de enemigos 2 + min(3, t/25) + (jugadores − 1): {r['peor']}")
        if "rapido" in r["primero"]:
            self.assertGreaterEqual(r["primero"]["rapido"], 10 - 1 / 60, "los rápidos aparecen desde t = 10 s")
        if "bruto" in r["primero"]:
            self.assertGreaterEqual(r["primero"]["bruto"], 25 - 1 / 60, "los brutos aparecen desde t = 25 s")
        for a, b in zip(r["altas"], r["altas"][1:]):
            if a < 1:  # arranque de la partida: el PRD no fija cuántos entran al empezar
                continue
            self.assertGreaterEqual(b - a, max(0.7, 2.3 - 0.02 * a) - 1.5 / 60,
                                    f"intervalo de aparición max(0,7; 2,3 − 0,02·t) s: {a:.3f} → {b:.3f}")
        self.assertGreater(r["puntaje"][0], 0, f"60 s guionados en 1J: puntaje > 0 ({r})")
        self.assertEqual(self.excepciones, [], "sin excepciones")

    def test_ac05_60_s_guionados_deterministas_1j_y_2j(self):
        res = {}
        for modo, jug in (("1J", 1), ("2J", 2)):
            for vuelta in (0, 1):
                self.recargar_app(seed=21)
                self.abrir_cart("callebravo", modo)
                r = self.guion("callebravo", jug, 3600)
                res[(modo, vuelta)] = r["puntaje"]
            self.assertEqual(res[(modo, 0)], res[(modo, 1)], f"{modo}: misma semilla y entradas → mismo puntaje")
            self.assertGreater(sum(res[(modo, 0)]), 0, f"{modo}: 60 s guionados con puntaje > 0")
        self.assertEqual(self.excepciones, [])

    def test_ac05_2j_puntajes_separados_y_fin_con_ambos_en_0(self):
        e = self.nuevo("2J")
        self.assertEqual(sorted(p["n"] for p in e["jugadores"]), [1, 2])
        r = self.js(MATAR_JS, 2)
        self.assertTrue(r["ok"], f"J2 tumba un matón: {r}")
        self.assertEqual((r["s1"][0] - r["s0"][0], r["s1"][1] - r["s0"][1]), (0, 100), "los puntos son de quien dio el golpe final (J2)")
        e = self.js(HERIR_HASTA_0_JS, 2)
        j2 = next((p for p in e["jugadores"] if p["n"] == 2), None)
        self.assertTrue(j2 is None or j2["corazones"] == 0, "J2 queda en 0")
        self.assertNotEqual(e["fase"], "fin", "con un jugador en 0 la partida sigue")
        self.ticks(120)
        self.assertNotEqual(self.ej()["fase"], "fin", "J1 sigue solo")
        j1 = next(p for p in self.ej()["jugadores"] if p["n"] == 1)
        m = self.js(MOVER_JS, {"n": 1, "dir": "derecha" if j1["x"] < 160 else "izquierda", "t": 30})
        self.assertGreater(abs(m["x1"] - m["x0"]), 15, f"J1 sigue jugando tras caer J2: {m}")
        e = self.js(HERIR_HASTA_0_JS, 1)
        t = self.hasta_fase(["fin"], 300)
        self.assertGreaterEqual(t, 0, "con ambos jugadores en 0 la partida termina")
        self.assertGreaterEqual(self.hasta_pantalla(["resultados"], 900), 0, "fin → resultados")

