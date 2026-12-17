"""AC04 · PRD 07 §4.3, §4.4, §4.5; AC-04, AC-05, AC-16: paleta BARRIO-16, fuente bitmap, 4 voces y mute.

Cubre: paleta() con 16 colores '#rrggbb' distintos; todo píxel del canvas (getImageData sobre una copia 1:1, sin la
capa crt) opaco y dentro de paleta() en el arranque, el selector, el selector de modo, cada cartucho en 1J y 2J, los
resultados y la pantalla del reto (AC-04); ninguna llamada a fillText ni strokeText en ningún contexto 2D (prototipos
instrumentados antes de cargar la app); WebAudio solo con osciladores 'square' o 'triangle' y búferes (ruido), nunca más
de 4 voces sonando a la vez (intervalos de start/stop/ended medidos en tiempo real) y `voces` ≤ 4, sin archivos de audio
ni decodeAudioData ni <audio> (AC-05); SONIDO y M alternan el mute, con mute no se llama start() en ningún nodo, el
estado persiste en maquinitas.v1.mute y sobrevive a recargar; valor corrupto = sin mute (AC-16)."""
from base07 import Base, CARTUCHOS, CLAVE_MUTE, FIJAR_STORAGE_INIT, fn
from test_consola import FIN_JS

TEXTO_INIT = """(() => { window.__texto = {fill: 0, stroke: 0, muestras: []};
  const tapar = (P) => { if (!P) return; for (const m of ['fillText', 'strokeText']) { const f = P[m]; if (!f) continue;
    P[m] = function (...a) { const r = window.__texto;
      const c = this.canvas; if (!(c && c.getAttribute && c.getAttribute('data-testid') === 'pantalla')) return f.apply(this, a);
      r[m === 'fillText' ? 'fill' : 'stroke']++;
      if (r.muestras.length < 10) r.muestras.push(String(a[0]).slice(0, 30)); return f.apply(this, a); }; } };
  tapar(window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype);
  tapar(window.OffscreenCanvasRenderingContext2D && OffscreenCanvasRenderingContext2D.prototype); })();"""

# Registro de audio: tipos al start(), tipos asignados, intervalos [inicio, fin) en tiempo del AudioContext.
AUDIO_INIT = """(() => { const reg = window.__audio = {starts: 0, tipos: {}, asignados: {}, decode: 0, media: 0, nodos: []};
  const P = window.AudioScheduledSourceNode && AudioScheduledSourceNode.prototype; if (!P) return;
  const ahora = n => { try { return n.context.currentTime; } catch (e) { return 0; } };
  const sp = P.stop;
  // AudioBufferSourceNode trae su propio start(when, offset, duration): se instrumentan los dos prototipos
  const envolver = st => function (...a) { reg.starts++; let t;
    if (window.OscillatorNode && this instanceof OscillatorNode) t = this.type;
    else if (window.AudioBufferSourceNode && this instanceof AudioBufferSourceNode) t = 'buffer';
    else t = 'otro:' + ((this.constructor && this.constructor.name) || '?');
    reg.tipos[t] = (reg.tipos[t] || 0) + 1;
    const n = {ini: Math.max(a[0] || 0, ahora(this)), fin: Infinity}; this.__reg = n; reg.nodos.push(n);
    if (t === 'buffer' && this.buffer && !this.loop) n.fin = n.ini + Math.max(0, this.buffer.duration - (a[1] || 0)) / (this.playbackRate ? this.playbackRate.value || 1 : 1);
    if (t === 'buffer' && a[2] !== undefined) n.fin = Math.min(n.fin, n.ini + a[2]);
    this.addEventListener('ended', () => { n.fin = Math.min(n.fin, ahora(this)); });
    return st.apply(this, a); };
  P.start = envolver(P.start);
  const PB = window.AudioBufferSourceNode && AudioBufferSourceNode.prototype;
  if (PB && Object.prototype.hasOwnProperty.call(PB, 'start')) PB.start = envolver(PB.start);
  P.stop = function (...a) { if (this.__reg) this.__reg.fin = Math.min(this.__reg.fin, Math.max(a[0] || 0, ahora(this), this.__reg.ini));
    return sp.apply(this, a); };
  if (window.OscillatorNode) { const d = Object.getOwnPropertyDescriptor(OscillatorNode.prototype, 'type');
    if (d && d.set) Object.defineProperty(OscillatorNode.prototype, 'type', {configurable: true, enumerable: d.enumerable,
      get: d.get, set: function (v) { reg.asignados[String(v)] = (reg.asignados[String(v)] || 0) + 1; return d.set.call(this, v); }});
    const pw = OscillatorNode.prototype.setPeriodicWave;
    if (pw) OscillatorNode.prototype.setPeriodicWave = function (...a) { reg.asignados.custom = (reg.asignados.custom || 0) + 1; return pw.apply(this, a); }; }
  const B = window.BaseAudioContext && BaseAudioContext.prototype;
  if (B && B.decodeAudioData) { const d = B.decodeAudioData; B.decodeAudioData = function (...a) { reg.decode++; return d.apply(this, a); }; }
  const mp = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function (...a) { reg.media++; return mp.apply(this, a); };
  window.__solape = () => { const ev = []; for (const n of reg.nodos) { if (!(n.fin > n.ini)) continue; ev.push([n.ini, 1]); if (n.fin !== Infinity) ev.push([n.fin, -1]); }
    ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]); let c = 0, m = 0; for (const [, d] of ev) { c += d; m = Math.max(m, c); } return m; }; })();"""
AUDIO_JS = """() => { const r = window.__audio; return r ? {starts: r.starts, tipos: r.tipos, asignados: r.asignados, decode: r.decode,
  media: r.media, solape: window.__solape(), elementos: document.querySelectorAll('audio, video').length} : null; }"""
STARTS_JS = "() => window.__audio ? window.__audio.starts : -1"
VOCES_JS = "() => window.__maquinitas.estado().voces"

ABRIR_REAL_JS = "([c, m]) => { const M = window.__maquinitas; if (M.estado().pantalla !== 'selector') M.menu(); M.abrir(c, m); return true; }"
GUION_RAPIDO_JS = fn("""const bot = hacerBot(arg.c, arg.jug); for (let k = 0; k < arg.n; k++) { if (!E()) break; bot(k); tick(); }
  for (let n = 1; n <= arg.jug; n++) soltar(n); tick(); return H().tick;""")


class Look(Base):
    def test_ac04_paleta_16_colores_hex_distintos(self):
        self.abrir_app(seed=2)
        pal = self.js(fn("return C(M.paleta());"))
        self.assertEqual(len(pal), 16, "BARRIO-16 tiene 16 colores")
        for c in pal:
            self.assertRegex(str(c), r"^#[0-9a-fA-F]{6}$", "cada color es '#rrggbb'")
        self.assertEqual(len({c.lower() for c in pal}), 16, "los 16 colores son distintos")
        self.assertEqual(self.js(fn("return C(M.paleta());")), pal, "la paleta es fija")

    def test_ac04_pixeles_del_canvas_en_la_paleta(self):
        self.abrir_app(seed=2, selector=False)
        self.ticks(20)
        self.assert_paleta("arranque")
        self.hasta_pantalla(["selector"], 300)
        self.assert_paleta("selector")
        self.tecla("f", ticks=1)
        if self.hasta_pantalla(["modo"], 120) >= 0:
            self.assert_paleta("selector de modo")
        self.menu()
        for cart in CARTUCHOS:
            for jug in (1, 2):
                self.abrir_cart(cart, f"{jug}J", listo=False)
                self.assert_paleta(f"{cart} {jug}J en PREPARADOS")
                self.hasta_fase(["jugando", "esperando", "apuntando"], 200)
                self.js(GUION_RAPIDO_JS, {"c": cart, "jug": jug, "n": 150})
                self.assert_paleta(f"{cart} {jug}J jugando")
                self.menu()
            self.abrir_cart(cart)
            r = self.js(FIN_JS)
            self.assertGreaterEqual(r["t"], 0, f"{cart}: resultados: {r}")
            self.assert_paleta(f"{cart}: resultados")
            self.menu()
        self.abrir_cart("canicazo", "RETO")
        self.js(fn("R().crear('canicazo'); tick(2); return ER();"))
        self.assert_paleta("pantalla del reto con código")

    def test_ac04_sin_filltext_ni_stroketext(self):
        self.abrir_app(seed=2, init=[TEXTO_INIT], selector=False)
        self.ticks(30)
        self.raf()
        self.hasta_pantalla(["selector"], 300)
        self.raf()
        self.tecla("f", ticks=1)
        self.hasta_pantalla(["modo"], 120)
        self.raf()
        self.menu()
        for cart in CARTUCHOS:
            for jug in (1, 2):
                self.abrir_cart(cart, f"{jug}J", listo=False)
                self.raf()
                self.hasta_fase(["jugando", "esperando", "apuntando"], 200)
                self.js(GUION_RAPIDO_JS, {"c": cart, "jug": jug, "n": 120})
                self.raf()
                self.tecla("Enter")
                self.raf()
                self.menu()
            self.abrir_cart(cart)
            self.js(FIN_JS)
            self.raf()
            self.menu()
        self.abrir_cart("callebravo", "RETO")
        self.js(fn("R().crear('callebravo'); tick(2); return true;"))
        self.raf()
        self.js(fn("R().cargar('XX'); tick(2); return true;"))
        self.raf()
        r = self.js("() => window.__texto")
        self.assertEqual((r["fill"], r["stroke"]), (0, 0), f"el texto del canvas usa fuente bitmap, no fillText/strokeText: {r}")


class Audio(Base):
    def muestrear_voces(self, segundos, acciones=()):
        """Espera en tiempo real `segundos`, ejecutando `acciones` (teclas) y muestreando estado().voces."""
        maximo = 0
        pasos = max(1, int(segundos / 0.1))
        acciones = list(acciones)
        for i in range(pasos):
            if acciones and i % max(1, pasos // len(acciones)) == 0:
                accion = acciones.pop(0)
                accion()
            self.page.wait_for_timeout(100)
            v = self.js(VOCES_JS)
            self.assertIsInstance(v, int, f"estado().voces es un entero: {v!r}")
            maximo = max(maximo, v)
        return maximo

    def test_ac04_audio_square_triangle_ruido_y_4_voces(self):
        self.abrir_app(seed=4, manual=False, init=[AUDIO_INIT], selector=False)
        self.page.wait_for_function("() => window.__maquinitas.estado().pantalla === 'selector'", timeout=10000)
        self.assertFalse(self.h()["mute"], "por defecto con sonido")
        kb = self.page.keyboard
        vmax = 0
        # CALLE BRAVO: caminar, patadas y puñetazos contra los enemigos que llegan
        self.js(ABRIR_REAL_JS, ["callebravo", "1J"])
        self.page.wait_for_timeout(2500)
        golpes = [lambda: kb.press("g"), lambda: kb.press("f")] * 6
        vmax = max(vmax, self.muestrear_voces(7.0, [lambda: kb.press("w"), lambda: kb.down("d"), lambda: kb.up("d")]
                                              + golpes + [lambda: kb.down("a"), lambda: kb.up("a")] + golpes))
        # ACRO-POP: lanzar y mover la lona
        self.js(ABRIR_REAL_JS, ["acropop", "1J"])
        self.page.wait_for_timeout(2500)
        vmax = max(vmax, self.muestrear_voces(4.0, [lambda: kb.press("f"), lambda: kb.down("a"), lambda: kb.up("a"),
                                                    lambda: kb.press("f"), lambda: kb.down("d"), lambda: kb.up("d")]))
        # CANICAZO: cargar y tirar
        self.js(ABRIR_REAL_JS, ["canicazo", "1J"])
        self.page.wait_for_timeout(2500)
        vmax = max(vmax, self.muestrear_voces(4.0, [lambda: kb.down("f"), lambda: kb.up("f"), lambda: None,
                                                    lambda: kb.down("w"), lambda: kb.up("w"), lambda: kb.down("f"),
                                                    lambda: kb.up("f")]))
        self.js("() => window.__maquinitas.menu()")
        self.page.wait_for_timeout(300)
        r = self.js(AUDIO_JS)
        self.assertIsNotNone(r, "WebAudio disponible en Chromium")
        self.assertGreater(r["starts"], 0, "la consola suena: música y efectos inician nodos de audio")
        malos = {t for t in r["tipos"] if t not in ("square", "triangle", "buffer")}
        self.assertEqual(malos, set(), f"solo osciladores square/triangle y búferes de ruido: {r['tipos']}")
        malos = {t for t in r["asignados"] if t not in ("square", "triangle")}
        self.assertEqual(malos, set(), f"no se asignan otras formas de onda: {r['asignados']}")
        for t in ("square", "triangle", "buffer"):
            self.assertGreater(r["tipos"].get(t, 0), 0, f"el modelo de 4 voces usa {t} (2 pulso, 1 triángulo, 1 ruido): {r['tipos']}")
        self.assertLessEqual(r["solape"], 4, f"nunca más de 4 voces sonando a la vez (máximo medido {r['solape']})")
        self.assertLessEqual(vmax, 4, f"estado().voces ≤ 4 (máximo {vmax})")
        self.assertEqual((r["decode"], r["media"], r["elementos"]), (0, 0, 0), "sin archivos de audio ni <audio>")
        self.assertEqual(self.externas, [])

    def ronda(self):
        """Eventos de juego en los tres cartuchos (con ?manual=1) y un poco de tiempo real para la música."""
        for cart in CARTUCHOS:
            self.abrir_cart(cart)
            self.js(GUION_RAPIDO_JS, {"c": cart, "jug": 1, "n": 240})
            self.page.wait_for_timeout(250)
            self.menu()

    def test_ac04_mute_sin_start_y_persistente(self):
        self.abrir_app(seed=4, init=[AUDIO_INIT])
        self.assertFalse(self.h()["mute"])
        self.tecla("d")  # gesto real
        self.tecla("a")
        self.ronda()
        c1 = self.js(STARTS_JS)
        self.assertGreater(c1, 0, "con sonido, los eventos inician nodos de audio")
        self.clic_tid("btn-sonido")
        self.assertTrue(self.h()["mute"], "SONIDO silencia")
        self.assertEqual(self.storage([CLAVE_MUTE])[CLAVE_MUTE], "1", "mute guardado como '1'")
        self.page.wait_for_timeout(200)
        c2 = self.js(STARTS_JS)
        self.ronda()
        self.assertEqual(self.js(STARTS_JS), c2, "con mute no se llama start() en ningún nodo")
        self.tecla("m")
        self.assertFalse(self.h()["mute"], "M quita el mute")
        self.assertEqual(self.storage([CLAVE_MUTE])[CLAVE_MUTE], "0", "sin mute guardado como '0'")
        c3 = self.js(STARTS_JS)
        self.ronda()
        self.assertGreater(self.js(STARTS_JS), c3, "sin mute vuelve a sonar")
        self.tecla("m")
        self.assertTrue(self.h()["mute"], "M vuelve a silenciar")
        self.recargar_app(seed=4)
        self.assertTrue(self.h()["mute"], "el mute sobrevive a recargar")
        self.tecla("d")
        self.ronda()
        self.assertEqual(self.js(STARTS_JS), 0, "tras recargar en mute no se inicia ningún nodo")
        self.clic_tid("btn-sonido")
        self.assertFalse(self.h()["mute"], "SONIDO alterna de vuelta")
        self.assertEqual(self.excepciones, [])

    def test_ac04_mute_corrupto_se_ignora(self):
        self.abrir_app(seed=4, init=[FIJAR_STORAGE_INIT % '{"maquinitas.v1.mute": "talvez"}'])
        self.assertFalse(self.h()["mute"], "un valor corrupto de mute se ignora (sin mute)")
        self.assertEqual(self.excepciones, [])
