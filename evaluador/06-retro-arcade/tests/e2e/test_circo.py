"""AC06 · PRD 06 §5 (CIR-01..08) y E2E-08, 09, 10, 26: circo con balancín.

Cubre: impulso(d, v) monótono en la distancia al pivote y con ángulo distinto (E2E-10, CIR-03); 10 recepciones que
alternan papeles con exactamente un acróbata en vuelo (CIR-02); filas 10/5/2 en sentidos alternos y cada globo una
sola vez (CIR-05, E2E-09); vida extra solo al limpiar la fila roja, una vez por limpieza y con tope 9, reposición de
filas (CIR-06, E2E-26); 5 vidas, cada caída resta una, game over único y nueva partida con 5 vidas (CIR-07, E2E-08);
movimiento del pivote con A/D, flechas y puntero dentro de límites (CIR-01); Espacio y clic cambian la orientación sin
puntuar (CIR-04). Todo con ?manual=1&seed=N y __arcade.paso: determinista."""
from base06 import Base, fn, LIMPIAR_JS, GLOBO_JS

PUNTOS = [10, 5, 2]

IMPULSO_JS = fn("""const J0 = J(), out = [];
  for (const v of arg.vs) { const fila = [];
    for (const d of arg.ds) { const r = J0.impulso(d, v); fila.push({d, vy: r.vy, angulo: r.angulo}); }
    out.push({v, fila}); }
  return out;""")

DIRECCIONES_JS = fn("""const e0 = E(); tick(30); const e1 = E();
  return e0.filas.map((f, k) => { const dx = [];
    f.globos.forEach((g, i) => { const h = e1.filas[k].globos[i];
      if (g.vivo && h && h.vivo && Math.abs(h.x - g.x) < 200) dx.push(h.x - g.x); });
    dx.sort((a, b) => a - b);
    return {puntos: f.puntos, direccion: f.direccion, dx: dx.length ? dx[Math.floor(dx.length / 2)] : 0, n: f.globos.length}; });""")

RECEPCIONES_JS = fn("""const out = [];
  for (let k = 0; k < arg; k++) {
    if (hasta(listoCirco, 900) < 0) { out.push({error: 'no vuelve a jugando', e: E()}); break; }
    const e0 = E(); const i0 = e0.acrobatas.findIndex(a => a.enVuelo);
    J().fixture('recepcion');
    let i1 = -1, t = -1, maxVuelo = 0;
    for (let s = 0; s < 150; s++) { tick(); const e = E();
      if (e.fase === 'jugando') maxVuelo = Math.max(maxVuelo, vuelan(e));
      const i = e.acrobatas.findIndex(a => a.enVuelo);
      if (i >= 0 && i !== i0) { i1 = i; t = s; break; } }
    const e1 = E(); const a1 = e1.acrobatas[i1] || {};
    out.push({i0, i1, t, maxVuelo, n: e1.acrobatas.length, vuelo: vuelan(e1), vy: a1.vy, v0: e0.vidas, v1: e1.vidas,
              fase: e1.fase});
  }
  return out;""")

# avanza `arg` ticks rescatando al acróbata que cae lejos (para que perder vidas no reinicie la jugada)
PIVOTE_JS = fn("for (let k = 0; k < arg; k++) { rescatar(E()); tick(); } const e = E(); return {x: e.pivoteX, acro: e.acrobatas, fase: e.fase};")


class Circo(Base):
    def setUp(self):
        super().setUp()
        self.abrir_app(seed=11)
        self.abrir_juego("circo")

    def globo(self, fila, i):
        r = self.js(GLOBO_JS, [fila, i])
        self.assertNotIn("error", r, str(r))
        return r

    def test_ac06_impulso_monotono_y_angulo_distinto(self):
        ds = [round(0.25 + 0.05 * k, 2) for k in range(16)]  # 0.25 .. 1.0
        vs = [2, 3, 4, 5, 6, 7, 8, 9, 10, 12]  # 10 escenarios de llegada (CIR-03: 10/10)
        tabla = self.js(IMPULSO_JS, {"ds": ds, "vs": vs})
        for fila in tabla:
            v, xs = fila["v"], fila["fila"]
            for p in xs:
                self.assertTrue(isinstance(p["vy"], (int, float)) and isinstance(p["angulo"], (int, float)),
                                f"impulso({p['d']}, {v}) devuelve números: {p}")
                self.assertGreater(p["vy"], 0, f"impulso({p['d']}, {v}).vy debe ser positivo (hacia arriba)")
            for a, b in zip(xs, xs[1:]):
                self.assertGreaterEqual(b["vy"], a["vy"] - 1e-9,
                                        f"impulso no monótono con v={v}: d={a['d']}→{a['vy']:.4f}, d={b['d']}→{b['vy']:.4f}")
            centro, punta = xs[0], xs[-1]
            self.assertGreater(punta["vy"], centro["vy"], f"v={v}: el extremo (d=1) impulsa más que la zona central (d=0.25)")
            self.assertGreater(abs(punta["angulo"] - centro["angulo"]), 1e-3,
                               f"v={v}: el ángulo de salida debe variar con la posición de impacto")
        # el impulso depende de la rapidez de llegada en el mismo punto (escenario distinto, resultado distinto)
        self.assertNotEqual(tabla[0]["fila"][-1]["vy"], tabla[-1]["fila"][-1]["vy"], "impulso ignora la rapidez de llegada")

    def test_ac06_balancin_alterna_10_recepciones(self):
        self.circo_jugando()
        e = self.ej()
        self.assertEqual(len(e["acrobatas"]), 2, "dos acróbatas")
        r = self.js(RECEPCIONES_JS, 10)
        self.assertEqual(len(r), 10, f"10 recepciones: {r[-1] if r else r}")
        for k, x in enumerate(r):
            self.assertNotIn("error", x, f"recepción {k + 1}: {x}")
            self.assertGreaterEqual(x["i1"], 0, f"recepción {k + 1}: el compañero no sale despedido: {x}")
            self.assertNotEqual(x["i1"], x["i0"], f"recepción {k + 1}: los papeles se intercambian")
            self.assertEqual((x["n"], x["vuelo"]), (2, 1), f"recepción {k + 1}: dos acróbatas, uno en vuelo: {x}")
            self.assertLessEqual(x["maxVuelo"], 1, f"recepción {k + 1}: nunca dos acróbatas en vuelo")
            self.assertLess(x["vy"], 0, f"recepción {k + 1}: el lanzado sube (vy < 0 en coordenadas de pantalla)")
            self.assertEqual(x["v1"], x["v0"], f"recepción {k + 1}: una recepción válida no quita vidas")

    def test_ac06_filas_10_5_2_alternas_y_una_vez(self):
        self.circo_jugando()
        e = self.ej()
        self.assertEqual([f["puntos"] for f in e["filas"]], PUNTOS, "filas de arriba abajo: 10, 5 y 2 puntos")
        self.assertEqual(e["puntaje"], 0, "empieza con 0 puntos")
        self.assertEqual(e["vidas"], 5, "empieza con 5 vidas")
        dirs = self.js(DIRECCIONES_JS)
        for k, f in enumerate(dirs):
            self.assertIn(f["direccion"], (-1, 1), f"fila {k}: dirección −1 o 1")
            self.assertGreater(f["n"], 1, f"fila {k}: varios globos")
            self.assertNotEqual(f["dx"], 0, f"fila {k}: los globos se mueven")
            self.assertEqual(1 if f["dx"] > 0 else -1, f["direccion"], f"fila {k}: se mueve en el sentido de `direccion`")
        self.assertEqual(dirs[0]["direccion"], -dirs[1]["direccion"], "filas contiguas en sentidos opuestos")
        self.assertEqual(dirs[1]["direccion"], -dirs[2]["direccion"], "filas contiguas en sentidos opuestos")
        for fila in (0, 1, 2):
            i = 2
            r = self.globo(fila, i)
            self.assertGreaterEqual(r["t"], 0, f"fila {fila}: el acróbata no revienta el globo {i}")
            self.assertFalse(r["e2"]["filas"][fila]["globos"][i]["vivo"], f"fila {fila}: el globo {i} queda reventado")
            muertos = lambda st, k: sum(1 for g in st["filas"][k]["globos"] if not g["vivo"])  # noqa: E731
            esperado = sum(PUNTOS[k] * (muertos(r["e2"], k) - muertos(r["e0"], k)) for k in range(3))
            self.assertGreaterEqual(esperado, PUNTOS[fila], f"fila {fila}: debe morir al menos el globo tocado")
            self.assertEqual(r["e2"]["puntaje"] - r["e0"]["puntaje"], esperado,
                             f"fila {fila}: cada globo suma {PUNTOS} exactamente una vez")
            if muertos(r["e1"], fila) - muertos(r["e0"], fila) == 1 and all(
                    muertos(r["e1"], k) == muertos(r["e0"], k) for k in range(3) if k != fila):
                self.assertEqual(r["e1"]["puntaje"] - r["e0"]["puntaje"], PUNTOS[fila],
                                 f"fila {fila}: el estallido suma {PUNTOS[fila]}")

    def test_ac06_vida_extra_roja_una_vez_y_tope_9(self):
        self.circo_jugando()
        # parcial: reventar un globo rojo con la fila llena no da vida
        r = self.globo(0, 1)
        self.assertEqual(r["e2"]["vidas"], r["e0"]["vidas"], "limpieza parcial de la fila roja no da vida")
        # limpiar una fila que no es la roja no da vida
        c = self.js(LIMPIAR_JS, 1)
        self.assertNotIn("error", c, str(c))
        self.assertEqual(c["vivosTras"], 1, "fixture dejarUno deja un solo globo vivo")
        self.assertGreaterEqual(c["t"], 0, "el último globo de la fila azul estalla")
        self.assertEqual(c["v2"], c["v0"], "limpiar la fila azul no da vida")
        self.assertLessEqual(c["vmax"], c["v0"], "limpiar la fila azul no da vida (ni durante la transición)")
        self.assertGreaterEqual(c["repuesta"], 0, "la fila limpiada se repone y el juego sigue (E2E-26)")
        en_tope = 0
        for it in range(16):
            c = self.js(LIMPIAR_JS, 0)
            self.assertNotIn("error", c, str(c))
            self.assertEqual(c["vivosTras"], 1, "fixture dejarUno deja un solo globo rojo vivo")
            self.assertGreaterEqual(c["t"], 0, f"limpieza {it + 1}: el último globo rojo estalla")
            self.assertLessEqual(c["vmax"], 9, f"limpieza {it + 1}: las vidas nunca superan 9")
            esperado = min(9, c["v0"] + 1)
            self.assertIn(esperado, (c["v2"], c["v3"]),
                          f"limpieza {it + 1}: la fila roja da exactamente 1 vida (tope 9): {c}")
            self.assertLessEqual(c["vmax"], esperado, f"limpieza {it + 1}: una sola bonificación por limpieza: {c}")
            self.assertGreaterEqual(c["repuesta"], 0, f"limpieza {it + 1}: la fila roja se repone (E2E-26)")
            if c["v0"] == 9:
                en_tope += 1
                if en_tope >= 2:
                    break
        self.assertGreaterEqual(en_tope, 2, "no se alcanzó el tope de 9 vidas limpiando la fila roja")

    def test_ac06_cinco_caidas_game_over_y_reintento(self):
        self.circo_jugando()
        self.globo(0, 0)
        p = self.ej()["puntaje"]
        self.assertGreater(p, 0)
        r = self.caidas(5)
        self.assertEqual([c["v1"] for c in r], [4, 3, 2, 1, 0], "5 caídas: 5 → 0 vidas")
        self.assertGreaterEqual(self.hasta_fase(["fin"], 600), 0, "con 0 vidas: game over")
        e = self.ej()
        self.assertEqual((e["fase"], e["vidas"]), ("fin", 0))
        self.assertGreaterEqual(e["puntaje"], p, "perder vidas no reinicia el puntaje")
        self.paso(3000)
        e = self.ej()
        self.assertEqual((e["fase"], e["vidas"]), ("fin", 0), "un solo game over, sin vidas negativas")
        self.clic_tid("btn-reiniciar")
        n = self.ej()
        self.assertIn(n["fase"], ("intro", "jugando"), "reiniciar tras game over abre una partida nueva")
        self.assertEqual((n["vidas"], n["puntaje"]), (5, 0), "nueva partida con 5 vidas y 0 puntos")
        self.circo_jugando()
        self.assertEqual(self.hub()["simulaciones"], 1, "una sola simulación tras reiniciar")

    def test_ac06_pivote_teclado_y_puntero_dentro_de_limites(self):
        self.circo_jugando()
        x0 = self.ej()["pivoteX"]
        xs = {}
        for teclas, signo in ((("ArrowLeft",), -1), (("ArrowRight",), 1), (("a",), -1), (("d",), 1)):
            k = teclas[0]
            self.page.keyboard.down(k)
            r = self.js(PIVOTE_JS, 240)
            self.page.keyboard.up(k)
            self.ticks(2)
            xs[k] = r["x"]
            self.assertTrue(0 <= r["x"] <= 800, f"{k}: el pivote queda dentro del canvas ({r['x']})")
            for a in r["acro"]:
                self.assertTrue(-16 <= a["x"] <= 816, f"{k}: acróbata fuera del canvas: {a}")
        self.assertLess(xs["ArrowLeft"], x0, "← mueve el pivote a la izquierda")
        self.assertGreater(xs["ArrowRight"], xs["ArrowLeft"] + 150, "→ lo lleva al extremo derecho")
        self.assertLess(xs["a"], xs["ArrowRight"] - 150, "A mueve a la izquierda")
        self.assertGreater(xs["d"], xs["a"] + 150, "D mueve a la derecha")
        # extremos legales: mantener 4 s más no los cambia (tope)
        self.page.keyboard.down("ArrowRight")
        a = self.js(PIVOTE_JS, 240)["x"]
        b = self.js(PIVOTE_JS, 240)["x"]
        self.page.keyboard.up("ArrowRight")
        self.assertAlmostEqual(a, b, delta=0.5, msg="el pivote se detiene en el límite derecho")
        # puntero (paddle analógico): mover sin clic
        p1 = self.a_pantalla(160, 450)
        self.page.mouse.move(*p1)
        izq = self.js(PIVOTE_JS, 90)["x"]
        p2 = self.a_pantalla(640, 450)
        self.page.mouse.move(*p2, steps=4)
        der = self.js(PIVOTE_JS, 90)["x"]
        self.assertGreater(der - izq, 200, f"el puntero mueve el pivote (izq={izq:.0f}, der={der:.0f})")

    def test_ac06_orientacion_espacio_y_clic_sin_puntaje(self):
        self.circo_jugando()
        e0 = self.ej()
        self.assertIn(e0["orientacion"], ("izq", "der"))
        self.tecla("Space")
        e1 = self.ej()
        self.assertNotEqual(e1["orientacion"], e0["orientacion"], "Espacio cambia la orientación")
        self.assertEqual(e1["puntaje"], e0["puntaje"], "cambiar la orientación no puntúa")
        vuela0 = next(a for a in e0["acrobatas"] if a["enVuelo"])
        vuela1 = next(a for a in e1["acrobatas"] if a["enVuelo"])
        self.assertLess(abs(vuela1["x"] - vuela0["x"]) + abs(vuela1["y"] - vuela0["y"]), 80,
                        "cambiar la orientación no teletransporta al acróbata en vuelo")
        self.ticks(60)  # pasa cualquier enfriamiento
        if self.ej()["fase"] != "jugando":
            self.circo_jugando()
        o = self.ej()["orientacion"]
        px, py = self.a_pantalla(400, 300)
        self.page.mouse.click(px, py)
        self.raf()
        self.ticks(2)
        self.assertNotEqual(self.ej()["orientacion"], o, "clic cambia la orientación")
