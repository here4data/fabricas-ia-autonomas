"""AC07 · PRD 07 §5.3, §5.5; AC-10, AC-11: CANICAZO.

Cubre, con ?manual=1, paso() y las fixtures 'tirar', 'canicas' y 'ronda': círculo (160, 120) r 80, canicas r 4 y tirita
r 5; ronda 1 con 6 canicas dentro del círculo separadas ≥ 10 px y 7 tiros; canicas, tiros, dorada (desde la 3) y
tapitas (desde la 4, hasta 3) por ronda; tiro a v = 60 + 300·p con roce de 120 px/s² (distancia v²/240); el tiro termina
cuando todas las rapideces bajan de 2 px/s; canica fuera del círculo al terminar el tiro = 100 y la segunda del mismo tiro
×2; sacar una canica por choque; "TE QUEDASTE" −50 con la tirita en reposo dentro; tapita inamovible; limpiar el círculo
con +50 por tiro sobrante y ronda siguiente; sin tiros con canicas en el círculo = fin; apuntar con ◀▶ a 80 px/s, ▲▼
a 90°/s entre −160° y −20° y carga de fuerza 0→1 en 1 s con vaivén; 2J alternado por tiro, tiros y puntajes separados,
bono de limpieza para ambos y ronda nueva empezando quien no tiró el último; fin con ambos sin tiros y resultados;
guion de 60 s determinista."""
import math

from base07 import Base, fn

CENTRO, RADIO = (160, 120), 80
NULO = (20, -160, 0)  # tiro débil desde x=20 hacia la izquierda: no toca nada y la tirita queda fuera del círculo

# Un tiro con la fixture 'tirar' (opcionalmente tras reemplazar las canicas): serie de [fase, rapidez máxima] por tick,
# último estado 'rodando', estado al terminar y dos ticks después.
TIRO_JS = fn("""if (arg.canicas) { J().fixture('canicas', arg.canicas); tick(); }
  const e0 = E(); J().fixture('tirar', arg.x, arg.a, arg.f);
  const serie = []; let ultimo = null, primero = null, k = 0, dTapita = Infinity;
  for (; k < 2400; k++) { tick(); const e = E(); const vs = [rap(e.tirita), ...e.canicas.map(rap)];
    for (const t of e.tapitas || []) dTapita = Math.min(dTapita, Math.hypot(e.tirita.x - t.x, e.tirita.y - t.y) - t.r - e.tirita.r);
    serie.push([e.fase, Math.max(...vs)]);
    if (e.fase === 'rodando') { ultimo = e; if (!primero) primero = e; }
    else if (ultimo || k > 5) break; }
  const fin = E(); tick(2); const luego = E();
  return {e0, primero, ultimo, fin, luego, serie, k, dTapita};""")
PONER_CANICAS_JS = fn("J().fixture('canicas', arg); tick(); return E();")
RONDA_JS = fn("J().fixture('ronda', arg); tick(); hasta(() => E().fase === 'apuntando', 300); return E();")
APUNTAR_JS = fn("""const n = E().turno || 1; const e0 = E(); const dir = e0.tirita.x > 160 ? 'izquierda' : 'derecha';
  ent(n, dir, true); const xs = []; for (let k = 1; k <= 26; k++) { tick(); xs.push(E().tirita.x); } ent(n, dir, false); tick();
  ent(n, 'arriba', true); const as = []; for (let k = 1; k <= 26; k++) { tick(); as.push(E().angulo); } ent(n, 'arriba', false); tick();
  ent(n, 'arriba', true); tick(150); const tope1 = E().angulo; ent(n, 'arriba', false); tick();
  ent(n, 'abajo', true); tick(150); const tope2 = E().angulo; ent(n, 'abajo', false); tick();
  ent(n, 'izquierda', true); tick(300); const xmin = E().tirita.x; ent(n, 'izquierda', false); tick();
  ent(n, 'derecha', true); tick(300); const xmax = E().tirita.x; ent(n, 'derecha', false); tick();
  return {xs, as, tope1, tope2, xmin, xmax, y: E().tirita.y};""")
CARGAR_JS = fn("""const n = E().turno || 1; ent(n, 'A', true); const fs = [], fases = [];
  for (let k = 1; k <= arg.n; k++) { tick(); const e = E(); fs.push(e.fuerza); fases.push(e.fase); }
  const p = E().fuerza; ent(n, 'A', false); tick(); const e = E();
  return {fs, fases, p, fase: e.fase, v: rap(e.tirita), a: e.angulo};""")


def fuera(c):
    return math.hypot(c["x"] - CENTRO[0], c["y"] - CENTRO[1]) > RADIO


class CanicazoBase(Base):
    def nuevo(self, modo="1J"):
        self.menu()
        self.abrir_cart("canicazo", modo)
        self.assertGreaterEqual(self.hasta_fase(["apuntando"], 300), 0, "CANICAZO llega a 'apuntando'")
        return self.ej()

    def tiro(self, x, a, f, canicas=None):
        r = self.js(TIRO_JS, {"x": x, "a": a, "f": f, "canicas": canicas})
        self.assertIsNotNone(r["primero"], f"la fixture tirar lanza la tirita (fase 'rodando'): {r['serie'][:5]}")
        return r


class Canicazo(CanicazoBase):
    def setUp(self):
        super().setUp()
        self.abrir_app(seed=41)

    def test_ac07_ronda_1_seis_canicas_siete_tiros(self):
        e = self.nuevo()
        self.assertEqual(e["circulo"], {"x": 160, "y": 120, "r": 80}, "círculo de centro (160, 120) y radio 80")
        self.assertEqual((e["ronda"], len(e["canicas"]), e["tiros"][0]), (1, 6, 7), "ronda 1: 6 canicas y ceil(0,75·6)+2 = 7 tiros")
        self.assertEqual(e["puntaje"][0], 0)
        for c in e["canicas"]:
            self.assertEqual(c["r"], 4, "canicas de radio 4")
            self.assertFalse(fuera(c), f"canica dentro del círculo: {c}")
        cs = e["canicas"]
        for i in range(len(cs)):
            for j in range(i + 1, len(cs)):
                self.assertGreaterEqual(math.hypot(cs[i]["x"] - cs[j]["x"], cs[i]["y"] - cs[j]["y"]), 10 - 1e-6,
                                        "canicas separadas al menos 10 px")
        self.assertEqual(e["tirita"]["r"], 5, "tirita de radio 5")
        self.assertAlmostEqual(e["tirita"]["y"], 222, delta=0.5, msg="la tirita se coloca sobre la raya y = 222")
        self.assertTrue(-160 <= e["angulo"] <= -20)
        self.assertEqual(e["tapitas"], [], "sin tapitas en la ronda 1")
        self.assertFalse(any(c["dorada"] for c in cs), "sin dorada en la ronda 1")
        e = self.nuevo("2J")
        self.assertEqual((e["tiros"], e["turno"]), ([7, 7], 1), "2J: 7 tiros cada uno y empieza J1")

    def test_ac07_canicas_tiros_dorada_y_tapitas_por_ronda(self):
        for n in (2, 3, 4, 6, 10):
            self.nuevo()
            e = self.js(RONDA_JS, n)
            self.assertEqual(e["ronda"], n, f"la fixture salta a la ronda {n}")
            base = min(14, 6 + 2 * (n - 1))
            cs = e["canicas"]
            doradas = [c for c in cs if c["dorada"]]
            if n < 3:
                self.assertEqual(len(cs), base, f"ronda {n}: {base} canicas")
                self.assertEqual(doradas, [], f"ronda {n}: sin dorada")
            else:
                self.assertEqual(len(doradas), 1, f"ronda {n}: una canica dorada")
                self.assertIn(len(cs), (base, base + 1), f"ronda {n}: {base} canicas (la dorada dentro o aparte)")
            tiros = math.ceil(0.75 * len(cs)) + 2
            self.assertIn(e["tiros"][0], {tiros, math.ceil(0.75 * base) + 2}, f"ronda {n}: tiros = ceil(0,75·canicas) + 2")
            if n < 4:
                self.assertEqual(e["tapitas"], [], f"ronda {n}: sin tapitas")
            elif n == 4:
                self.assertEqual(len(e["tapitas"]), 1, "ronda 4: 1 tapita")
            else:
                self.assertTrue(1 <= len(e["tapitas"]) <= 3, f"ronda {n}: tapitas hasta 3")
            for t in e["tapitas"]:
                self.assertEqual(t["r"], 6, "tapita de radio 6")
            for c in cs:
                self.assertFalse(fuera(c), f"ronda {n}: canica dentro del círculo")
        e = self.js(RONDA_JS, 12)
        self.assertLessEqual(len(e["tapitas"]), 3, "nunca más de 3 tapitas")

    def test_ac07_rapidez_inicial_y_roce(self):
        for f in (0.3, 0.5):
            self.nuevo()
            self.js(PONER_CANICAS_JS, [[160, 120]])
            r = self.tiro(40, -90, f)
            v0 = 60 + 300 * f
            p = r["primero"]["tirita"]
            self.assertAlmostEqual(rap(p), v0 - 2, delta=3, msg=f"p={f}: sale a 60 + 300·p = {v0} px/s (−2 px/s por tick de roce)")
            d = 222 - r["ultimo"]["tirita"]["y"]
            self.assertAlmostEqual(d, v0 ** 2 / 240, delta=4, msg=f"p={f}: recorre v²/(2·120) = {v0 ** 2 / 240:.1f} px (roce 120 px/s²)")
            self.assertAlmostEqual(r["ultimo"]["tirita"]["x"], 40, delta=1, msg="ángulo −90°: sale hacia arriba")

    def test_ac07_el_tiro_termina_bajo_2_px_s(self):
        self.nuevo()
        r = self.tiro(262, -135, 0.65, canicas=[[106.3, 66.3], [200, 120], [150, 150]])
        s = r["serie"]
        fin = next(i for i, (f, _) in enumerate(s) if f != "rodando" and i > 0)
        bajo = next((i for i, (f, v) in enumerate(s) if f == "rodando" and v < 2), fin)
        self.assertTrue(0 <= fin - bajo <= 2, f"el tiro termina cuando todas las rapideces < 2 px/s (±1 tick): bajo={bajo} fin={fin}")
        self.assertLess(s[fin - 1][1], 4, "el último tick rodando ya está cerca del reposo (2 px/s + 1 tick de roce)")
        self.assertGreaterEqual(max(v for _, v in s[:fin]), 2)

    def test_ac07_canicas_fuera_dan_100_y_la_segunda_200(self):
        self.nuevo()
        r = self.tiro(*NULO, canicas=[[30, 40], [290, 40], [160, 120], [130, 100]])
        e = r["luego"]
        self.assertTrue(fuera(r["ultimo"]["tirita"]), "la tirita termina fuera del círculo (sin TE QUEDASTE)")
        self.assertEqual(e["puntaje"][0] - r["e0"]["puntaje"][0], 100 + 200, "dos canicas fuera en el mismo tiro: 100 + 2·100")
        self.assertEqual(len(e["canicas"]), 2, "las canicas fuera se retiran al terminar el tiro")
        self.assertEqual(e["tiros"][0], r["e0"]["tiros"][0] - 1, "el tiro consume 1")

    def test_ac07_sacar_por_choque_y_te_quedaste(self):
        self.nuevo()
        r = self.tiro(*NULO, canicas=[[30, 40], [100, 160]])
        self.assertEqual(r["luego"]["puntaje"][0], 100, "una canica fuera: 100")
        r = self.tiro(160, -90, 0.24, canicas=[[110, 90], [210, 90]])
        self.assertFalse(fuera(r["ultimo"]["tirita"]), "la tirita queda en reposo dentro del círculo")
        self.assertEqual(r["luego"]["puntaje"][0], 50, "TE QUEDASTE: −50")
        self.assertEqual(len(r["luego"]["canicas"]), 2)
        r = self.tiro(262, -135, 0.65, canicas=[[106.3, 66.3], [220, 120]])
        self.assertFalse(fuera(r["ultimo"]["tirita"]), "tras el choque la tirita queda dentro")
        sacada = [c for c in r["ultimo"]["canicas"] if fuera(c)]
        self.assertEqual(len(sacada), 1, f"el choque saca la canica del borde: {r['ultimo']['canicas']}")
        self.assertEqual(r["luego"]["puntaje"][0], 50 + 100 - 50, "canica sacada +100 y TE QUEDASTE −50")
        self.assertEqual(len(r["luego"]["canicas"]), 1)
        r = self.tiro(160, -90, 0.24, canicas=[[110, 90]])
        self.tiro(160, -90, 0.24)
        self.tiro(160, -90, 0.24)
        self.assertEqual(self.ej()["puntaje"][0], 0, "TE QUEDASTE no baja de 0")

    def test_ac07_tapita_inamovible(self):
        self.nuevo()
        e = self.js(RONDA_JS, 4)
        self.assertEqual(len(e["tapitas"]), 1)
        t = e["tapitas"][0]
        x0 = max(20, min(300, t["x"]))
        a = math.degrees(math.atan2(t["y"] - 222, t["x"] - x0))
        a = max(-160, min(-20, a))
        # una canica dentro del círculo, lejos de la trayectoria, para que el tiro no limpie la ronda
        otra = max([(110, 90), (210, 90), (110, 150), (210, 150), (160, 60)],
                   key=lambda c: _dist_recta(c, (x0, 222), (t["x"], t["y"])))
        r = self.tiro(x0, a, 1.0, canicas=[list(otra)])
        self.assertLessEqual(r["dTapita"], 1.5, f"la tirita llega a tocar la tapita (distancia mínima {r['dTapita']:.2f})")
        t2 = r["ultimo"]["tapitas"][0]
        self.assertEqual((round(t2["x"], 6), round(t2["y"], 6)), (round(t["x"], 6), round(t["y"], 6)), "la tapita no se mueve")
        tray = r["ultimo"]["tirita"]
        self.assertGreater(abs(tray["x"] - x0) + abs(tray["y"] - 222), 1, "la tirita rodó")

    def test_ac07_limpiar_el_circulo_pasa_de_ronda_con_bono(self):
        self.nuevo()
        r = self.tiro(*NULO, canicas=[[30, 40]])
        self.assertGreaterEqual(self.js(fn("return hasta(() => E().ronda === 2, 600);")), 0, "limpiar el círculo pasa a la ronda 2")
        self.hasta_fase(["apuntando"], 600)
        e = self.ej()
        self.assertEqual(e["puntaje"][0], 100 + 50 * (r["e0"]["tiros"][0] - 1), "100 por la canica + 50 por cada tiro sobrante")
        self.assertEqual((len(e["canicas"]), e["tiros"][0]), (8, 8), "ronda 2: 8 canicas y ceil(0,75·8)+2 = 8 tiros")

    def test_ac07_sin_tiros_con_canicas_termina(self):
        e = self.nuevo()
        for i in range(e["tiros"][0]):
            self.assertNotEqual(self.ej()["fase"], "fin", f"con tiros la partida sigue (tiro {i + 1})")
            self.tiro(*NULO)
        self.assertGreaterEqual(self.hasta_fase(["fin"], 300), 0, "sin tiros con canicas en el círculo: fin")
        self.assertGreaterEqual(self.hasta_pantalla(["resultados"], 900), 0, "fin → resultados")

    def test_ac07_apuntar_y_cargar_con_teclas(self):
        self.nuevo()
        r = self.js(APUNTAR_JS)
        self.assertAlmostEqual(abs(r["xs"][25] - r["xs"][5]), 80 * 20 / 60, delta=2, msg=f"◀▶ mueven la tirita a 80 px/s: {r['xs']}")
        self.assertAlmostEqual(abs(r["as"][25] - r["as"][5]), 90 * 20 / 60, delta=1.6, msg=f"▲▼ giran la mira a 90°/s: {r['as']}")
        self.assertEqual(sorted([round(r["tope1"], 3), round(r["tope2"], 3)]), [-160, -20], "la mira gira entre −160° y −20°")
        self.assertAlmostEqual(r["xmin"], 20, delta=0.5, msg="la tirita no baja de x = 20")
        self.assertAlmostEqual(r["xmax"], 300, delta=0.5, msg="la tirita no pasa de x = 300")
        self.assertAlmostEqual(r["y"], 222, delta=0.5)
        self.nuevo()
        c = self.js(CARGAR_JS, {"n": 90})
        self.assertIn("cargando", c["fases"], "mantener A carga la fuerza")
        self.assertAlmostEqual(c["fs"][29], 0.5, delta=2 / 60, msg=f"la fuerza sube de 0 a 1 en 1 s: {c['fs'][25:35]}")
        self.assertAlmostEqual(max(c["fs"]), 1, delta=2 / 60)
        self.assertAlmostEqual(c["fs"][89], 0.5, delta=3 / 60, msg=f"y vuelve hacia 0 (vaivén): {c['fs'][85:]}")
        self.assertLess(c["fs"][89], c["fs"][70])
        self.assertEqual(c["fase"], "rodando", "al soltar A la tirita sale")
        self.assertAlmostEqual(c["v"], 60 + 300 * c["p"], delta=8, msg=f"sale a 60 + 300·p (p={c['p']:.3f}): {c['v']}")

    def test_ac07_guion_60_s_determinista(self):
        res = []
        for _ in range(2):
            self.recargar_app(seed=41)
            self.abrir_cart("canicazo")
            res.append(self.guion("canicazo", 1, 3600)["puntaje"])
        self.assertEqual(res[0], res[1], "misma semilla y entradas → mismo puntaje")
        self.recargar_app(seed=41)
        self.abrir_cart("canicazo", "2J")
        self.guion("canicazo", 2, 3600)
        self.assertEqual(self.excepciones, [])


class Canicazo2J(CanicazoBase):
    def setUp(self):
        super().setUp()
        self.abrir_app(seed=43)

    def test_ac07_2j_alterna_por_tiro_y_termina_con_ambos_sin_tiros(self):
        e = self.nuevo("2J")
        t0 = e["tiros"][0]
        esperado = [1, 2] * t0
        for i, turno in enumerate(esperado):
            e = self.ej()
            self.assertEqual(e["turno"], turno, f"tiro {i + 1}: se alterna por tiro ({e['tiros']})")
            antes = e["tiros"][:]
            r = self.tiro(*NULO)
            d = r["luego"]["tiros"]
            if i < len(esperado) - 1:
                self.assertEqual(d[turno - 1], antes[turno - 1] - 1, "el tiro gasta del jugador que tira")
                self.assertEqual(d[2 - turno], antes[2 - turno], "los tiros del otro no cambian")
        self.assertGreaterEqual(self.hasta_fase(["fin"], 300), 0, "con ambos sin tiros: fin")
        self.assertGreaterEqual(self.hasta_pantalla(["resultados"], 900), 0, "fin → resultados")

    def test_ac07_2j_puntajes_separados_y_bono_de_limpieza_para_ambos(self):
        e = self.nuevo("2J")
        t0 = e["tiros"][0]
        self.tiro(*NULO)  # J1
        e = self.ej()
        self.assertEqual((e["turno"], e["tiros"]), (2, [t0 - 1, t0]))
        r = self.tiro(*NULO, canicas=[[30, 40]])  # J2 saca la única canica y limpia el círculo
        self.assertGreaterEqual(self.js(fn("return hasta(() => E().ronda === 2, 600);")), 0, "limpiar pasa de ronda")
        self.hasta_fase(["apuntando"], 600)
        e = self.ej()
        self.assertEqual(e["puntaje"], [50 * (t0 - 1), 100 + 50 * (t0 - 1)],
                         "ambos reciben +50 por tiro sobrante propio; la canica es de J2")
        self.assertEqual(e["tiros"], [8, 8], "ronda 2 con tiros nuevos para ambos")
        self.assertEqual(e["turno"], 1, "la ronda nueva empieza quien no tiró el último (J1)")
        self.assertIsNotNone(r)


def _dist_recta(p, a, b):
    ax, ay = a
    bx, by = b
    dx, dy = bx - ax, by - ay
    return abs(dy * (p[0] - ax) - dx * (p[1] - ay)) / max(1e-9, math.hypot(dx, dy))


def rap(o):
    return math.hypot(o.get("vx", 0), o.get("vy", 0))
