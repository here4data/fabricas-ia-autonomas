"""AC08 · PRD 07 §6; AC-12, AC-19: controles independientes de 2 jugadores y táctil.

Cubre: en 2J de CALLE BRAVO, W A S D / F / G mueven y accionan solo a J1 y las flechas / K / L solo a J2, también
pulsadas a la vez; en 2J, Z no acciona a J1; en 1J las flechas, Z y X (y W A S D, F, G) controlan a J1; en los modos por
turnos solo actúa el jugador activo con sus teclas (ACRO-POP y CANICAZO); en una pantalla táctil sin keydown, el selector
de modo de CALLE BRAVO no ofrece 2J y muestra `aviso-2j-teclado`, mientras ACRO-POP sí ofrece 2J; tras un keydown el 2J
simultáneo vuelve a estar disponible; los botones táctiles de la carcasa mueven, accionan, pausan y, en los modos por
turnos, controlan al jugador activo; arrastrar sobre la pantalla mueve la lona de ACRO-POP. Teclas reales con
page.keyboard, toques reales vía CDP; la simulación avanza con ?manual=1 y paso()."""
import unicodedata

from base07 import Base, fn

JUG_JS = fn("const e = E(); if (!e.jugadores) return null; return e.jugadores.slice().sort((a, b) => a.n - b.n).map(p => C(p));")
A_PANTALLA_JS = """([x, y]) => { const c = document.querySelector('[data-testid="pantalla"]');
  const r = c.getBoundingClientRect(), s = getComputedStyle(c);
  const pl = (parseFloat(s.paddingLeft) || 0) + (parseFloat(s.borderLeftWidth) || 0);
  const pt = (parseFloat(s.paddingTop) || 0) + (parseFloat(s.borderTopWidth) || 0);
  const pr = (parseFloat(s.paddingRight) || 0) + (parseFloat(s.borderRightWidth) || 0);
  const pb = (parseFloat(s.paddingBottom) || 0) + (parseFloat(s.borderBottomWidth) || 0);
  const w = r.width - pl - pr, h = r.height - pt - pb; return [r.left + pl + x * w / 320, r.top + pt + y * h / 240]; }"""
CAER_JS = fn("""const e0 = E(); const n = e0.turno || 1; const v0 = e0.vidas[0] + e0.vidas[1];
  J().fixture('lanzarCentro'); tick(); const dir = E().lona.x > 160 ? 'izquierda' : 'derecha';
  ent(n, dir, true); const t = hasta(() => { const e = E(); return e.vidas[0] + e.vidas[1] < v0 || e.fase === 'fin'; }, 900);
  ent(n, dir, false); tick(); hasta(() => ['esperando', 'jugando', 'fin'].includes(E().fase), 600); return {t, e: E()};""")


def sin_tildes(s):
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn").upper()


class Controles(Base):
    def setUp(self):
        super().setUp()
        self.abrir_app(seed=51)

    def jug(self):
        return self.js(JUG_JS)

    def mantener(self, teclas, n=20):
        for k in teclas:
            self.page.keyboard.down(k)
        self.ticks(n)
        antes_de_soltar = self.jug()
        for k in teclas:
            self.page.keyboard.up(k)
        self.ticks(1)
        return antes_de_soltar

    def accion(self, teclas):
        """Pulsa las teclas a la vez, avanza 2 ticks y devuelve las acciones de los jugadores; luego deja que terminen."""
        for k in teclas:
            self.page.keyboard.down(k)
        self.ticks(2)
        acc = [p["accion"] for p in self.jug()]
        for k in teclas:
            self.page.keyboard.up(k)
        self.ticks(45)
        return acc

    def test_ac08_2j_teclas_de_j1_y_j2_por_separado_y_a_la_vez(self):
        self.abrir_cart("callebravo", "2J")
        j = self.jug()
        self.assertEqual([p["n"] for p in j], [1, 2])
        d1 = "d" if j[0]["x"] < 160 else "a"
        d2 = "ArrowRight" if j[1]["x"] < 160 else "ArrowLeft"
        j0 = self.jug()
        j1 = self.mantener([d1])
        self.assertGreater(abs(j1[0]["x"] - j0[0]["x"]), 20, f"{d1} mueve a J1")
        self.assertAlmostEqual(j1[1]["x"], j0[1]["x"], delta=0.5, msg=f"{d1} no mueve a J2")
        j0 = self.jug()
        j1 = self.mantener([d2])
        self.assertGreater(abs(j1[1]["x"] - j0[1]["x"]), 20, f"{d2} mueve a J2")
        self.assertAlmostEqual(j1[0]["x"], j0[0]["x"], delta=0.5, msg=f"{d2} no mueve a J1")
        j0 = self.jug()
        j1 = self.mantener([d1, d2])
        self.assertGreater(abs(j1[0]["x"] - j0[0]["x"]), 20, "pulsadas a la vez: J1 se mueve con sus teclas")
        self.assertGreater(abs(j1[1]["x"] - j0[1]["x"]), 20, "pulsadas a la vez: J2 se mueve con sus teclas")
        s1 = 1 if d1 == "d" else -1
        s2 = 1 if d2 == "ArrowRight" else -1
        self.assertGreater((j1[0]["x"] - j0[0]["x"]) * s1, 0, "J1 va en la dirección de su tecla")
        self.assertGreater((j1[1]["x"] - j0[1]["x"]) * s2, 0, "J2 va en la dirección de su tecla")
        acc = self.accion(["f"])
        self.assertEqual(acc[0], "puno", "F: puñetazo de J1")
        self.assertNotIn(acc[1], ("puno", "patada"), "F no acciona a J2")
        acc = self.accion(["k"])
        self.assertEqual(acc[1], "puno", "K: puñetazo de J2")
        self.assertNotIn(acc[0], ("puno", "patada"), "K no acciona a J1")
        acc = self.accion(["g"])
        self.assertEqual(acc[0], "patada", "G: patada de J1")
        acc = self.accion(["l"])
        self.assertEqual(acc[1], "patada", "L: patada de J2")
        acc = self.accion(["f", "l"])
        self.assertEqual(acc, ["puno", "patada"], "F y L a la vez: puñetazo de J1 y patada de J2")
        acc = self.accion(["w"])
        self.assertEqual(acc[0], "salta", "W: salta J1")
        self.assertNotEqual(acc[1], "salta", "W no hace saltar a J2")
        acc = self.accion(["ArrowUp"])
        self.assertEqual(acc[1], "salta", "↑: salta J2")
        self.assertNotEqual(acc[0], "salta", "↑ no hace saltar a J1 en 2J")
        acc = self.accion(["z"])
        self.assertNotIn(acc[0], ("puno", "patada"), "en 2J, Z no acciona a J1 (solo sus teclas)")

    def test_ac08_1j_flechas_z_x_y_wasd_mueven_a_j1(self):
        self.abrir_cart("callebravo", "1J")
        for teclas in (["ArrowRight"], ["ArrowLeft"], ["d"], ["a"]):
            j0 = self.jug()
            j1 = self.mantener(teclas)
            esperado = 1 if teclas[0] in ("ArrowRight", "d") else -1
            self.assertGreater((j1[0]["x"] - j0[0]["x"]) * esperado, 15, f"1J: {teclas[0]} mueve a J1")
        for k, a in (("z", "puno"), ("x", "patada"), ("f", "puno"), ("g", "patada"), ("ArrowUp", "salta"), ("w", "salta")):
            self.assertEqual(self.accion([k])[0], a, f"1J: {k} → {a} de J1")

    def test_ac08_turnos_solo_actua_el_jugador_activo(self):
        self.abrir_cart("acropop", "2J")
        e = self.ej()
        self.assertEqual((e["turno"], e["fase"]), (1, "esperando"), "ACRO-POP 2J: empieza J1 esperando A")
        self.tecla("k")
        self.assertEqual(self.ej()["fase"], "esperando", "K (A de J2) no lanza en el turno de J1")
        self.tecla("f")
        self.assertEqual(self.ej()["fase"], "jugando", "F (A de J1) lanza en su turno")
        x0 = self.ej()["lona"]["x"]
        self.mantener(["ArrowLeft" if x0 > 160 else "ArrowRight"], 10)
        self.assertAlmostEqual(self.ej()["lona"]["x"], x0, delta=0.5, msg="las flechas (J2) no mueven la lona en el turno de J1")
        self.mantener(["a" if x0 > 160 else "d"], 10)
        self.assertGreater(abs(self.ej()["lona"]["x"] - x0), 20, "A/D (J1) mueven la lona en su turno")
        r = self.js(CAER_JS)
        self.assertEqual(r["e"]["turno"], 2, "tras perder J1 una vida juega J2")
        self.tecla("f")
        self.assertEqual(self.ej()["fase"], "esperando", "F (J1) no lanza en el turno de J2")
        self.tecla("k")
        self.assertEqual(self.ej()["fase"], "jugando", "K (J2) lanza en su turno")
        x0 = self.ej()["lona"]["x"]
        self.mantener(["a" if x0 > 160 else "d"], 10)
        self.assertAlmostEqual(self.ej()["lona"]["x"], x0, delta=0.5, msg="A/D (J1) no mueven la lona en el turno de J2")
        self.mantener(["ArrowLeft" if x0 > 160 else "ArrowRight"], 10)
        self.assertGreater(abs(self.ej()["lona"]["x"] - x0), 20, "las flechas (J2) mueven la lona en su turno")
        # CANICAZO 2J
        self.menu()
        self.abrir_cart("canicazo", "2J")
        self.hasta_fase(["apuntando"], 300)
        x0 = self.ej()["tirita"]["x"]
        self.mantener(["ArrowLeft" if x0 > 160 else "ArrowRight"], 15)
        self.assertAlmostEqual(self.ej()["tirita"]["x"], x0, delta=0.5, msg="CANICAZO: las flechas (J2) no mueven la tirita de J1")
        self.mantener(["a" if x0 > 160 else "d"], 15)
        self.assertGreater(abs(self.ej()["tirita"]["x"] - x0), 10, "CANICAZO: A/D mueven la tirita de J1")


class ControlesTactil(Base):
    ancho, alto = 390, 844
    tactil = True

    def setUp(self):
        super().setUp()
        self.abrir_app(seed=53)

    def centro(self, tid):
        el = self.tid(tid)
        el.scroll_into_view_if_needed()
        b = el.bounding_box()
        return b["x"] + b["width"] / 2, b["y"] + b["height"] / 2

    def tocar(self, tid):
        self.tid(tid).tap()
        self.raf()
        self.ticks(2)

    def mantener_toque(self, puntos, n):
        cdp = self.ctx.new_cdp_session(self.page)
        cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [
            {"x": x, "y": y, "id": i, "radiusX": 4, "radiusY": 4, "force": 1} for i, (x, y) in enumerate(puntos)]})
        self.raf()
        self.ticks(n)
        e = self.ej()
        cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        cdp.detach()
        self.raf()
        self.ticks(1)
        return e

    def test_ac08_tactil_sin_teclado_2j_simultaneo_deshabilitado(self):
        self.assertTrue(self.js("() => matchMedia('(pointer: coarse)').matches"), "el contexto es una pantalla táctil")
        for _ in range(4):
            if self.h()["seleccion"] == 0:
                break
            self.tocar("btn-izquierda")
        self.assertEqual(self.h()["seleccion"], 0, "◀ táctil llega a CALLE BRAVO")
        self.tocar("btn-a")
        self.assertGreaterEqual(self.hasta_pantalla(["modo"], 120), 0, "A táctil abre el selector de modo")
        h = self.h()
        self.assertEqual(h["cartucho"], "callebravo")
        self.assertNotIn("2J", h["modosDisponibles"], "táctil sin teclado: 2J simultáneo no disponible")
        self.assertIn("1J", h["modosDisponibles"])
        self.assertTrue(self.tid("aviso-2j-teclado").is_visible(), "aviso-2j-teclado visible")
        self.assertIn("USA TECLADO", sin_tildes(self.tid("aviso-2j-teclado").inner_text()),
                      "el aviso dice 2J SIMULTANEO: USA TECLADO")
        for veces in (1, 2):
            for _ in range(veces):
                self.tocar("btn-abajo")
            self.tocar("btn-a")
            self.hasta_pantalla(["juego", "reto"], 150)
            self.assertNotEqual(self.h()["modo"] if self.h()["pantalla"] == "juego" else None, "2J",
                                "no se puede iniciar el 2J simultáneo sin teclado")
            self.tocar("btn-menu")
            self.hasta_pantalla(["selector"], 60)
            self.tocar("btn-a")
            self.hasta_pantalla(["modo"], 120)
        self.tocar("btn-b")
        self.hasta_pantalla(["selector"], 60)
        self.tocar("btn-derecha")
        self.assertEqual(self.h()["seleccion"], 1)
        self.tocar("btn-a")
        self.hasta_pantalla(["modo"], 120)
        h = self.h()
        self.assertEqual(h["cartucho"], "acropop")
        self.assertIn("2J", h["modosDisponibles"], "ACRO-POP 2J por turnos sí se ofrece en táctil")
        self.assertFalse(self.tid("aviso-2j-teclado").is_visible(), "el aviso solo aplica a CALLE BRAVO")
        self.page.keyboard.press("Shift")
        self.ticks(1)
        self.tocar("btn-b")
        self.hasta_pantalla(["selector"], 60)
        self.tocar("btn-izquierda")
        self.tocar("btn-a")
        self.hasta_pantalla(["modo"], 120)
        h = self.h()
        self.assertEqual(h["cartucho"], "callebravo")
        self.assertIn("2J", h["modosDisponibles"], "tras un keydown hay teclado: 2J simultáneo disponible")
        self.assertFalse(self.tid("aviso-2j-teclado").is_visible(), "con teclado detectado no hay aviso")

    def test_ac08_botones_tactiles_mueven_y_accionan(self):
        self.abrir_cart("callebravo", "1J")
        e0 = self.ej()
        x0 = e0["jugadores"][0]["x"]
        b = "btn-derecha" if x0 < 160 else "btn-izquierda"
        e = self.mantener_toque([self.centro(b)], 20)
        self.assertGreater(abs(e["jugadores"][0]["x"] - x0), 20, f"mantener {b} mueve a J1")
        for tid, accion in (("btn-a", "puno"), ("btn-b", "patada"), ("btn-arriba", "salta")):
            self.tid(tid).tap()
            self.raf()
            self.ticks(2)
            self.assertEqual(self.ej()["jugadores"][0]["accion"], accion, f"{tid} táctil → {accion}")
            self.ticks(45)
        self.tocar("btn-start")
        self.assertEqual(self.ej()["fase"], "pausa", "START táctil pausa")
        self.tocar("btn-start")
        self.assertEqual(self.ej()["fase"], "jugando", "START táctil reanuda")
        # turnos: los botones controlan al jugador activo
        self.menu()
        self.abrir_cart("acropop", "2J")
        self.tocar("btn-a")
        self.assertEqual(self.ej()["fase"], "jugando", "A táctil lanza a J1")
        r = self.js(CAER_JS)
        self.assertEqual((r["e"]["turno"], r["e"]["fase"]), (2, "esperando"), "turno de J2 esperando A")
        self.tocar("btn-a")
        self.assertEqual(self.ej()["fase"], "jugando", "en su turno, A táctil lanza a J2")
        x0 = self.ej()["lona"]["x"]
        e = self.mantener_toque([self.centro("btn-izquierda" if x0 > 160 else "btn-derecha")], 10)
        self.assertGreater(abs(e["lona"]["x"] - x0), 20, "la cruceta táctil mueve la lona del jugador activo")

    def test_ac08_arrastrar_en_la_pantalla_mueve_la_lona(self):
        self.abrir_cart("acropop", "1J")
        self.js(fn("tap(1, 'A'); tick(2); return true;"))
        e = self.ej()
        x0 = e["lona"]["x"]
        destino = 60 if x0 > 160 else 260
        p0 = self.js(A_PANTALLA_JS, [x0, 210])
        p1 = self.js(A_PANTALLA_JS, [destino, 210])
        cdp = self.ctx.new_cdp_session(self.page)
        cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": p0[0], "y": p0[1], "id": 0}]})
        self.ticks(2)
        for i in range(1, 11):
            x = p0[0] + (p1[0] - p0[0]) * i / 10
            cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x, "y": p0[1], "id": 0}]})
            self.raf()
            self.ticks(2)
        self.ticks(30)
        x1 = self.ej()["lona"]["x"]
        cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        cdp.detach()
        self.assertLess(abs(x1 - destino), abs(x0 - destino) - 50, f"arrastrar mueve la lona hacia el dedo: {x0} → {x1} (destino {destino})")
