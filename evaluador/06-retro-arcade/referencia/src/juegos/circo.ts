import { Entrada } from "../entrada";
import { dibujarSprite, texto } from "../sprites";
import { ANCHO, clamp, finito, type Contexto, type Juego, type TipoPuntero } from "../tipos";

/**
 * Circo Balancín (PRD §5). Coordenadas lógicas 800×600, y hacia abajo; velocidades en px/tick.
 * `orientacion` indica el lado del extremo BAJO del balancín, donde espera el compañero;
 * el extremo libre (receptor) es el opuesto.
 */
export const C = {
  G: 0.16,
  PIVOTE_Y: 540,
  MEDIA: 60, // media longitud de la tabla
  ALZA: 14, // desnivel del extremo respecto al pivote
  PISO: 580,
  R_ACRO: 8,
  R_GLOBO: 11,
  FILAS_Y: [70, 110, 150] as const,
  PUNTOS: [10, 5, 2] as const,
  DIRS: [1, -1, 1] as const,
  N_GLOBOS: 14,
  VEL_TECLA: 7,
  VEL_PUNTERO: 14,
  ENFRIAR_GIRO: 15,
  TICKS_CAMINATA: 10,
  TICKS_INTRO: 90,
  TICKS_CAIDA: 60,
  TICKS_REPONER: 90,
  VIDAS: 5,
  VIDAS_MAX: 9,
  TOLERANCIA: 10, // proporcional al sprite 16×16
};

const PIV_MIN = C.MEDIA + 12;
const PIV_MAX = ANCHO - C.MEDIA - 12;

/**
 * Impulso de lanzamiento (función pura). d ∈ [0,1] distancia normalizada al pivote (1 = extremo),
 * v > 0 rapidez vertical de llegada. Devuelve vy (rapidez vertical de salida, positiva hacia arriba)
 * acotada a (6, 15) y estrictamente creciente en d y en v; angulo en grados desde la vertical,
 * estrictamente creciente en d (2° a 12°).
 */
export function impulso(d: number, v: number): { vy: number; angulo: number } {
  const dd = clamp(finito(d), 0, 1);
  const vv = Math.max(0, finito(v));
  const bruto = (0.55 * vv + 5) * (0.7 + 0.45 * dd);
  const vy = 6 + 9 * (1 - Math.exp(-bruto / 9));
  const angulo = 2 + 10 * dd;
  return { vy, angulo };
}

type Fase = "intro" | "jugando" | "transicion" | "fin";

interface Acro {
  x: number;
  y: number;
  vx: number;
  vy: number;
  enVuelo: boolean;
}

interface Fila {
  puntos: number;
  direccion: number;
  offset: number;
  vivos: boolean[];
  reponer: number;
}

const ACRO_A = [
  "......hhhh......",
  ".....hhhhhh.....",
  ".....hsssshh....",
  ".....sesses.....",
  ".....ssssss.....",
  "......smms......",
  "..s...cccc...s..",
  "..sccrrccrrccs..",
  "......crrc......",
  "......cccc......",
  ".....cc..cc.....",
  ".....rr..rr.....",
  ".....cc..cc.....",
  ".....ss..ss.....",
  "....bbb..bbb....",
  "...bbbb..bbbb...",
];
const PAL_A: Record<string, string> = { h: "#ff9d2e", s: "#f6c9a0", e: "#1b1030", m: "#b03a48", c: "#3fd0c9", r: "#fff3b0", b: "#5a2d82" };
const PAL_B: Record<string, string> = { h: "#7a4cff", s: "#e8b48c", e: "#1b1030", m: "#b03a48", c: "#ff5f8f", r: "#ffe66d", b: "#1f5f6b" };

function crearFilas(): Fila[] {
  return C.PUNTOS.map((p, i) => ({
    puntos: p,
    direccion: C.DIRS[i],
    offset: 0,
    vivos: new Array<boolean>(C.N_GLOBOS).fill(true),
    reponer: 0,
  }));
}

function xGlobo(f: Fila, i: number): number {
  const base = (i * ANCHO) / C.N_GLOBOS + 20;
  return (((base + f.offset) % ANCHO) + ANCHO) % ANCHO;
}

export function crearCirco(cx: Contexto): Juego {
  const entrada = new Entrada();
  let fase: Fase = "intro";
  let pausado = false;
  let ticksFase = 0;
  let puntaje = 0;
  let vidas = C.VIDAS;
  let nivel = 1;
  let pivoteX = 400;
  let lado: -1 | 1 = -1; // lado del extremo bajo (compañero)
  let volador = 0;
  let enfriarGiro = 0;
  let caminata = 0; // ticks restantes de la caminata del compañero al girar
  let objetivo: number | null = null;
  let mascara = 0;
  let acros: Acro[] = [];
  let filas: Fila[] = [];
  let mensaje = "";
  let ticksMensaje = 0;
  let ticksTotales = 0;

  function yTabla(rel: number): number {
    return C.PIVOTE_Y - C.ALZA * (clamp(rel, 0, C.MEDIA) / C.MEDIA);
  }

  function colocarCompanero(): void {
    const a = acros[1 - volador];
    a.enVuelo = false;
    a.vx = 0;
    a.vy = 0;
    const destino = pivoteX + lado * (C.MEDIA - 8);
    if (caminata > 0) {
      const p = 1 - caminata / C.TICKS_CAMINATA;
      const origen = pivoteX - lado * (C.MEDIA - 8);
      a.x = origen + (destino - origen) * p;
      a.y = C.PIVOTE_Y - 8 - Math.sin(p * Math.PI) * 18;
    } else {
      a.x = destino;
      a.y = C.PIVOTE_Y + C.ALZA - 10;
    }
  }

  function colocarVoladorArriba(): void {
    const v = acros[volador];
    v.x = pivoteX - lado * (C.MEDIA - 6);
    v.y = 200;
    v.vx = 0;
    v.vy = 0;
    v.enVuelo = true;
  }

  function nuevaPartida(): void {
    fase = "intro";
    ticksFase = 0;
    puntaje = 0;
    vidas = C.VIDAS;
    nivel = 1;
    pivoteX = 400;
    lado = -1;
    volador = 0;
    enfriarGiro = 0;
    caminata = 0;
    objetivo = null;
    mascara = 0;
    mensaje = "";
    ticksMensaje = 0;
    acros = [
      { x: 0, y: 0, vx: 0, vy: 0, enVuelo: true },
      { x: 0, y: 0, vx: 0, vy: 0, enVuelo: false },
    ];
    filas = crearFilas();
    colocarVoladorArriba();
    colocarCompanero();
    entrada.limpiar();
  }

  function velFilas(): number {
    return Math.min(2, 0.7 + 0.15 * (nivel - 1));
  }

  function avisar(s: string): void {
    mensaje = s;
    ticksMensaje = 90;
  }

  function filaLimpia(fi: number): void {
    const f = filas[fi];
    if (fi === 0) {
      if (vidas < C.VIDAS_MAX) vidas += 1;
      cx.sonido.efecto("premio");
      avisar("¡FILA ROJA! +1 VIDA");
    } else {
      avisar("¡FILA COMPLETA!");
    }
    f.reponer = C.TICKS_REPONER;
    mascara |= 1 << fi;
    if (mascara === 7) {
      mascara = 0;
      nivel += 1;
      avisar(`NIVEL ${nivel}`);
    }
  }

  function reventar(fi: number, i: number): void {
    const f = filas[fi];
    if (!f.vivos[i]) return;
    f.vivos[i] = false;
    puntaje += f.puntos;
    cx.sonido.efecto("pop");
    if (f.vivos.every((v) => !v)) filaLimpia(fi);
  }

  function girar(): void {
    if (fase !== "jugando" || enfriarGiro > 0) return;
    lado = lado === -1 ? 1 : -1;
    enfriarGiro = C.ENFRIAR_GIRO;
    caminata = C.TICKS_CAMINATA;
    cx.sonido.efecto("girar");
  }

  function recepcion(d: number, v: number): void {
    const r = impulso(d, v);
    const aterriza = acros[volador];
    const comp = acros[1 - volador];
    const ladoComp = lado;
    caminata = 0;
    // El que aterriza ocupa el extremo libre, que pasa a ser el bajo.
    lado = (-lado) as -1 | 1;
    aterriza.enVuelo = false;
    aterriza.vx = 0;
    aterriza.vy = 0;
    // El compañero sale desde su extremo (ahora alto) hacia el lado contrario.
    comp.x = pivoteX + ladoComp * (C.MEDIA - 8);
    comp.y = C.PIVOTE_Y - C.ALZA - 10;
    comp.vy = -r.vy;
    comp.vx = -ladoComp * r.vy * Math.tan((r.angulo * Math.PI) / 180);
    comp.enVuelo = true;
    volador = 1 - volador;
    colocarCompanero();
    cx.sonido.efecto("boing");
  }

  function fallo(): void {
    vidas = Math.max(0, vidas - 1);
    const v = acros[volador];
    v.y = C.PISO - C.R_ACRO;
    v.vx = 0;
    v.vy = 0;
    cx.sonido.efecto("fallo");
    if (vidas <= 0) {
      fase = "fin";
      cx.sonido.efecto("finJuego");
    } else {
      fase = "transicion";
    }
    ticksFase = 0;
  }

  function moverPivote(): void {
    const izq = entrada.activa("izq");
    const der = entrada.activa("der");
    if (izq || der) objetivo = null;
    if (izq) pivoteX -= C.VEL_TECLA;
    if (der) pivoteX += C.VEL_TECLA;
    if (objetivo !== null) {
      const dx = clamp(objetivo, PIV_MIN, PIV_MAX) - pivoteX;
      if (Math.abs(dx) <= C.VEL_PUNTERO) {
        pivoteX += dx;
        objetivo = null;
      } else pivoteX += Math.sign(dx) * C.VEL_PUNTERO;
    }
    pivoteX = clamp(pivoteX, PIV_MIN, PIV_MAX);
  }

  function actualizarFilas(): void {
    const vel = velFilas();
    for (const f of filas) {
      f.offset += vel * f.direccion;
      if (f.offset > 1e6 || f.offset < -1e6) f.offset %= ANCHO;
      if (f.reponer > 0) {
        f.reponer -= 1;
        if (f.reponer === 0) f.vivos.fill(true);
      }
    }
  }

  function actualizarVolador(): void {
    const v = acros[volador];
    const yPrev = v.y;
    v.vy += C.G;
    v.x += v.vx;
    v.y += v.vy;
    if (v.x < 10) {
      v.x = 10;
      v.vx = Math.abs(v.vx);
    } else if (v.x > ANCHO - 10) {
      v.x = ANCHO - 10;
      v.vx = -Math.abs(v.vx);
    }
    if (v.y < 12) {
      v.y = 12;
      v.vy = Math.abs(v.vy) * 0.5;
    }
    // Globos: cada uno puntúa una sola vez (vivo → reventado).
    const lim = (C.R_GLOBO + C.R_ACRO) ** 2;
    for (let fi = 0; fi < filas.length; fi++) {
      const f = filas[fi];
      const dy = v.y - C.FILAS_Y[fi];
      if (Math.abs(dy) > C.R_GLOBO + C.R_ACRO) continue;
      for (let i = 0; i < f.vivos.length; i++) {
        if (!f.vivos[i]) continue;
        const dx = v.x - xGlobo(f, i);
        if (dx * dx + dy * dy < lim) reventar(fi, i);
      }
    }
    // Recepción: la trayectoria descendente cruza la superficie del lado libre.
    if (v.vy > 0) {
      const libre = -lado;
      const rel = (v.x - pivoteX) * libre;
      if (rel >= -6 && rel <= C.MEDIA + C.TOLERANCIA) {
        const yb = yTabla(rel);
        if (yPrev + C.R_ACRO <= yb && v.y + C.R_ACRO >= yb) {
          recepcion(clamp(rel / C.MEDIA, 0, 1), v.vy);
          return;
        }
      }
    }
    if (v.y + C.R_ACRO >= C.PISO) fallo();
  }

  function tick(): void {
    ticksTotales += 1;
    ticksFase += 1;
    if (ticksMensaje > 0) ticksMensaje -= 1;
    if (fase === "fin") {
      entrada.finTick();
      return;
    }
    moverPivote();
    actualizarFilas();
    if (enfriarGiro > 0) enfriarGiro -= 1;
    if (caminata > 0) caminata -= 1;
    if (fase === "intro") {
      colocarVoladorArriba();
      if (ticksFase >= C.TICKS_INTRO) {
        fase = "jugando";
        ticksFase = 0;
      }
    } else if (fase === "jugando") {
      actualizarVolador();
    } else if (fase === "transicion") {
      if (ticksFase >= C.TICKS_CAIDA) {
        colocarVoladorArriba();
        fase = "jugando";
        ticksFase = 0;
      }
    }
    colocarCompanero();
    entrada.finTick();
  }

  // ---------- fixtures ----------
  function prepararJugada(): void {
    if (fase === "fin") return;
    fase = "jugando";
    ticksFase = 0;
    caminata = 0;
    colocarCompanero();
  }

  function fixture(nombre: string, ...args: unknown[]): void {
    if (fase === "fin") return;
    const v = acros[volador];
    if (nombre === "recepcion") {
      prepararJugada();
      const rel = C.MEDIA - 6;
      v.x = pivoteX - lado * rel;
      v.y = yTabla(rel) - C.R_ACRO - 3;
      v.vx = 0;
      v.vy = 3;
      v.enVuelo = true;
    } else if (nombre === "caida") {
      prepararJugada();
      v.x = pivoteX > 400 ? 60 : 740;
      v.y = C.PISO - C.R_ACRO - 2;
      v.vx = 0;
      v.vy = 3;
      v.enVuelo = true;
    } else if (nombre === "globo") {
      const fi = clamp(Math.floor(finito(args[0])), 0, 2);
      const i = clamp(Math.floor(finito(args[1])), 0, C.N_GLOBOS - 1);
      prepararJugada();
      v.x = xGlobo(filas[fi], i);
      v.y = C.FILAS_Y[fi] + C.R_GLOBO + C.R_ACRO - 2;
      v.vx = 0;
      v.vy = -1.5;
      v.enVuelo = true;
    } else if (nombre === "dejarUno") {
      const fi = clamp(Math.floor(finito(args[0])), 0, 2);
      const f = filas[fi];
      f.reponer = 0;
      for (let i = 0; i < f.vivos.length; i++) f.vivos[i] = i === 0;
    }
  }

  // ---------- dibujo ----------
  function dibujar(ctx: CanvasRenderingContext2D, ms: number): void {
    const reducir = cx.opciones().reducirMovimiento;
    // Carpa nocturna original: franjas violeta/añil y guirnalda de luces.
    const g = ctx.createLinearGradient(0, 0, 0, 600);
    g.addColorStop(0, "#1a0f3a");
    g.addColorStop(1, "#3b1550");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 800, 600);
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = i % 2 ? "rgba(255,120,80,0.07)" : "rgba(120,200,255,0.05)";
      ctx.beginPath();
      ctx.moveTo(400, -40);
      ctx.lineTo(i * 90 - 50, 600);
      ctx.lineTo(i * 90 + 40, 600);
      ctx.closePath();
      ctx.fill();
    }
    for (let i = 0; i < 26; i++) {
      const on = reducir ? true : Math.floor(ms / 300 + i) % 3 !== 0;
      ctx.fillStyle = on ? "#ffd86b" : "#6b4a2a";
      ctx.fillRect(i * 32 + 6, 12 + Math.sin(i * 0.8) * 4, 4, 4);
    }
    // Globos
    for (let fi = 0; fi < filas.length; fi++) {
      const f = filas[fi];
      const col = fi === 0 ? "#ff3b4f" : fi === 1 ? "#3d7bff" : "#ffe97a";
      for (let i = 0; i < f.vivos.length; i++) {
        if (!f.vivos[i]) continue;
        const x = xGlobo(f, i);
        const y = C.FILAS_Y[fi];
        ctx.strokeStyle = "rgba(255,255,255,0.4)";
        ctx.beginPath();
        ctx.moveTo(x, y + C.R_GLOBO);
        ctx.lineTo(x + 2, y + C.R_GLOBO + 8);
        ctx.stroke();
        ctx.fillStyle = col;
        ctx.fillRect(x - 8, y - 11, 16, 20);
        ctx.fillRect(x - 11, y - 7, 22, 12);
        ctx.fillStyle = "rgba(255,255,255,0.6)";
        ctx.fillRect(x - 6, y - 8, 4, 4);
      }
    }
    // Piso
    ctx.fillStyle = "#24123a";
    ctx.fillRect(0, C.PISO, 800, 20);
    ctx.fillStyle = "#e0a13a";
    for (let x = 0; x < 800; x += 40) ctx.fillRect(x, C.PISO, 20, 4);
    // Balancín
    const yIzq = lado === -1 ? C.PIVOTE_Y + C.ALZA : C.PIVOTE_Y - C.ALZA;
    const yDer = lado === 1 ? C.PIVOTE_Y + C.ALZA : C.PIVOTE_Y - C.ALZA;
    ctx.fillStyle = "#c9c2ff";
    ctx.beginPath();
    ctx.moveTo(pivoteX, C.PIVOTE_Y);
    ctx.lineTo(pivoteX - 16, C.PISO);
    ctx.lineTo(pivoteX + 16, C.PISO);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = enfriarGiro > 0 ? "#ffffff" : "#ff9d2e";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(pivoteX - C.MEDIA, yIzq);
    ctx.lineTo(pivoteX + C.MEDIA, yDer);
    ctx.stroke();
    ctx.lineWidth = 1;
    // Marca del extremo receptor
    ctx.fillStyle = "#7dffb0";
    const xr = pivoteX - lado * C.MEDIA;
    ctx.fillRect(xr - 4, C.PIVOTE_Y - C.ALZA - 12, 8, 4);
    // Acróbatas 16×16
    for (let i = 0; i < 2; i++) {
      const a = acros[i];
      const espejo = a.enVuelo ? a.vx < 0 : false;
      dibujarSprite(ctx, ACRO_A, i === 0 ? PAL_A : PAL_B, Math.round(a.x - 8), Math.round(a.y - 8), 1, espejo);
    }
    // HUD
    texto(ctx, `SCORE ${puntaje}`, 14, 38, 18, "#ffffff");
    texto(ctx, `LIVES ${vidas}`, 400, 38, 18, "#ff9db0", "center");
    texto(ctx, `NIVEL ${nivel}`, 786, 38, 18, "#9de7ff", "right");
    texto(ctx, "←/→ A/D ratón: mover · Espacio/clic: girar", 400, 592, 12, "#d8d0ff", "center");
    if (ticksMensaje > 0) texto(ctx, mensaje, 400, 260, 26, "#ffe66d", "center");
    if (fase === "intro") {
      texto(ctx, "¡CIRCO BALANCÍN!", 400, 280, 34, "#ffd34d", "center");
      texto(ctx, "Recibe al acróbata en el extremo libre", 400, 320, 16, "#ffffff", "center");
    } else if (fase === "transicion") {
      texto(ctx, "¡AY!", 400, 300, 34, "#ff6b6b", "center");
    } else if (fase === "fin") {
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      ctx.fillRect(0, 0, 800, 600);
      texto(ctx, "FIN DE LA FUNCIÓN", 400, 270, 36, "#ff6b6b", "center");
      texto(ctx, `Puntaje ${puntaje} · Enter o Reiniciar`, 400, 320, 18, "#ffffff", "center");
    }
    if (pausado && fase !== "fin") {
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.fillRect(0, 0, 800, 600);
      texto(ctx, "PAUSA", 400, 300, 40, "#ffffff", "center");
    }
  }

  // ---------- entrada ----------
  const ACCION: Record<string, string> = {
    arrowleft: "izq",
    a: "izq",
    "tactil-izq": "izq",
    arrowright: "der",
    d: "der",
    "tactil-der": "der",
  };

  function teclaAbajo(t: string, repetida: boolean): void {
    const acc = ACCION[t];
    if (acc) {
      entrada.presionar(acc, t);
      return;
    }
    if (repetida) return;
    if (t === "espacio" || t === "tactil-girar") {
      if (pausado) return;
      if (fase === "intro") {
        fase = "jugando";
        ticksFase = 0;
      } else girar();
    } else if (t === "enter") {
      if (fase === "fin") nuevaPartida();
      else if (fase === "intro" && !pausado) {
        fase = "jugando";
        ticksFase = 0;
      }
    }
  }

  function teclaArriba(t: string): void {
    const acc = ACCION[t];
    if (acc) entrada.soltar(acc, t);
  }

  function puntero(tipo: TipoPuntero, x: number, _y: number, tipoPuntero: string, boton: number): void {
    if (pausado || fase === "fin") return;
    if (tipo === "move" || (tipo === "down" && tipoPuntero === "touch")) objetivo = x;
    if (tipo === "down" && tipoPuntero !== "touch" && boton === 0) {
      if (fase === "intro") {
        fase = "jugando";
        ticksFase = 0;
      } else girar();
    }
  }

  nuevaPartida();

  const api = {
    estado: () => ({
      fase: pausado && fase !== "fin" ? "pausa" : fase,
      puntaje,
      vidas,
      nivel,
      pivoteX,
      orientacion: lado === -1 ? "izq" : "der",
      acrobatas: acros.map((a) => ({ x: a.x, y: a.y, vx: a.vx, vy: a.vy, enVuelo: a.enVuelo })),
      filas: filas.map((f) => ({
        puntos: f.puntos,
        direccion: f.direccion,
        globos: f.vivos.map((vivo, i) => ({ x: xGlobo(f, i), vivo })),
      })),
      ticks: ticksTotales,
    }),
    impulso,
    fixture,
  };

  return {
    id: "circo",
    tick,
    dibujar,
    teclaAbajo,
    teclaArriba,
    soltarTodo: () => entrada.limpiar(),
    puntero,
    setPausa: (p) => {
      pausado = p;
      entrada.limpiar();
    },
    puedePausar: () => fase !== "fin",
    reiniciar: nuevaPartida,
    destruir: () => entrada.limpiar(),
    puntaje: () => puntaje,
    cursorOculto: () => false,
    api,
    ayuda:
      "<h2>Circo Balancín</h2><p>Mueve el balancín para que el acróbata en vuelo caiga sobre el extremo libre (marca verde): así lanza a su compañero. Caer más cerca del extremo lanza más alto.</p><ul><li>Mover: ← → o A D, ratón, o arrastrar/botones táctiles.</li><li>Girar el balancín: Espacio, clic o «Girar».</li><li>Globos: rojo 10, azul 5, amarillo 2. Limpiar la fila roja da +1 vida (máx. 9).</li><li>5 vidas; caer al suelo resta una.</li><li>P pausa, U silencio, ESC menú.</li></ul>",
  };
}
