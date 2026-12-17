"""AC07 · PRD 06 §6 (PIN-01..09) y E2E-11..14, 25: pinball espacial.

Física por sus resultados con las tolerancias del PRD: gravedad 0,25 px/tick² ±20 % en zonaLibre (sin cuadruplicarla
por los 4 substeps); mismo estado tras 5 s con paso(5000), 300×paso(1000/60), 150×paso(1000/30) y 600×paso(1000/120)
(±1 px, misma puntuación y bolas); émbolo con 3 cargas → impulsos ordenados; sin tunneling ni NaN en 100 impactos contra
flipper/elementos inferiores a 4..23 px/tick y 48 lanzamientos contra paredes; flipper activo impulsa más que pasivo;
Z+M simultáneos. Reglas discretas exactas: +100 por bumper una sola vez por contacto (×2 tras ABC), multiplicador
que vuelve a ×1 al drenar, 3 bolas y game over sin cuarta bola, tilt de 2 s sin flippers ni puntos y sin reactivarse
antes de 5 s."""
import math

from base06 import Base, fn

GRAVEDAD_JS = fn("""const z = J().zonaLibre(); J().colocarBola(z.x, z.y, 0, 0);
  const ys = [], xs = [], vys = []; let e = E(); ys.push(e.bola.y); xs.push(e.bola.x); vys.push(e.bola.vy);
  for (let k = 0; k < 20; k++) { tick(); e = E(); ys.push(e.bola.y); xs.push(e.bola.x); vys.push(e.bola.vy); }
  return {z, ys, xs, vys, fase: e.fase};""")

TRAYECTORIA_JS = fn("""const z = J().zonaLibre(); J().colocarBola(z.x, z.y, arg.vx, arg.vy); const t0 = H().tick;
  if (arg.hz === 0) A.paso(5000);
  else { const n = Math.round(5 * arg.hz); for (let k = 0; k < n; k++) A.paso(1000 / arg.hz); }
  let extra = 0; while (H().tick < t0 + 300 && extra < 10) { A.paso(T); extra++; }
  const e = E(); return {ticks: H().tick - t0, extra, bola: e.bola, puntaje: e.puntaje, bolas: e.bolas, fase: e.fase};""")

CARGAR_JS = fn("""const n = hasta(e => e.carga >= arg, 900); const e = E();
  return {n, carga: e.carga, fase: e.fase, bola: e.bola};""")

SOLTAR_JS = fn("""let minVy = Infinity, malo = false; const y0 = E().bola.y;
  for (let k = 0; k < 40; k++) { tick(); const b = E().bola; if (![b.x, b.y, b.vx, b.vy].every(fin)) malo = true;
    minVy = Math.min(minVy, b.vy); }
  return {minVy, malo, dy: E().bola.y - y0, carga: E().carga};""")

# coloca la bola justo encima del bumper `idx`, cayendo sobre su centro, y mide el primer cambio de puntaje y los
# puntos extra mientras la bola sigue en contacto
BUMPER_JS = fn("""const e0 = E(); const b = e0.bumpers[arg.idx]; const r = e0.bola.r;
  J().colocarBola(b.x, b.y - b.r - r - arg.gap, 0, arg.vy);
  let prev = E().puntaje, primera = null, extra = 0, dmin = 1e9, sale = false, malo = false;
  for (let k = 0; k < 90; k++) { tick(); const e = E(); const d = Math.hypot(e.bola.x - b.x, e.bola.y - b.y);
    if (![e.bola.x, e.bola.y].every(fin)) malo = true;
    dmin = Math.min(dmin, d); const dp = e.puntaje - prev; prev = e.puntaje;
    if (primera === null) { if (dp !== 0) primera = {dp, k, d}; }
    else { if (d > b.r + r + 3) { sale = true; break; } extra += dp; } }
  const e = E(); return {primera, extra, sale, dmin, br: b.r, r, mult: e.multiplicador, puntaje: e.puntaje, malo, fase: e.fase, tilt: e.tilt};""")

CARRILES_JS = fn("""const c = J().carrilesPos(); const out = [];
  for (let i = 0; i < 3; i++) { J().colocarBola(c[i].x, c[i].y + 22, 0, -7); let enc = false;
    for (let k = 0; k < 40; k++) { tick(); const e = E(); if (e.carriles[i] || e.multiplicador === 2) { enc = true; break; } }
    const e = E(); out.push({i, enc, carriles: e.carriles, mult: e.multiplicador}); }
  return out;""")

DRENAR_JS = fn("""const e0 = E(); const d = J().drenajePos(); J().colocarBola(d.x, d.y, 0, 2);
  const t = hasta(e => e.bolas !== e0.bolas || e.fase === 'fin', 400); const e = E();
  return {b0: e0.bolas, p0: e0.puntaje, t, bolas: e.bolas, puntaje: e.puntaje, fase: e.fase, mult: e.multiplicador};""")

ZONA_JS = fn("const z = J().zonaLibre(); J().colocarBola(z.x, z.y, 0, 0); tick(1); return E();")

# busca puntos sobre los flippers: deja caer la bola desde arriba del drenaje y anota dónde se desvía por primera vez
CANDIDATOS_JS = fn("""const d = J().drenajePos(); const r = E().bola.r; const res = [];
  for (let dx = -200; dx <= 200; dx += 8) {
    if (Math.abs(dx) < 14) continue;
    const x0 = d.x + dx, y0 = d.y - 220;
    if (x0 < r + 2 || x0 > 800 - r - 2 || y0 < r + 2) continue;
    J().colocarBola(x0, y0, 0, 1);
    let col = null, malo = false;
    for (let k = 0; k < 160; k++) { tick(); const b = E().bola;
      if (![b.x, b.y, b.vx, b.vy].every(fin)) { malo = true; break; }
      if (col === null && (b.vy < 0 || Math.abs(b.vx) > 0.5 || Math.abs(b.x - x0) > 1)) col = {x: b.x, y: b.y, k};
      if (col && b.y > col.y + 3 * r && Math.abs(b.x - x0) < r) { malo = true; break; }
      if (b.y >= d.y - 2) break; }
    if (col && !malo && col.y > y0 + 34) res.push({x0, y0, xc: col.x, yc: col.y});
  }
  return {d, r, res, bolas: E().bolas, fase: E().fase};""")

# misma columna x0 a 20 velocidades: antes del primer desvío la bola no puede pasar 2r por debajo del punto donde la
# bola lenta chocó (eso es atravesar el flipper/elemento); tras el desvío se vigila NaN unos ticks más
TUNEL_JS = fn("""const r = E().bola.r, d = J().drenajePos(); const fallos = []; let n = 0;
  for (const c of arg.cands) for (const V of arg.vs) {
    J().colocarBola(c.x0, c.yc - 30, 0, V); n++; let desvio = -1;
    for (let k = 0; k < 70; k++) { tick(); const b = E().bola;
      if (![b.x, b.y, b.vx, b.vy].every(fin)) { fallos.push({x0: c.x0, V, k, b, motivo: 'NaN'}); break; }
      if (desvio < 0 && (b.vy < 0 || Math.abs(b.vx) > 0.5 || Math.abs(b.x - c.x0) > 1)) desvio = k;
      if (desvio < 0 && b.y > c.yc + 2 * r) { fallos.push({x0: c.x0, yc: c.yc, V, k, b, motivo: 'atraviesa'}); break; }
      if ((desvio >= 0 && k - desvio > 20) || b.y >= d.y - 2) break; } }
  return {n, fallos, bolas: E().bolas};""")

PAREDES_JS = fn("""const z = J().zonaLibre(), d = J().drenajePos(); const fallos = []; let n = 0;
  for (const V of [8, 14, 20]) for (let a = 0; a < 16; a++) {
    const ang = a * Math.PI / 8; J().colocarBola(z.x, z.y, V * Math.cos(ang), V * Math.sin(ang)); n++;
    for (let k = 0; k < 90; k++) { tick(); const b = E().bola;
      if (![b.x, b.y, b.vx, b.vy].every(fin)) { fallos.push({V, a, k, b, motivo: 'NaN'}); break; }
      if (b.x < -b.r || b.x > 800 + b.r || b.y < -b.r) { fallos.push({V, a, k, b, motivo: 'sale de la mesa'}); break; }
      if (b.y >= d.y - 2) break; } }
  return {n, fallos};""")

COLOCAR_JS = fn("J().colocarBola(arg[0], arg[1], arg[2], arg[3]); return E();")
MEDIR_VY_JS = fn("""let minVy = Infinity, malo = false;
  for (let k = 0; k < arg; k++) { tick(); const b = E().bola; if (![b.x, b.y, b.vx, b.vy].every(fin)) malo = true;
    minVy = Math.min(minVy, b.vy); }
  return {minVy, malo};""")
PIN_TICK_JS = fn("return H().tick;")
HASTA_SIN_TILT_JS = fn("return hasta(e => !e.tilt, arg);")
CONTACTO_JS = fn("""const b = E().bumpers[arg.idx]; let dmin = 1e9, malo = false;
  for (let k = 0; k < arg.n; k++) { tick(); const e = E(); if (![e.bola.x, e.bola.y].every(fin)) malo = true;
    dmin = Math.min(dmin, Math.hypot(e.bola.x - b.x, e.bola.y - b.y)); }
  return {dmin, malo, br: b.r, r: E().bola.r};""")


class Pinball(Base):
    def setUp(self):
        super().setUp()
        self.abrir_app(seed=21)
        self.abrir_juego("pinball")

    def bumper(self, idx, gap=4, vy=1.5):
        return self.js(BUMPER_JS, {"idx": idx, "gap": gap, "vy": vy})

    def test_ac07_estado_inicial_y_gravedad_025(self):
        e = self.ej()
        self.assertEqual((e["fase"], e["puntaje"], e["bolas"], e["multiplicador"], e["carriles"], e["tilt"]),
                         ("lanzamiento", 0, 3, 1, [False, False, False], False), "estado inicial del pinball")
        self.assertEqual(len(e["bumpers"]), 3, "tres bumpers")
        r = self.js(GRAVEDAD_JS)
        ys, vys = r["ys"], r["vys"]
        self.assertEqual(r["fase"], "jugando", "colocarBola pone la bola en juego")
        self.assertAlmostEqual(ys[0], r["z"]["y"], delta=0.5, msg="colocarBola respeta la posición")
        for x in r["xs"]:
            self.assertAlmostEqual(x, r["z"]["x"], delta=0.5, msg="cae en vertical sin tocar nada")
        d2 = [ys[k + 1] - 2 * ys[k] + ys[k - 1] for k in range(1, len(ys) - 1)]
        g = sum(d2) / len(d2)
        self.assertGreaterEqual(g, 0.2, f"gravedad {g:.3f} px/tick² (0,25 ±20 %)")
        self.assertLessEqual(g, 0.3, f"gravedad {g:.3f} px/tick² (0,25 ±20 %): ¿4 integraciones completas de g?")
        caida = ys[20] - ys[0]
        self.assertTrue(0.8 * 0.25 * 200 <= caida <= 1.2 * 0.25 * 210 + 1,
                        f"en 20 ticks cae {caida:.1f} px (≈ g·n²/2 = 50 px ±20 %)")
        self.assertTrue(4.0 <= vys[20] - vys[0] <= 6.0, f"vy tras 20 ticks: {vys[20] - vys[0]:.2f} (≈ 5)")

    def test_ac07_misma_trayectoria_a_30_60_120_hz(self):
        res = {}
        for hz in (0, 60, 30, 120):
            self.recargar_app(seed=21)
            self.abrir_juego("pinball")
            res[hz] = self.js(TRAYECTORIA_JS, {"hz": hz, "vx": 3.5, "vy": -6})
            self.assertEqual(res[hz]["ticks"], 300, f"5 s = 300 ticks con render {hz or 'único'} ({res[hz]})")
        base = res[0]
        for hz in (60, 30, 120):
            o = res[hz]
            self.assertLessEqual(o["extra"], 1, f"a {hz} Hz paso() pierde el resto entre llamadas ({o})")
            for k in ("x", "y"):
                self.assertAlmostEqual(o["bola"][k], base["bola"][k], delta=1.0,
                                       msg=f"bola.{k} a {hz} Hz vs paso(5000): ±1 px tras 5 s")
            self.assertEqual((o["puntaje"], o["bolas"], o["fase"]), (base["puntaje"], base["bolas"], base["fase"]),
                             f"mismo resultado lógico a {hz} Hz")

    def test_ac07_embolo_tres_cargas_impulsos_ordenados(self):
        medidas = []
        for objetivo in (0.3, 0.6, 0.95):
            self.menu()
            self.abrir_juego("pinball")
            e = self.ej()
            self.assertEqual(e["fase"], "lanzamiento")
            self.page.keyboard.down("ArrowDown")
            c = self.js(CARGAR_JS, objetivo)
            self.page.keyboard.up("ArrowDown")
            self.assertGreaterEqual(c["n"], 0, f"mantener ↓ carga el émbolo hasta {objetivo}: {c}")
            self.assertLessEqual(c["carga"], 1.0, "carga en [0, 1]")
            s = self.js(SOLTAR_JS)
            self.assertFalse(s["malo"], "sin NaN al lanzar")
            self.assertLess(s["minVy"], 0, f"soltar con carga {c['carga']:.2f} lanza la bola hacia arriba")
            medidas.append((c["carga"], -s["minVy"]))
        cargas = [m[0] for m in medidas]
        imp = [m[1] for m in medidas]
        self.assertEqual(cargas, sorted(cargas), "cargas crecientes")
        self.assertLess(imp[0], imp[1], f"más carga = más impulso: {medidas}")
        self.assertLess(imp[1], imp[2], f"más carga = más impulso: {medidas}")
        # mantener más tiempo no supera la carga máxima (clamp)
        self.menu()
        self.abrir_juego("pinball")
        self.page.keyboard.down("ArrowDown")
        self.ticks(600)
        tope = self.ej()["carga"]
        self.page.keyboard.up("ArrowDown")
        self.assertLessEqual(tope, 1.0, "la carga no pasa de 1")

    def test_ac07_bumpers_100_una_vez_por_contacto(self):
        self.js(ZONA_JS)
        e = self.ej()
        for i in range(3):
            r = self.bumper(i)
            self.assertFalse(r["malo"], f"bumper {i}: sin NaN")
            self.assertIsNotNone(r["primera"], f"bumper {i}: la bola que cae sobre él puntúa ({r})")
            self.assertLessEqual(r["dmin"], r["br"] + r["r"] + 4.5, f"bumper {i}: hubo contacto")  # muestreo por tick
            self.assertEqual(r["primera"]["dp"], 100, f"bumper {i}: +100 por contacto ({r})")
            self.assertTrue(r["sale"], f"bumper {i}: empuje radial que la aleja ({r})")
            self.assertEqual(r["extra"], 0, f"bumper {i}: un contacto cuenta una sola vez ({r})")
        self.assertEqual(e["multiplicador"], 1)

    def test_ac07_carriles_abc_x2_y_reset_al_drenar(self):
        self.js(ZONA_JS)
        c = self.js(CARRILES_JS)
        for x in c:
            self.assertTrue(x["enc"], f"atravesar el carril {'ABC'[x['i']]} hacia arriba lo enciende: {x}")
        self.assertEqual(c[0]["mult"], 1, "un carril solo no activa el multiplicador")
        self.assertEqual(c[1]["mult"], 1, "dos carriles no activan el multiplicador")
        self.assertEqual(c[2]["mult"], 2, "A+B+C activan ×2")
        r = self.bumper(0)
        self.assertEqual(r["mult"], 2)
        self.assertIsNotNone(r["primera"])
        self.assertEqual(r["primera"]["dp"], 200, "con ×2 el bumper suma 200")
        self.assertEqual(r["extra"], 0)
        # repetir ABC con ×2 activo no acumula (sigue en ×2)
        c2 = self.js(CARRILES_JS)
        self.assertLessEqual(max(x["mult"] for x in c2), 2, "el multiplicador no acumula exponencialmente")
        d = self.js(DRENAR_JS)
        self.assertGreaterEqual(d["t"], 0, f"la bola drena: {d}")
        self.assertEqual(d["bolas"], d["b0"] - 1, "drenar resta una bola")
        self.assertGreaterEqual(d["puntaje"], d["p0"], "la bola nueva conserva el puntaje")
        self.hasta_fase(["lanzamiento", "jugando"], 600)
        self.assertEqual(self.ej()["multiplicador"], 1, "×2 se mantiene hasta perder la bola (E2E-25)")
        r = self.bumper(1)
        self.assertEqual(r["primera"]["dp"], 100, "tras drenar el bumper vuelve a sumar 100")

    def test_ac07_tres_bolas_y_game_over(self):
        self.js(ZONA_JS)
        self.bumper(2)
        p = self.ej()["puntaje"]
        for k in range(3):
            self.assertGreaterEqual(self.hasta_fase(["lanzamiento", "jugando"], 600), 0)
            d = self.js(DRENAR_JS)
            self.assertGreaterEqual(d["t"], 0, f"drenaje {k + 1}: {d}")
            self.assertEqual(d["bolas"], 2 - k, f"drenaje {k + 1}: bolas restantes")
            self.assertGreaterEqual(d["puntaje"], p, "el puntaje se conserva entre bolas")
            p = d["puntaje"]
        self.assertGreaterEqual(self.hasta_fase(["fin"], 600), 0, "tercera pérdida: game over")
        self.page.keyboard.down("ArrowDown")
        self.ticks(90)
        self.page.keyboard.up("ArrowDown")
        self.ticks(120)
        e = self.ej()
        self.assertEqual((e["fase"], e["bolas"]), ("fin", 0), "sin cuarta bola tras el game over")

    def test_ac07_tilt_2s_sin_flippers_ni_puntos_y_enfriamiento(self):
        self.js(ZONA_JS)
        self.ticks(2)
        e = self.ej()
        reposo, mute0 = e["flippers"], self.hub()["mute"]
        b, r = e["bumpers"][0], e["bola"]["r"]
        self.js(COLOCAR_JS, [b["x"], b["y"] - b["r"] - r - 30, 0, 0])
        p0 = self.ej()["puntaje"]
        t0 = self.js(PIN_TICK_JS)
        self.page.keyboard.down("t")
        self.ticks(1)
        self.page.keyboard.up("t")
        self.ticks(1)
        e = self.ej()
        self.assertTrue(e["tilt"], "T activa el tilt")
        self.assertEqual(e["fase"], "tilt", "fase tilt")
        k = self.js(CONTACTO_JS, {"idx": 0, "n": 40})
        self.assertFalse(k["malo"])
        # Montaje de la prueba, no regla del producto: la distancia se muestrea una vez por tick y tras caer 30 px la bola
        # avanza ~4 px por tick, así que el contacto puede quedar entre dos muestras (defecto de suite n.º 12, 9 dic: con
        # 1,5 px fallaron 3 fábricas por menos de medio píxel).
        self.assertLessEqual(k["dmin"], k["br"] + k["r"] + 4.5, "la bola llega a tocar el bumper durante el tilt")
        self.assertEqual(self.ej()["puntaje"], p0, "durante el tilt no se otorgan puntos (la bola cae sobre un bumper)")
        self.page.keyboard.down("z")
        self.page.keyboard.down("m")
        self.ticks(12)
        f = self.ej()["flippers"]
        self.page.keyboard.up("z")
        self.page.keyboard.up("m")
        self.assertAlmostEqual(f["izq"], reposo["izq"], delta=0.05, msg="durante el tilt Z no mueve el flipper")
        self.assertAlmostEqual(f["der"], reposo["der"], delta=0.05, msg="durante el tilt M no mueve el flipper")
        self.assertTrue(self.ej()["tilt"], "el tilt sigue a los ~1 s")
        n = self.js(HASTA_SIN_TILT_JS, 400)
        self.assertGreaterEqual(n, 0, "el tilt termina")
        dur = self.js(PIN_TICK_JS) - t0
        self.assertTrue(114 <= dur <= 129, f"el tilt dura 2 s (120 ticks ±6): {dur}")
        self.assertNotEqual(self.ej()["fase"], "tilt")
        self.js(ZONA_JS)
        self.page.keyboard.down("z")
        self.page.keyboard.down("m")
        self.ticks(12)
        f = self.ej()["flippers"]
        self.page.keyboard.up("z")
        self.page.keyboard.up("m")
        self.ticks(30)
        self.assertGreater(abs(f["izq"] - reposo["izq"]), 0.2, "tras el tilt Z vuelve a mover el flipper")
        self.assertGreater(abs(f["der"] - reposo["der"]), 0.2, "tras el tilt M vuelve a mover el flipper")
        self.assertEqual(self.hub()["mute"], mute0, "M es flipper, nunca mute")
        # enfriamiento: a los ~3 s del primer tilt no se reactiva
        self.ticks(max(0, 180 - (self.js(PIN_TICK_JS) - t0)))
        self.js(ZONA_JS)
        self.tecla("t", ticks=1)
        self.assertFalse(self.ej()["tilt"], "el tilt no se reactiva antes de 5 s")
        # 5,5 s después del intento rechazado (8,5 s del primero) sí se activa
        self.ticks(330)
        self.js(ZONA_JS)
        self.tecla("t", ticks=1)
        self.assertTrue(self.ej()["tilt"], "pasado el enfriamiento, T vuelve a activar el tilt")

    def test_ac07_sin_tunneling_ni_nan_en_100_impactos(self):
        self.js(ZONA_JS)
        c = self.js(CANDIDATOS_JS)
        cands = sorted(c["res"], key=lambda k: abs(k["x0"] - c["d"]["x"]))[:5]
        self.assertGreaterEqual(len(cands), 3, f"la bola que cae sobre los flippers debe desviarse: {c}")
        vs = list(range(4, 24))  # 20 velocidades de llegada de 4 a 23 px/tick
        t = self.js(TUNEL_JS, {"cands": cands, "vs": vs})
        self.assertGreaterEqual(t["n"], 60)
        self.assertEqual(t["fallos"], [], f"la bola atraviesa flippers/elementos o da NaN ({len(t['fallos'])} de {t['n']})")
        p = self.js(PAREDES_JS)
        self.assertEqual(p["fallos"], [], f"la bola sale de la mesa o da NaN contra las paredes ({p['n']} lanzamientos)")
        g = self.ej()
        self.assertTrue(all(math.isfinite(g["bola"][k]) for k in ("x", "y", "vx", "vy")))

    def test_ac07_flipper_activo_impulsa_y_z_m_simultaneos(self):
        reposo = self.js(ZONA_JS)["flippers"]
        self.page.keyboard.down("z")
        self.page.keyboard.down("m")
        self.ticks(12)
        f = self.ej()["flippers"]
        self.page.keyboard.up("z")
        self.page.keyboard.up("m")
        self.ticks(30)
        self.assertGreater(abs(f["izq"] - reposo["izq"]), 0.2, "Z sube el flipper izquierdo (simultáneo con M)")
        self.assertGreater(abs(f["der"] - reposo["der"]), 0.2, "M sube el flipper derecho (simultáneo con Z)")
        for izq, der in (("ArrowLeft", "ArrowRight"),):
            self.page.keyboard.down(izq)
            self.page.keyboard.down(der)
            self.ticks(12)
            f = self.ej()["flippers"]
            self.page.keyboard.up(izq)
            self.page.keyboard.up(der)
            self.ticks(30)
            self.assertGreater(abs(f["izq"] - reposo["izq"]), 0.2, "← sube el flipper izquierdo")
            self.assertGreater(abs(f["der"] - reposo["der"]), 0.2, "→ sube el flipper derecho")
        c = self.js(CANDIDATOS_JS)
        cands = sorted(c["res"], key=lambda k: abs(k["x0"] - c["d"]["x"]))[:6]
        self.assertTrue(cands, f"no hay puntos de contacto sobre los flippers: {c}")
        mejor = None
        for cand in cands:
            # Pinball nuevo en cada punto: un intento previo puede dejar la partida en otro estado (defecto de suite del
            # 9 dic: desde el segundo punto, reposo y presionado medían lo mismo).
            self.menu()
            self.abrir_juego("pinball")
            tecla = "z" if cand["x0"] < c["d"]["x"] else "m"
            self.js(COLOCAR_JS, [cand["xc"], cand["yc"] - 1, 0, 0])
            pasivo = self.js(MEDIR_VY_JS, 15)
            self.ticks(30)
            self.js(COLOCAR_JS, [cand["xc"], cand["yc"] - 1, 0, 0])
            self.page.keyboard.down(tecla)
            activo = self.js(MEDIR_VY_JS, 15)
            self.page.keyboard.up(tecla)
            self.ticks(40)
            self.assertFalse(pasivo["malo"] or activo["malo"], "sin NaN en golpes de flipper")
            # PRD §6.1: el flipper presionado debe impulsar, no solo reflejar. Se exige una diferencia clara frente al
            # reposo; el umbral absoluto anterior (< -3 px/tick) no sale del PRD.
            if activo["minVy"] < pasivo["minVy"] - 2:
                mejor = (cand, pasivo, activo)
                break
        self.assertIsNotNone(mejor, "un flipper presionado debe impulsar la bola más que en reposo (no solo reflejar)")
