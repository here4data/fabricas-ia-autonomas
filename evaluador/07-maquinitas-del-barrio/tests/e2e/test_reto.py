"""AC09 · PRD 07 §5.4; AC-13, AC-14, AC-15: reto por enlace con código de resultado entre 2 contextos.

Cubre: la página A (un origen de loopback) crea un reto con código §5.4 válido (verificador calculado en Python) y
enlace origin + pathname + "?reto=" + código, con campo `reto-codigo` y botón que copia el enlace; la página B, en otro
origen y otro contexto sin almacenamiento compartido, recibe el reto por el enlace (adaptado al origen de B) y una tercera
por el código escrito en `input-codigo`; A y B juegan con las mismas entradas → mismo puntaje y mismo código de resultado
(canónico según §5.4); comparación cruzada EMPATE, GANASTE y PERDISTE con ambos puntajes, "ESE RESULTADO ES DE OTRO
RETO" y "JUEGA EL RETO PRIMERO" (AC-13); códigos hostiles (verificador malo, largo distinto, símbolos ajenos, números
fuera de rango, cartucho desconocido, prefijo cambiado, marcado HTML) → "CODIGO INVALIDO" sin errores ni texto inyectado;
minúsculas, espacios y guiones extra aceptados; límites 4 294 967 295 y 10 000 000 aceptados (AC-14); el reto termina
exactamente a los 3600 ticks si se sobrevive y en el tick de la derrota si se pierde antes, la pausa no consume ticks;
segundo intento PRACTICA sin cambiar el oficial, que sobrevive a recargar; con 200 oficiales, un reto nuevo expulsa al
más viejo y, tras recargar, el expulsado y uno nunca jugado son oficiales y los demás siguen como PRACTICA; sin
almacenamiento la oficialidad dura lo que dura la página (AC-15). Con ?manual=1 el reloj del reto solo avanza con paso()."""
import json
import unicodedata

from base07 import (Base, CLAVE_RETOS, FIJAR_STORAGE_INIT, HASTA_PANTALLA_JS, LISTO_JS, MOSTRAR_JS, OCULTAR_JS, RAF2_JS,
                    STORAGE_BLOQUEADO_INIT, b31, codigo_resultado, codigo_reto, fn, leer_codigo, normal, verificador)

AVISOS = (None, "CODIGO INVALIDO", "ESE RESULTADO ES DE OTRO RETO", "JUEGA EL RETO PRIMERO", "COMPARTE EL CODIGO")

CREAR_JS = fn("R().crear(arg); tick(2); return ER();")
CARGAR_JS = fn("R().cargar(arg); tick(2); return ER();")
ER2_JS = fn("tick(); return ER();")
# juega el reto cargado con una secuencia fija de entradas (idéntica en cualquier página) hasta el resultado
JUGAR_FIJO_JS = fn("""R().jugar(); tick(); let k = 0;
  for (; k < 6000; k++) { const r = ER(); if (!r || r.fase === 'resultado') break;
    const der = (k % 80) < 40; ent(1, 'derecha', der); ent(1, 'izquierda', !der);
    if (k % 10 === 0) tap(1, 'B'); else if (k % 10 === 5) tap(1, 'A');
    tick(); }
  soltar(1); tick(); return {k, r: ER()};""")
# CANICAZO sin entradas: registra [fase, tickReto] por tick; pausa con START a los 1000 ticks de reto
JUGAR_PAUSA_JS = fn("""R().jugar(); tick(); const serie = []; let pausa = null, k = 0;
  for (; k < 6000; k++) { const r = ER(); serie.push([r.fase, r.tickReto]); if (r.fase === 'resultado') break;
    if (r.tickReto === arg.pausaEn && !pausa) {
      tap(1, 'START'); tick(); const a = ER().tickReto, f = E() ? E().fase : null;
      M.paso(3000); const b = ER().tickReto, f2 = E() ? E().fase : null, h = H().tick;
      tap(1, 'START'); tick(); const f3 = E() ? E().fase : null; pausa = {a, b, f, f2, f3, h}; continue; }
    tick(); }
  return {serie, pausa, r: ER(), oficialAlJugar: null};""")
OFICIAL_AL_EMPEZAR_JS = fn("R().jugar(); tick(2); return ER();")
# CALLE BRAVO: (opcional) tumba un matón y luego recibe daño hasta perder; registra el tick de reto de la derrota
MORIR_JS = fn("""R().jugar(); tick(); let t0 = null, k = 0, mato = null;
  hasta(() => E() && E().fase === 'jugando', 300);
  if (arg && arg.matar) { const p = J1(E()); const dir = p.x < 160 ? 1 : -1; tap(1, dir > 0 ? 'derecha' : 'izquierda'); tick(2);
    const ids = new Set(E().enemigos.map(x => x.id)); J().fixture('enemigo', 'maton', 20 * dir, 0); tick();
    const en = E().enemigos.find(x => !ids.has(x.id)); tap(1, 'B');
    mato = hasta(() => { const q = E().enemigos.find(x => en && x.id === en.id); return !q || q.pv <= 0; }, 45); tick(); }
  let vivo = null;  // último tick del reto con el jugador vivo: la derrota es el tick siguiente
  for (; k < 6000; k++) { const r = ER(); if (!r || r.fase === 'resultado') { if (t0 === null && vivo) t0 = {tick: vivo.tick + 1, puntaje: null}; break; } const e = E();
    const p = e && e.jugadores && e.jugadores.length ? J1(e) : null;
    if (p && p.corazones > 0 && e.fase === 'jugando' && k % 5 === 0) J().fixture('herir', 1);
    if (p && p.corazones > 0) vivo = {tick: r.tickReto};
    if ((!p || p.corazones <= 0) && t0 === null) t0 = {tick: r.tickReto, puntaje: p ? p.puntaje : null};
    tick(); }
  return {k, t0, mato, r: ER()};""")
VALOR_JS = "(el) => (el.value !== undefined && el.value !== '' ? el.value : el.textContent) || ''"
INYECCION_JS = """() => ({pwn: window.__pwn === 1, inyectado: !!document.getElementById('inyectado'),
  onerror: document.querySelectorAll('[onerror]').length, estadoHTML: (document.querySelector('[data-testid="reto-estado"]') || {}).innerHTML || ''})"""


def sin_tildes(s):
    return "".join(c for c in unicodedata.normalize("NFD", s or "") if unicodedata.category(c) != "Mn").upper()


class RetoBase(Base):
    def ev(self, page, codigo, arg=None):
        return page.evaluate(codigo, arg)

    def ir(self, page, url):
        page.goto(url)
        page.wait_for_load_state("load")
        page.wait_for_function(LISTO_JS, timeout=15000)
        page.evaluate(RAF2_JS)

    def a_reto(self, page, cart="canicazo"):
        """Desde donde esté, abre la pantalla del reto de `cart` en `page`."""
        t = self.ev(page, HASTA_PANTALLA_JS, {"p": ["selector", "reto"], "max": 300})
        self.assertGreaterEqual(t, 0)
        r = self.ev(page, fn("""if (H().pantalla !== 'selector') { M.menu(); tick(); }
          M.abrir(arg, 'RETO'); tick(); return {t: hasta(() => R() !== null, 150), h: H()};"""), cart)
        self.assertGreaterEqual(r["t"], 0, f"abrir('{cart}', 'RETO') lleva a la pantalla del reto: {r['h']}")
        page.evaluate(RAF2_JS)

    def cargar(self, codigo, page=None):
        r = self.ev(page or self.page, CARGAR_JS, codigo)
        self.assertIsNotNone(r, "reto() sigue disponible tras cargar")
        self.assertIn(r["aviso"], AVISOS, f"aviso fuera del contrato: {r['aviso']!r}")
        return r

    def assert_resultado_canonico(self, r, cart, semilla):
        self.assertEqual(r["fase"], "resultado")
        esperado = codigo_resultado(cart, semilla, r["puntaje"])
        self.assertEqual(r["codigoResultado"], esperado, f"código de resultado §5.4 para puntaje {r['puntaje']}")
        return esperado


class RetoDosOrigenes(RetoBase):
    segundo_origen = True

    def test_ac09_reto_entre_dos_origenes_codigo_enlace_y_comparacion(self):
        # --- A crea el reto ---
        self.abrir_app(seed=61)
        self.a_reto(self.page, "callebravo")
        ra = self.ev(self.page, CREAR_JS, "callebravo")
        cod = ra["codigo"]
        info = leer_codigo(cod)
        self.assertIsNotNone(info, f"el código del reto cumple §5.4 (formato y verificador): {cod!r}")
        self.assertEqual((info["tipo"], info["cartucho"]), ("reto", "callebravo"))
        self.assertEqual((ra["cartucho"], ra["semilla"], ra["fase"]), ("callebravo", info["semilla"], "listo"),
                         "estado del reto: cartucho, semilla del código y fase 'listo'")
        self.assertEqual(ra["enlace"], self.url + "?reto=" + cod, "enlace = location.origin + location.pathname + '?reto=' + código")
        self.assertIn(cod, self.tid("reto-codigo").evaluate(VALOR_JS), "el código se muestra en reto-codigo")
        es_ro = self.tid("reto-codigo").evaluate(
            "(el) => (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') ? el.readOnly === true : !el.isContentEditable")
        self.assertTrue(es_ro, "reto-codigo es de solo lectura")
        self.assertTrue(self.tid("btn-copiar-enlace").is_visible(), "bajo http se ofrece copiar el enlace")
        self.tid("btn-copiar-enlace").click()
        self.raf()
        copiado = self.js("() => navigator.clipboard.readText()")
        self.assertEqual(copiado, ra["enlace"], "btn-copiar-enlace copia el enlace")
        # --- B abre el enlace en otro origen y otro contexto ---
        self.assertNotEqual(self.url, self.url2)
        enlace_b = copiado.replace(self.url, self.url2, 1) + "&manual=1"
        _, pb = self.contexto_aislado(self.url2)
        self.ir(pb, enlace_b)
        self.assertGreaterEqual(self.ev(pb, HASTA_PANTALLA_JS, {"p": ["reto"], "max": 300}), 0, "el enlace lleva a la pantalla del reto")
        rb = self.ev(pb, ER2_JS)
        self.assertEqual((rb["codigo"], rb["cartucho"], rb["semilla"], rb["fase"]), (cod, "callebravo", ra["semilla"], "listo"),
                         "B recibe el mismo reto por el enlace (A PARA JUGAR)")
        self.assertEqual(rb["enlace"], self.url2 + "?reto=" + cod, "en B el enlace usa el origen de B")
        self.assertEqual(self.ev(pb, "() => { try { return localStorage.getItem('maquinitas.v1.retos'); } catch (e) { return null; } }"),
                         None, "B no comparte almacenamiento con A")
        # --- C recibe el reto por el código escrito ---
        _, pc = self.contexto_aislado(self.url2)
        self.ir(pc, self.url2 + "?manual=1")
        self.a_reto(pc, "canicazo")
        pc.get_by_test_id("input-codigo").fill(cod.lower().replace("-", " - "))
        pc.get_by_test_id("btn-cargar-codigo").click()
        rc = self.ev(pc, ER2_JS)
        self.assertEqual((normal(rc["codigo"]), rc["cartucho"], rc["semilla"], rc["aviso"]),
                         (normal(cod), "callebravo", ra["semilla"], None), "el código escrito carga el mismo reto")
        # --- A y B juegan con las mismas entradas ---
        ja = self.ev(self.page, JUGAR_FIJO_JS)
        jb = self.ev(pb, JUGAR_FIJO_JS)
        a, b = ja["r"], jb["r"]
        self.assertEqual((a["fase"], b["fase"]), ("resultado", "resultado"), f"ambos terminan el reto: {ja['k']} / {jb['k']}")
        self.assertTrue(a["oficial"] and b["oficial"], "el primer intento en cada dispositivo es oficial")
        self.assertEqual(a["puntaje"], b["puntaje"], "mismo reto y mismas entradas → mismo puntaje")
        self.assertEqual(a["codigoResultado"], b["codigoResultado"], "→ mismo código de resultado")
        self.assert_resultado_canonico(a, "callebravo", ra["semilla"])
        p = a["puntaje"]
        # --- comparación cruzada ---
        x = self.cargar(b["codigoResultado"])
        self.assertEqual((x["comparacion"], x["puntajeRival"], x["aviso"]), ("empate", p, None), "A compara con B: empate")
        texto = sin_tildes(self.tid("reto-estado").inner_text())
        self.assertIn("EMPATE", texto, "reto-estado muestra EMPATE")
        self.assertIn(str(p), texto, "con ambos puntajes")
        y = self.cargar(a["codigoResultado"], pb)
        self.assertEqual((y["comparacion"], y["puntajeRival"]), ("empate", p), "B compara con A: empate")
        self.assertIn("EMPATE", sin_tildes(pb.get_by_test_id("reto-estado").inner_text()))
        x = self.cargar(codigo_resultado("callebravo", ra["semilla"], p + 7))
        self.assertEqual((x["comparacion"], x["puntajeRival"]), ("perdi", p + 7), "rival con más puntos: perdí")
        texto = sin_tildes(self.tid("reto-estado").inner_text())
        self.assertIn("PERDISTE", texto)
        self.assertIn(str(p + 7), texto)
        self.assertIn(str(p), texto)
        if p > 0:
            x = self.cargar(codigo_resultado("callebravo", ra["semilla"], p - 1))
            self.assertEqual((x["comparacion"], x["puntajeRival"]), ("gane", p - 1), "rival con menos puntos: gané")
            self.assertIn("GANASTE", sin_tildes(self.tid("reto-estado").inner_text()))
        x = self.cargar(codigo_resultado("callebravo", (ra["semilla"] + 1) % 2 ** 32, p))
        self.assertEqual(x["aviso"], "ESE RESULTADO ES DE OTRO RETO", "resultado de otra semilla")
        self.assertIn("OTRO RETO", sin_tildes(self.tid("reto-estado").inner_text()))
        x = self.cargar(codigo_resultado("canicazo", ra["semilla"], p))
        self.assertEqual(x["aviso"], "ESE RESULTADO ES DE OTRO RETO", "resultado de otro cartucho")
        z = self.cargar(a["codigoResultado"], pc)
        self.assertEqual(z["aviso"], "JUEGA EL RETO PRIMERO", "C aún no jugó el reto")
        self.assertIsNone(z["comparacion"])
        self.assertEqual(self.externas, [], "sin solicitudes fuera del origen local")
        self.assertEqual(self.errores_reales(), [], "sin errores de consola en A, B ni C")


class RetoCodigos(RetoBase):
    def setUp(self):
        super().setUp()
        self.abrir_app(seed=63)
        self.a_reto(self.page, "acropop")

    def hostiles(self):
        sem = 123456789
        bueno = "B" + b31(sem, 7)
        res = bueno + b31(4321, 5)
        malos = {
            "verificador malo (reto)": "MQ-BAEKYDAC-GD",
            "verificador malo (resultado)": "MQR-BAEKYDACAAESP-VN",
            "largo corto": "MQ-%s-%s" % (bueno[:-1], verificador(bueno[:-1])),
            "largo largo": "MQ-%s-%s" % (bueno + "A", verificador(bueno + "A")),
            "resultado corto": "MQR-%s-%s" % (res[:-1], verificador(res[:-1])),
            "símbolo I": "MQ-BAEKIDAC-GC", "símbolo O": "MQ-BAEKODAC-GC", "símbolo 0": "MQ-BAEK0DAC-GC",
            "símbolo 1": "MQ-BAEK1DAC-GC", "símbolo L": "MQ-BAEKLDAC-GC", "símbolo *": "MQ-BAEK*DAC-GC",
            "símbolo Ñ": "MQ-BAEKÑDAC-GC",
            "semilla > 4294967295": codigo_reto("callebravo", 4294967296),
            "semilla máxima base 31": codigo_reto("callebravo", 31 ** 7 - 1),
            "puntaje > 10000000": codigo_resultado("callebravo", sem, 10000001),
            "puntaje máximo base 31": codigo_resultado("callebravo", sem, 31 ** 5 - 1),
            "cartucho desconocido (reto)": codigo_reto(None, sem, letra="D"),
            "cartucho desconocido (resultado)": codigo_resultado(None, sem, 5, letra="Z"),
            "prefijo cambiado": "MX-" + bueno + "-" + verificador(bueno),
            "prefijo de resultado con carga de reto": "MQR-" + bueno + "-" + verificador(bueno),
            "prefijo de reto con carga de resultado": "MQ-" + res + "-" + verificador(res),
            "marcado img": '<img src=x onerror="window.__pwn=1">',
            "marcado b": '<b id="inyectado">MQ-BAEKYDAC-GC</b>',
            "marcado dentro": 'MQ-<b id="inyectado">BAEKYDAC</b>-GC',
            "basura": "hola mundo",
            "solo prefijo": "MQ-",
        }
        return malos

    def test_ac09_codigos_hostiles_son_codigo_invalido(self):
        valido = codigo_reto("callebravo", 123456789)
        self.assertEqual(valido, "MQ-BAEKYDAC-GC", "el algoritmo de la suite reproduce el ejemplo de §5.4")
        for nombre, texto in self.hostiles().items():
            r = self.cargar(valido)
            self.assertIsNone(r["aviso"], f"antes de '{nombre}': el código válido se acepta")
            r = self.cargar(texto)
            self.assertEqual(r["aviso"], "CODIGO INVALIDO", f"{nombre}: {texto!r} → CODIGO INVALIDO (obtuvo {r['aviso']!r})")
        # por el campo de texto, como lo haría el usuario
        for nombre in ("marcado img", "marcado b", "marcado dentro", "verificador malo (reto)"):
            self.cargar(valido)
            self.tid("input-codigo").fill(self.hostiles()[nombre])
            self.tid("btn-cargar-codigo").click()
            self.raf()
            self.ticks(2)
            self.assertEqual(self.er()["aviso"], "CODIGO INVALIDO", f"{nombre} escrito en input-codigo")
            self.assertIn("CODIGO INVALIDO", sin_tildes(self.tid("reto-estado").inner_text()), "reto-estado muestra CODIGO INVALIDO")
        i = self.js(INYECCION_JS)
        self.assertFalse(i["pwn"] or i["inyectado"] or i["onerror"], f"el texto del código nunca se inserta como HTML: {i}")
        self.assertNotIn("<img", i["estadoHTML"].lower())
        self.assertNotIn("<b", i["estadoHTML"].lower())
        self.assertEqual(self.excepciones, [], "sin excepciones")
        self.assertEqual(self.errores_reales(), [], "sin errores de consola")

    def test_ac09_codigos_con_minusculas_espacios_y_guiones_y_limites(self):
        for texto in ("mq-baekydac-gc", " MQ - BAEK YDAC - GC ", "MQ--BAEKYDAC--GC", "-MQ-BAEKYDAC-GC-", "Mq-BaEkYdAc-gC"):
            self.cargar(codigo_reto("canicazo", 99))
            r = self.cargar(texto)
            self.assertIsNone(r["aviso"], f"{texto!r} se acepta (mayúsculas, espacios y guiones extra se ignoran)")
            self.assertEqual((r["cartucho"], r["semilla"]), ("callebravo", 123456789), f"{texto!r}: mismo reto")
            self.assertEqual(r["codigo"], "MQ-BAEKYDAC-GC", "el reto se muestra con su código canónico")
        r = self.cargar(codigo_reto("acropop", 4294967295))
        self.assertEqual((r["aviso"], r["cartucho"], r["semilla"]), (None, "acropop", 4294967295), "semilla 4 294 967 295 válida")
        r = self.cargar(codigo_reto("canicazo", 0))
        self.assertEqual((r["aviso"], r["semilla"]), (None, 0), "semilla 0 válida")
        r = self.cargar(codigo_resultado("acropop", 4294967295, 10000000))
        self.assertEqual(r["aviso"], "ESE RESULTADO ES DE OTRO RETO", "puntaje 10 000 000 es válido; en pantalla está otro reto")
        self.cargar(codigo_reto("acropop", 4294967295))
        r = self.cargar(codigo_resultado("acropop", 4294967295, 10000000))
        self.assertEqual(r["aviso"], "JUEGA EL RETO PRIMERO", "mismo reto en pantalla, sin intento oficial")
        r = self.cargar(codigo_resultado("acropop", 4294967295, 10000000).lower().replace("-", " -- "))
        self.assertEqual(r["aviso"], "JUEGA EL RETO PRIMERO", "el resultado también tolera minúsculas, espacios y guiones")
        self.assertEqual(self.errores_reales(), [])


class RetoTiempo(RetoBase):
    def setUp(self):
        super().setUp()
        self.abrir_app(seed=65)
        self.a_reto(self.page, "canicazo")

    def test_ac09_reto_termina_a_los_3600_ticks_y_la_pausa_no_cuenta(self):
        cod = codigo_reto("canicazo", 777)
        r = self.cargar(cod)
        self.assertEqual((r["aviso"], r["fase"], r["tickReto"]), (None, "listo", 0))
        j = self.js(JUGAR_PAUSA_JS, {"pausaEn": 1000})
        p = j["pausa"]
        self.assertIsNotNone(p, "el reto llega al tick 1000")
        self.assertEqual(p["f2"], "pausa", "START pausa el cartucho durante el reto")
        self.assertEqual(p["a"], p["b"], f"la pausa congela el reloj del reto: {p}")
        self.assertNotEqual(p["f3"], "pausa", "START reanuda")
        s = j["serie"]
        fin = j["r"]
        self.assertEqual((fin["fase"], fin["tickReto"]), ("resultado", 3600), "sobreviviendo, el reto termina a los 3600 ticks")
        i3600 = next(i for i, (_, t) in enumerate(s) if t >= 3600)
        self.assertIn("resultado", (s[i3600][0], s[min(i3600 + 1, len(s) - 1)][0]), "termina en el tick 3600 (±1)")
        jugando = [t for f, t in s if f == "jugando"]
        self.assertTrue(jugando and max(jugando) <= 3600)
        for a, b in zip(s, s[1:]):
            if a[0] == "jugando" and b[0] == "jugando" and a[1] != 1000:
                self.assertIn(b[1] - a[1], (0, 1), f"el reloj del reto avanza de a 1 tick: {a} → {b}")
        self.assertTrue(fin["oficial"])
        self.assert_resultado_canonico(fin, "canicazo", 777)

    def test_ac09_derrota_anticipada_termina_en_ese_tick(self):
        self.cargar(codigo_reto("callebravo", 888))
        j = self.js(MORIR_JS, {"matar": True})
        self.assertIsNotNone(j["t0"], f"el jugador pierde todo: {j}")
        r = j["r"]
        self.assertEqual(r["fase"], "resultado", "perder todo termina el reto")
        self.assertLess(r["tickReto"], 3600, "antes de los 3600 ticks")
        self.assertTrue(abs(r["tickReto"] - j["t0"]["tick"]) <= 1,
                        f"el reloj del reto queda fijo en el tick de la derrota (±1): derrota {j['t0']['tick']}, fin {r['tickReto']}")
        if j["t0"]["puntaje"] is not None:
            self.assertEqual(r["puntaje"], j["t0"]["puntaje"], "con su puntaje")
        self.assertGreater(r["puntaje"], 0, f"el matón tumbado cuenta: {j['mato']}")
        self.assert_resultado_canonico(r, "callebravo", 888)
        t = r["tickReto"]
        self.ticks(120)
        self.assertEqual(self.er()["tickReto"], t, "terminado el reto, el reloj no sigue")

    def test_ac09_ocultar_la_pagina_congela_el_reloj_del_reto(self):
        self.cargar(codigo_reto("canicazo", 555))
        self.js(fn("R().jugar(); tick(); return hasta(() => ER().tickReto >= 200, 600);"))
        self.js(OCULTAR_JS)
        self.raf()
        self.ticks(1)
        t1 = self.er()["tickReto"]
        self.assertEqual(self.ej()["fase"], "pausa", "ocultar la página pausa el cartucho del reto")
        self.paso(5000)
        self.assertEqual(self.er()["tickReto"], t1, "oculta: el reloj de 60 s no avanza")
        self.js(MOSTRAR_JS)
        self.raf()


class RetoOficial(RetoBase):
    def setUp(self):
        super().setUp()
        self.abrir_app(seed=67)
        self.a_reto(self.page, "canicazo")

    def test_ac09_segundo_intento_practica_y_oficial_tras_recargar(self):
        cod = codigo_reto("canicazo", 4242)
        self.cargar(cod)
        r = self.js(fn("""R().jugar(); tick(); hasta(() => E() && E().fase === 'apuntando', 300); const of = ER().oficial;
          J().fixture('canicas', [[30, 40]]); tick(); J().fixture('tirar', 20, -160, 0);
          hasta(() => ER().fase === 'resultado', 6000); return {of, r: ER()};"""))
        self.assertTrue(r["of"], "el primer intento es oficial")
        p1 = r["r"]["puntaje"]
        self.assertGreater(p1, 0, "el intento oficial suma puntos (canica fuera y círculo limpio)")
        st = json.loads(self.storage([CLAVE_RETOS])[CLAVE_RETOS] or "[]")
        self.assertTrue(any(normal(x.get("codigo")) == normal(cod) and x.get("puntaje") == p1 for x in st),
                        f"el resultado oficial se guarda en maquinitas.v1.retos como {{codigo, puntaje}}: {st}")
        r2 = self.js(fn("R().jugar(); tick(2); const of = ER().oficial; hasta(() => ER().fase === 'resultado', 6000); return {of, r: ER()};"))
        self.assertFalse(r2["of"], "el segundo intento es PRACTICA")
        self.assertFalse(r2["r"]["oficial"])
        self.assertEqual(r2["r"]["puntaje"], 0, "la práctica sin entradas no suma")
        st = json.loads(self.storage([CLAVE_RETOS])[CLAVE_RETOS] or "[]")
        self.assertEqual([x.get("puntaje") for x in st if normal(x.get("codigo")) == normal(cod)], [p1],
                         "la práctica no cambia el resultado oficial")
        x = self.cargar(codigo_resultado("canicazo", 4242, p1))
        self.assertEqual(x["comparacion"], "empate", "la comparación usa el resultado oficial")
        x = self.cargar(codigo_resultado("canicazo", 4242, 0))
        self.assertEqual(x["comparacion"], "gane", "el oficial (no la práctica) gana a 0")
        # recargar: el oficial sobrevive y el reto sigue en PRACTICA
        self.recargar_app(seed=67, extra="reto=" + cod, selector=False)
        self.assertGreaterEqual(self.hasta_pantalla(["reto"], 300), 0, "?reto= lleva a la pantalla del reto")
        x = self.cargar(codigo_resultado("canicazo", 4242, p1))
        self.assertEqual((x["comparacion"], x["puntajeRival"]), ("empate", p1), "el resultado oficial sobrevive a recargar")
        self.cargar(cod)
        r3 = self.js(OFICIAL_AL_EMPEZAR_JS)
        self.assertFalse(r3["oficial"], "tras recargar, un reto ya jugado sigue como PRACTICA")

    def test_ac09_sin_almacenamiento_la_oficialidad_dura_la_pagina(self):
        self.abrir_app(seed=67, init=[STORAGE_BLOQUEADO_INIT])
        self.assertEqual(self.h()["almacenamiento"], "memoria")
        self.a_reto(self.page, "callebravo")
        self.cargar(codigo_reto("callebravo", 31337))
        j = self.js(MORIR_JS, {})
        self.assertTrue(j["r"]["oficial"], "sin almacenamiento, el primer intento es oficial")
        r = self.js(OFICIAL_AL_EMPEZAR_JS)
        self.assertFalse(r["oficial"], "y el segundo, en la misma página, es PRACTICA")
        self.assertEqual(self.excepciones, [])


class Reto200(RetoBase):
    def test_ac09_200_oficiales_expulsa_al_mas_viejo_y_caduca_sin_aviso(self):
        previos = [{"codigo": codigo_reto("canicazo", 100000 + i), "puntaje": i} for i in range(199)]
        self.abrir_app(seed=69, init=[FIJAR_STORAGE_INIT % json.dumps({CLAVE_RETOS: json.dumps(previos)})])
        st = json.loads(self.storage([CLAVE_RETOS])[CLAVE_RETOS])
        self.assertEqual(len(st), 199, "la suite deja 199 resultados oficiales previos")
        self.a_reto(self.page, "callebravo")
        r1, r2 = codigo_reto("callebravo", 5001), codigo_reto("callebravo", 5002)
        self.cargar(r1)
        j = self.js(MORIR_JS, {})
        self.assertTrue(j["r"]["oficial"], "R1 (nuevo) es oficial")
        st = json.loads(self.storage([CLAVE_RETOS])[CLAVE_RETOS])
        self.assertEqual(len(st), 200, "199 + R1 = 200 oficiales guardados")
        pos = [i for i, x in enumerate(st) if normal(x.get("codigo")) == normal(r1)]
        self.assertEqual(len(pos), 1, "R1 se guarda una vez")
        self.assertIn(pos[0], (0, 199), "los oficiales se guardan en orden de llegada")
        al_final = pos[0] == 199
        viejo = previos[0]["codigo"] if al_final else previos[-1]["codigo"]
        siguiente = previos[1]["codigo"] if al_final else previos[-2]["codigo"]
        conservado = previos[100]["codigo"]
        self.assertEqual({normal(x["codigo"]) for x in st} - {normal(r1)}, {normal(x["codigo"]) for x in previos},
                         "los 199 previos se conservan")
        self.cargar(r2)
        j = self.js(MORIR_JS, {})
        self.assertTrue(j["r"]["oficial"], "R2 (nuevo) es oficial")
        st = json.loads(self.storage([CLAVE_RETOS])[CLAVE_RETOS])
        codigos = [normal(x.get("codigo")) for x in st]
        self.assertEqual(len(st), 200, "nunca más de 200")
        self.assertNotIn(normal(viejo), codigos, "al pasar de 200 sale el más viejo")
        for c in (r1, r2, siguiente, conservado):
            self.assertIn(normal(c), codigos, f"{c} sigue guardado")
        # recargar: los guardados siguen como PRACTICA; el expulsado y uno nunca jugado vuelven a ser oficiales
        self.recargar_app(seed=69)
        for c in (r1, r2, siguiente, conservado):
            self.a_reto(self.page, "canicazo")
            r = self.cargar(c)
            self.assertIsNone(r["aviso"])
            r = self.js(OFICIAL_AL_EMPEZAR_JS)
            self.assertFalse(r["oficial"], f"{c}: guardado → PRACTICA tras recargar")
            self.menu()
        for c, nombre in ((viejo, "expulsado"), (codigo_reto("acropop", 777777), "nunca jugado")):
            self.a_reto(self.page, "canicazo")
            r = self.cargar(c)
            self.assertIsNone(r["aviso"], f"{nombre}: se abre sin aviso")
            r = self.js(OFICIAL_AL_EMPEZAR_JS)
            self.assertTrue(r["oficial"], f"{nombre}: intento oficial")
            self.assertIsNone(r["aviso"], f"{nombre}: sin aviso de vencido")
            self.menu()
        self.assertEqual(self.excepciones, [])

