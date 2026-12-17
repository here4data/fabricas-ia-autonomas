import { dibujarSprite, texto } from "../sprites";
import { clamp, finito, type Contexto, type Juego, type TipoPuntero } from "../tipos";

/**
 * Galería Alada (PRD §7). Bruma, un búho mecánico de latón, presenta cada oleada.
 * 10 patos mecánicos por nivel en oleadas de 1–2, 3 balas por oleada, umbral 6/7/8/9.
 */
export type FaseTiro =
  | "INTRO_COMPANION"
  | "SPAWN"
  | "FLYING"
  | "HIT_FALL"
  | "FLY_AWAY"
  | "COMPANION_RETRIEVE"
  | "COMPANION_SHRUG"
  | "NEXT_WAVE"
  | "LEVEL_RESULT"
  | "NEXT_LEVEL"
  | "GAME_OVER";

type EstadoPato = "volando" | "cayendo" | "huyendo" | "fuera";

interface Pato {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  vivo: boolean;
  estado: EstadoPato;
  giro: number; // ticks hasta el próximo cambio de rumbo
  t: number; // ticks en el estado actual
}

export const T = {
  PATOS_NIVEL: 10,
  BALAS: 3,
  PUNTOS: 100,
  AREA: { x0: 30, x1: 770, y0: 40, y1: 380 },
  HIT_W: 22, // semiancho del hitbox (sprite 40×28)
  HIT_H: 17,
  INTRO1: 150,
  INTRO: 90,
  SPAWN: 20,
  MIN_RESOLVER: 20,
  BRUMA: 75,
  NEXT_WAVE: 20,
  LEVEL_RESULT: 150,
  NEXT_LEVEL: 60,
  DESTELLO: 2,
  SUELO: 430,
};

export function umbralNivel(n: number): number {
  return n <= 1 ? 6 : n === 2 ? 7 : n === 3 ? 8 : 9;
}

export function timeoutNivel(n: number): number {
  return clamp(10 - (n - 1) * 0.5, 5, 15);
}

const PATO = [
  "......kkkk..........",
  ".....kggggk.........",
  "....kgwgggk.........",
  "....kggggkooo.......",
  ".....kggk.oo........",
  "..k...kbbbbbk.......",
  ".kbk.kbbbbbbbk......",
  ".kbbkbbyybbbbbk.....",
  "..kbbbbyybbbbbbk..s.",
  "...kbbbbbbbbbbbbkss.",
  "....kbbbbbbbbbbbk...",
  ".....kkbbbbbbbkk....",
  ".......kkkkkkk......",
  "........s...s.......",
];
const PAL_PATO: Record<string, string> = { k: "#1a1226", g: "#2fa39a", w: "#ffffff", o: "#ffb02e", b: "#c8463c", y: "#ffd86b", s: "#b7b0c9" };
const PAL_PATO_ALA: Record<string, string> = { ...PAL_PATO, b: "#e0644f" };

const BRUMA = [
  "...kk........kk...",
  "...kbk......kbk...",
  "...kbbkkkkkkbbk...",
  "..kbbbbbbbbbbbbk..",
  "..kbyyybbbbyyybk..",
  ".kbyccyybbyyccybk.",
  ".kbyceyybbyyceybk.",
  ".kbyyyybbbbyyyybk.",
  ".kbbbbbboobbbbbbk.",
  ".kbbrrbbbobbbrrbbk",
  "kbbrrrrbbbbrrrrbbk",
  "kbbrgrrbbbbrrgrbbk",
  "kbbrrrrbbbbrrrrbbk",
  ".kbbrrbbbbbbrrbbk.",
  ".kbbbbbbbbbbbbbbk.",
  "..kbbbbbbbbbbbbk..",
  "...kkbbbbbbbbkk...",
  ".....kookkook.....",
  "....koo....ook....",
];
const PAL_BRUMA: Record<string, string> = { k: "#2b1a0e", b: "#c9933a", y: "#f3d27a", c: "#6fe3ff", e: "#0b1a2a", o: "#8a5a22", r: "#e8b95a", g: "#7a4f1c" };

export function crearTiro(cx: Contexto): Juego {
  let fase: FaseTiro = "INTRO_COMPANION";
  let pausado = false;
  let ticksFase = 0;
  let nivel = 1;
  let aciertos = 0;
  let patosNivel = 0;
  let balas = T.BALAS;
  let tiempo = timeoutNivel(1) * 60; // ticks
  let puntaje = 0;
  let destello = 0;
  let patos: Pato[] = [];
  let siguienteId = 1;
  let aciertosOla = 0;
  let ticksTotales = 0;
  let mira = { x: 400, y: 300, visible: false };
  let marcaDisparo = { x: 0, y: 0, t: 0 };

  function velocidad(): number {
    return Math.min(5, 2.0 + 0.35 * (nivel - 1));
  }

  function entrar(f: FaseTiro): void {
    fase = f;
    ticksFase = 0;
  }

  function nuevaPartida(): void {
    nivel = 1;
    puntaje = 0;
    iniciarNivel();
  }

  function iniciarNivel(): void {
    aciertos = 0;
    patosNivel = 0;
    balas = T.BALAS;
    tiempo = timeoutNivel(nivel) * 60;
    patos = [];
    destello = 0;
    entrar("INTRO_COMPANION");
  }

  function iniciarOleada(): void {
    const restantes = T.PATOS_NIVEL - patosNivel;
    const n = Math.min(restantes, cx.rng() < 0.5 ? 1 : 2);
    patos = [];
    for (let i = 0; i < n; i++) {
      patos.push({
        id: siguienteId++,
        x: 120 + cx.rng() * 560,
        y: T.SUELO - 8,
        vx: 0,
        vy: -2,
        vivo: true,
        estado: "volando",
        giro: 0,
        t: 0,
      });
    }
    patosNivel += n;
    balas = T.BALAS;
    aciertosOla = 0;
    tiempo = timeoutNivel(nivel) * 60;
    entrar("SPAWN");
  }

  function rumbo(p: Pato, base: number | null): void {
    const v = velocidad();
    const ang = base === null ? -Math.PI / 2 + (cx.rng() - 0.5) * 2.0 : base + (cx.rng() - 0.5) * 2.4;
    p.vx = Math.cos(ang) * v;
    p.vy = Math.sin(ang) * v;
    p.giro = 40 + Math.floor(cx.rng() * 60);
  }

  function moverVolando(p: Pato): void {
    p.giro -= 1;
    if (p.giro <= 0) rumbo(p, Math.atan2(p.vy, p.vx));
    p.x += p.vx;
    p.y += p.vy;
    const a = T.AREA;
    if (p.x < a.x0) {
      p.x = a.x0;
      p.vx = Math.abs(p.vx);
    } else if (p.x > a.x1) {
      p.x = a.x1;
      p.vx = -Math.abs(p.vx);
    }
    if (p.y < a.y0) {
      p.y = a.y0;
      p.vy = Math.abs(p.vy);
    } else if (p.y > a.y1) {
      p.y = a.y1;
      p.vy = -Math.abs(p.vy);
    }
  }

  function moverOtros(p: Pato): void {
    p.t += 1;
    if (p.estado === "cayendo") {
      if (p.t > 15) {
        p.vy = Math.min(9, p.vy + 0.4);
        p.y += p.vy;
        if (p.y >= T.SUELO) {
          p.y = T.SUELO;
          p.estado = "fuera";
          cx.sonido.efecto("pop");
        }
      }
    } else if (p.estado === "huyendo") {
      p.y += p.vy;
      p.x += p.vx;
      if (p.y < -40) p.estado = "fuera";
    }
  }

  function volando(): Pato[] {
    return patos.filter((p) => p.estado === "volando");
  }

  function entrarHuida(): void {
    for (const p of patos) {
      if (p.estado === "volando") {
        p.estado = "huyendo";
        p.t = 0;
        p.vy = -5;
        p.vx = p.vx >= 0 ? 2 : -2;
      }
    }
    cx.sonido.efecto("huida");
    entrar("FLY_AWAY");
  }

  function cerrarOleada(): void {
    if (aciertosOla > 0) entrar("HIT_FALL");
    else entrarHuida();
  }

  function disparar(x: number, y: number): boolean {
    if (pausado || fase !== "FLYING" || balas <= 0) return false;
    const px = finito(x, -1);
    const py = finito(y, -1);
    balas -= 1;
    destello = T.DESTELLO;
    marcaDisparo = { x: px, y: py, t: 12 };
    cx.sonido.efecto("disparo");
    let elegido: Pato | null = null;
    let mejor = Infinity;
    for (const p of patos) {
      if (p.estado !== "volando") continue;
      const dx = Math.abs(px - p.x);
      const dy = Math.abs(py - p.y);
      if (dx <= T.HIT_W && dy <= T.HIT_H) {
        const d = dx * dx + dy * dy;
        if (d < mejor) {
          mejor = d;
          elegido = p;
        }
      }
    }
    if (elegido) {
      elegido.vivo = false;
      elegido.estado = "cayendo";
      elegido.t = 0;
      elegido.vx = 0;
      elegido.vy = 0;
      aciertos += 1;
      aciertosOla += 1;
      puntaje += T.PUNTOS;
      cx.sonido.efecto("acierto");
    }
    if (volando().length === 0 || balas === 0) cerrarOleada();
    return elegido !== null;
  }

  function tick(): void {
    ticksTotales += 1;
    ticksFase += 1;
    if (destello > 0) destello -= 1;
    if (marcaDisparo.t > 0) marcaDisparo.t -= 1;
    switch (fase) {
      case "INTRO_COMPANION":
        if (ticksFase >= (nivel === 1 ? T.INTRO1 : T.INTRO)) iniciarOleada();
        break;
      case "SPAWN":
        for (const p of patos) p.y += p.vy;
        if (ticksFase >= T.SPAWN) {
          for (const p of patos) rumbo(p, null);
          entrar("FLYING");
        }
        break;
      case "FLYING":
        for (const p of patos) {
          if (p.estado === "volando") moverVolando(p);
          else moverOtros(p);
        }
        tiempo = Math.max(0, tiempo - 1);
        if (volando().length === 0) cerrarOleada();
        else if (tiempo <= 0) cerrarOleada();
        break;
      case "HIT_FALL":
        for (const p of patos) {
          if (p.estado === "volando") moverVolando(p);
          else moverOtros(p);
        }
        if (ticksFase >= T.MIN_RESOLVER && !patos.some((p) => p.estado === "cayendo")) {
          entrar("COMPANION_RETRIEVE");
          cx.sonido.efecto("premio");
        }
        break;
      case "COMPANION_RETRIEVE":
        for (const p of patos) if (p.estado === "volando") moverVolando(p);
        if (ticksFase >= T.BRUMA) {
          if (volando().length > 0) entrarHuida();
          else entrar("NEXT_WAVE");
        }
        break;
      case "FLY_AWAY":
        for (const p of patos) moverOtros(p);
        if (ticksFase >= T.MIN_RESOLVER && !patos.some((p) => p.estado === "huyendo")) {
          entrar("COMPANION_SHRUG");
          cx.sonido.efecto("ulular");
        }
        break;
      case "COMPANION_SHRUG":
        if (ticksFase >= T.BRUMA) entrar("NEXT_WAVE");
        break;
      case "NEXT_WAVE":
        if (ticksFase >= T.NEXT_WAVE) {
          if (patosNivel >= T.PATOS_NIVEL) entrar("LEVEL_RESULT");
          else iniciarOleada();
        }
        break;
      case "LEVEL_RESULT":
        if (ticksFase >= T.LEVEL_RESULT) {
          if (aciertos >= umbralNivel(nivel)) {
            entrar("NEXT_LEVEL");
            cx.sonido.efecto("premio");
          } else {
            entrar("GAME_OVER");
            cx.sonido.efecto("finJuego");
          }
        }
        break;
      case "NEXT_LEVEL":
        if (ticksFase >= T.NEXT_LEVEL) {
          nivel += 1;
          iniciarNivel();
        }
        break;
      case "GAME_OVER":
        break;
    }
  }

  // ---------- dibujo ----------
  function dibujarBruma(ctx: CanvasRenderingContext2D, x: number, y: number, ms: number): void {
    dibujarSprite(ctx, BRUMA, PAL_BRUMA, Math.round(x - 27), Math.round(y - 28), 3);
    // engranaje del pecho
    ctx.strokeStyle = "#5a3a12";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y + 8, 5, ms / 300, ms / 300 + Math.PI * 1.6);
    ctx.stroke();
    ctx.lineWidth = 1;
  }

  function dibujar(ctx: CanvasRenderingContext2D, ms: number): void {
    const op = cx.opciones();
    // Cielo de atardecer violeta-ámbar
    const g = ctx.createLinearGradient(0, 0, 0, 430);
    g.addColorStop(0, "#2a1650");
    g.addColorStop(0.55, "#a8467a");
    g.addColorStop(1, "#ffb15e");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 800, 430);
    ctx.fillStyle = "rgba(255,230,170,0.85)";
    ctx.beginPath();
    ctx.arc(620, 360, 46, 0, Math.PI * 2);
    ctx.fill();
    // Colinas lejanas
    ctx.fillStyle = "#3b2a5c";
    ctx.beginPath();
    ctx.moveTo(0, 430);
    for (let x = 0; x <= 800; x += 40) ctx.lineTo(x, 380 + Math.sin(x / 90) * 18);
    ctx.lineTo(800, 430);
    ctx.fill();
    // Patos
    for (const p of patos) {
      if (p.estado === "fuera") continue;
      const ala = Math.floor(ms / 120 + p.id) % 2 === 0 && !op.reducirMovimiento;
      ctx.save();
      ctx.translate(p.x, p.y);
      if (p.estado === "cayendo") {
        ctx.rotate(p.t > 15 ? Math.PI : (p.t / 15) * Math.PI);
      }
      dibujarSprite(ctx, PATO, ala ? PAL_PATO_ALA : PAL_PATO, -20, -14, 2, p.vx < 0);
      ctx.restore();
    }
    // Pradera de hierba cobriza y cerca de feria
    ctx.fillStyle = "#4a2e1f";
    ctx.fillRect(0, 430, 800, 170);
    ctx.fillStyle = "#7c4a2a";
    for (let x = 0; x < 800; x += 12) {
      ctx.fillRect(x, 420 + ((x * 7) % 11), 4, 30);
    }
    ctx.fillStyle = "#d9a35a";
    for (let x = 10; x < 800; x += 70) ctx.fillRect(x, 470, 8, 50);
    ctx.fillRect(0, 482, 800, 6);
    ctx.fillRect(0, 504, 800, 6);
    // Arbustos de Bruma
    ctx.fillStyle = "#2f4a3a";
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(110 + i * 26, 470, 26, 0, Math.PI * 2);
      ctx.fill();
    }
    // Bruma
    let bx = 150;
    let by = -999;
    if (fase === "INTRO_COMPANION") {
      const dur = nivel === 1 ? T.INTRO1 : T.INTRO;
      const t = ticksFase / dur;
      if (t < 0.35) {
        bx = 150;
        by = -40 + (t / 0.35) * 480;
      } else if (t < 0.8) {
        by = 440;
        bx = 150 + Math.sin((t - 0.35) * 14) * 6;
      } else {
        by = 440 + ((t - 0.8) / 0.2) * 50;
      }
    } else if (fase === "COMPANION_RETRIEVE") {
      by = 470 - Math.min(1, ticksFase / 20) * 40;
    } else if (fase === "COMPANION_SHRUG") {
      by = 470 - Math.min(1, ticksFase / 20) * 40 + (op.reducirMovimiento ? 0 : Math.sin(ticksFase / 4) * 3);
    }
    if (by > -100) {
      dibujarBruma(ctx, bx, by, ms);
      if (fase === "COMPANION_RETRIEVE") {
        const n = Math.max(1, aciertosOla);
        for (let i = 0; i < n; i++) dibujarSprite(ctx, PATO, PAL_PATO, bx - 40 + i * 44, by - 60, 2);
        texto(ctx, "¡Pieza recogida!", bx + 60, by - 50, 14, "#fff2c0");
      } else if (fase === "COMPANION_SHRUG") {
        texto(ctx, "¡Uuh-uuh!", bx + 50, by - 40, 16, "#fff2c0");
      }
      ctx.fillStyle = "#2f4a3a";
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(110 + i * 26, 492, 22, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // HUD
    ctx.fillStyle = "rgba(20,10,30,0.75)";
    ctx.fillRect(0, 540, 800, 60);
    texto(ctx, `BALAS ${"●".repeat(balas)}${"○".repeat(T.BALAS - balas)}`, 16, 556, 16, "#ffe6a8");
    texto(ctx, `ACIERTOS ${aciertos}/${T.PATOS_NIVEL} (meta ${umbralNivel(nivel)})`, 16, 582, 14, "#ffffff");
    texto(ctx, `NIVEL ${nivel}`, 400, 556, 16, "#9de7ff", "center");
    texto(ctx, `TIEMPO ${(tiempo / 60).toFixed(1)}`, 400, 582, 14, fase === "FLYING" ? "#ffd34d" : "#a89bc9", "center");
    texto(ctx, `PUNTAJE ${puntaje}`, 784, 556, 16, "#ffffff", "right");
    texto(ctx, `PATOS ${patosNivel}/10`, 784, 582, 14, "#ffffff", "right");
    // Mensajes de fase
    if (fase === "INTRO_COMPANION") {
      texto(ctx, `NIVEL ${nivel}`, 400, 200, 34, "#ffe66d", "center");
      texto(ctx, `Acierta ${umbralNivel(nivel)} de 10 patos`, 400, 240, 18, "#ffffff", "center");
    } else if (fase === "FLY_AWAY") {
      texto(ctx, "FLY AWAY", 400, 220, 34, "#ffd0f0", "center");
    } else if (fase === "LEVEL_RESULT") {
      const ok = aciertos >= umbralNivel(nivel);
      texto(ctx, `${aciertos}/10 · meta ${umbralNivel(nivel)}`, 400, 210, 30, "#ffffff", "center");
      texto(ctx, ok ? "¡NIVEL SUPERADO!" : "Meta no alcanzada", 400, 250, 24, ok ? "#7dffb0" : "#ff8a8a", "center");
    } else if (fase === "NEXT_LEVEL") {
      texto(ctx, "Los patos aceleran…", 400, 230, 24, "#ffe66d", "center");
    } else if (fase === "GAME_OVER") {
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      ctx.fillRect(0, 0, 800, 540);
      texto(ctx, "FIN DE LA GALERÍA", 400, 250, 34, "#ff6b6b", "center");
      texto(ctx, `Puntaje ${puntaje} · Reiniciar para jugar otra vez`, 400, 296, 16, "#ffffff", "center");
    }
    // Disparo: destello blanco 2 ticks o feedback localizado (reducir destellos)
    if (destello > 0) {
      if (op.reducirDestellos) {
        ctx.strokeStyle = "rgba(255,240,200,0.8)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(marcaDisparo.x, marcaDisparo.y, 18, 0, Math.PI * 2);
        ctx.stroke();
        ctx.lineWidth = 1;
      } else {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, 800, 600);
      }
    } else if (marcaDisparo.t > 0) {
      ctx.strokeStyle = `rgba(255,240,200,${(marcaDisparo.t / 12).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(marcaDisparo.x, marcaDisparo.y, 10 + (12 - marcaDisparo.t), 0, Math.PI * 2);
      ctx.stroke();
    }
    // Mira
    if (mira.visible) {
      ctx.strokeStyle = "#fff6c8";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mira.x, mira.y, 12, 0, Math.PI * 2);
      ctx.moveTo(mira.x - 18, mira.y);
      ctx.lineTo(mira.x - 6, mira.y);
      ctx.moveTo(mira.x + 6, mira.y);
      ctx.lineTo(mira.x + 18, mira.y);
      ctx.moveTo(mira.x, mira.y - 18);
      ctx.lineTo(mira.x, mira.y - 6);
      ctx.moveTo(mira.x, mira.y + 6);
      ctx.lineTo(mira.x, mira.y + 18);
      ctx.stroke();
      ctx.lineWidth = 1;
    }
    if (pausado) {
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.fillRect(0, 0, 800, 600);
      texto(ctx, "PAUSA", 400, 300, 40, "#ffffff", "center");
    }
  }

  function puntero(tipo: TipoPuntero, x: number, y: number, tipoPuntero: string, boton: number): void {
    mira = { x, y, visible: tipoPuntero !== "touch" || tipo === "down" };
    if (tipo === "down" && (tipoPuntero === "touch" || boton === 0)) disparar(x, y);
  }

  nuevaPartida();

  const api = {
    estado: () => ({
      fase,
      nivel,
      umbral: umbralNivel(nivel),
      patosNivel,
      aciertos,
      balas,
      tiempoRestante: tiempo / 60,
      puntaje,
      destello: destello > 0,
      patos: patos.map((p) => ({ id: p.id, x: p.x, y: p.y, vivo: p.vivo, estado: p.estado })),
      ticks: ticksTotales,
    }),
    disparar,
  };

  return {
    id: "tiro",
    tick,
    dibujar,
    teclaAbajo: (t: string, rep: boolean) => {
      if (!rep && t === "enter" && fase === "GAME_OVER") nuevaPartida();
    },
    teclaArriba: () => undefined,
    soltarTodo: () => undefined,
    puntero,
    setPausa: (p) => {
      pausado = p;
    },
    puedePausar: () => fase !== "GAME_OVER",
    reiniciar: nuevaPartida,
    destruir: () => undefined,
    puntaje: () => puntaje,
    cursorOculto: () => !pausado && fase !== "GAME_OVER",
    api,
    ayuda:
      "<h2>Galería Alada</h2><p>Bruma, el búho mecánico de latón, presenta cada oleada de patos de feria. Apunta y dispara antes de que huyan.</p><ul><li>Disparar: clic izquierdo o tocar el pato.</li><li>3 balas por oleada; 10 patos por nivel en oleadas de 1 o 2.</li><li>Meta: 6/10 en el nivel 1, 7 en el 2, 8 en el 3 y 9 desde el 4.</li><li>Cada pato vale 100 puntos. El tiempo de cada oleada solo corre mientras vuelan.</li><li>«Reducir destellos» cambia el destello a pantalla completa por una marca local.</li><li>P pausa, U silencio, ESC menú.</li></ul>",
  };
}
