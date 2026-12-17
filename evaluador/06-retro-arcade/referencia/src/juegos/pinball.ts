import { Entrada } from "../entrada";
import { mulberry32 } from "../rng";
import { texto } from "../sprites";
import { clamp, finito, type Contexto, type Juego, type TipoPuntero } from "../tipos";

/**
 * Pinball Estelar (PRD §6). Unidades: px lógicos y ticks (60/s). g = 0.25 px/tick², 4 substeps por tick;
 * cada substep integra Δt = 1/4 tick (v += g/4; x += v/4), de modo que tras n ticks de caída libre vy = 0.25·n.
 */
export const P = {
  G: 0.25,
  SUBPASOS: 4,
  R: 8,
  VMAX: 20,
  LANZ_MIN: 4,
  LANZ_MAX: 19,
  TICKS_CARGA: 60,
  TILT_TICKS: 120,
  TILT_ESPERA: 300,
  BOLAS: 3,
  DRENAJE_Y: 620,
  CARRIL_Y: 95,
  CARRIL_MEDIO: 24,
  RAMPA_Y: 220,
  PTS_BUMPER: 100,
  PTS_SLING: 10,
  PTS_CARRIL: 25,
  PTS_RAMPA: 50,
  ENFRIAR_BUMPER: 12,
  ENFRIAR_SLING: 8,
  REPOSO: { x: 562.5, y: 572 - 8 },
};

interface Seg {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  e: number;
  r: number;
  sling: number; // -1 = pared pasiva; 0/1 = cara activa del slingshot
}

function seg(x1: number, y1: number, x2: number, y2: number, e = 0.5, r = 0, sling = -1): Seg {
  return { x1, y1, x2, y2, e, r, sling };
}

const ESPEJO = 765; // x' = 765 − x refleja el campo (220 ↔ 545)

const SEGMENTOS: Seg[] = [
  seg(220, 60, 220, 440), // pared izquierda
  seg(220, 60, 260, 20), // esquina superior izquierda
  seg(260, 20, 540, 20), // techo
  seg(540, 20, 580, 60, 0.7), // deflector del carril de lanzamiento
  seg(580, 60, 580, 600), // pared exterior derecha
  seg(545, 572, 580, 572, 0.2), // tope del émbolo
  seg(545, 130, 545, 572), // separador del carril de lanzamiento
  seg(220, 440, 300, 520), // guía de entrada izquierda
  seg(545, 440, 465, 520), // guía de entrada derecha
  seg(250, 150, 250, 330, 0.5, 2), // guía de la rampa orbital izquierda
  // Slingshot izquierdo: cara activa = hipotenusa
  seg(258, 380, 290, 468, 0.6, 2, 0),
  seg(258, 380, 258, 445, 0.5, 2),
  seg(258, 445, 290, 468, 0.5, 2),
  // Slingshot derecho (espejo)
  seg(ESPEJO - 258, 380, ESPEJO - 290, 468, 0.6, 2, 1),
  seg(ESPEJO - 258, 380, ESPEJO - 258, 445, 0.5, 2),
  seg(ESPEJO - 258, 445, ESPEJO - 290, 468, 0.5, 2),
  // Postes de los carriles A-B-C
  seg(304, 75, 304, 115, 0.5, 3),
  seg(356, 75, 356, 115, 0.5, 3),
  seg(408, 75, 408, 115, 0.5, 3),
  seg(460, 75, 460, 115, 0.5, 3),
];

const BUMPERS = [
  { x: 320, y: 195, r: 18 },
  { x: 445, y: 195, r: 18 },
  { x: 382, y: 270, r: 18 },
];

const CARRILES = [330, 382, 434];

interface Flipper {
  px: number;
  py: number;
  largo: number;
  reposo: number;
  activo: number;
  ang: number;
  omega: number; // rad/tick en el último substep
}

const FR = 7; // grosor (radio) del flipper
const W_SUBIR = 0.32; // rad/tick
const W_BAJAR = 0.16;

function crearFlippers(): Flipper[] {
  return [
    { px: 300, py: 520, largo: 70, reposo: 0.52, activo: -0.52, ang: 0.52, omega: 0 },
    { px: 465, py: 520, largo: 70, reposo: Math.PI - 0.52, activo: Math.PI + 0.52, ang: Math.PI - 0.52, omega: 0 },
  ];
}

type Fase = "lanzamiento" | "jugando" | "tilt" | "fin";

interface Bola {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

function cercano(px: number, py: number, x1: number, y1: number, x2: number, y2: number): [number, number] {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const l2 = dx * dx + dy * dy;
  let t = l2 > 1e-12 ? ((px - x1) * dx + (py - y1) * dy) / l2 : 0;
  t = clamp(t, 0, 1);
  return [x1 + t * dx, y1 + t * dy];
}

const ESTRELLAS = (() => {
  const r = mulberry32(606);
  return Array.from({ length: 70 }, () => ({ x: 222 + r() * 356, y: 22 + r() * 576, b: r() }));
})();

export function crearPinball(cx: Contexto): Juego {
  const entrada = new Entrada();
  let fase: Fase = "lanzamiento";
  let pausado = false;
  let puntaje = 0;
  let bolas = P.BOLAS;
  let multiplicador = 1;
  let carriles = [false, false, false];
  let tiltTicks = 0;
  let ultimoTilt = -1e9;
  let tick = 0;
  let carga = 0;
  let cargando = false;
  let enReposo = true;
  let bola: Bola = { x: P.REPOSO.x, y: P.REPOSO.y, vx: 0, vy: 0 };
  let flippers = crearFlippers();
  let holdIzq = 0;
  let holdDer = 0;
  const contactoBumper = [false, false, false];
  const enfriarBumper = [0, 0, 0];
  const flashBumper = [0, 0, 0];
  const enfriarSling = [0, 0];
  const flashSling = [0, 0];
  let mensaje = "";
  let ticksMensaje = 0;

  function avisar(s: string): void {
    mensaje = s;
    ticksMensaje = 75;
  }

  function sumar(p: number): void {
    if (tiltTicks > 0 || fase === "fin") return;
    puntaje += p * multiplicador;
  }

  function aReposo(): void {
    enReposo = true;
    bola = { x: P.REPOSO.x, y: P.REPOSO.y, vx: 0, vy: 0 };
    carga = 0;
    cargando = false;
  }

  function nuevaPartida(): void {
    fase = "lanzamiento";
    puntaje = 0;
    bolas = P.BOLAS;
    multiplicador = 1;
    carriles = [false, false, false];
    tiltTicks = 0;
    ultimoTilt = -1e9;
    tick = 0;
    flippers = crearFlippers();
    holdIzq = 0;
    holdDer = 0;
    contactoBumper.fill(false);
    enfriarBumper.fill(0);
    flashBumper.fill(0);
    enfriarSling.fill(0);
    flashSling.fill(0);
    mensaje = "";
    ticksMensaje = 0;
    entrada.limpiar();
    aReposo();
  }

  function lanzar(): void {
    if (fase !== "lanzamiento" || !enReposo) {
      cargando = false;
      return;
    }
    const c = clamp(carga, 0, 1);
    enReposo = false;
    bola.vx = 0;
    bola.vy = -(P.LANZ_MIN + (P.LANZ_MAX - P.LANZ_MIN) * c);
    carga = 0;
    cargando = false;
    fase = "jugando";
    cx.sonido.efecto("lanzar");
  }

  function activarTilt(): void {
    if (fase !== "jugando" && fase !== "lanzamiento") return;
    if (tick - ultimoTilt < P.TILT_ESPERA) return;
    ultimoTilt = tick;
    tiltTicks = P.TILT_TICKS;
    fase = "tilt";
    cargando = false;
    carga = 0;
    cx.sonido.efecto("tilt");
  }

  function drenar(): void {
    cx.sonido.efecto("drenaje");
    bolas = Math.max(0, bolas - 1);
    multiplicador = 1;
    carriles = [false, false, false];
    contactoBumper.fill(false);
    if (bolas <= 0) {
      fase = "fin";
      tiltTicks = 0;
      enReposo = true;
      bola = { x: P.REPOSO.x, y: P.REPOSO.y, vx: 0, vy: 0 };
      cx.sonido.efecto("finJuego");
      return;
    }
    aReposo();
    if (fase !== "tilt") fase = "lanzamiento";
    avisar(`BOLA ${P.BOLAS - bolas + 1}`);
  }

  function limitarVel(): void {
    const v2 = bola.vx * bola.vx + bola.vy * bola.vy;
    if (v2 > P.VMAX * P.VMAX) {
      const k = P.VMAX / Math.sqrt(v2);
      bola.vx *= k;
      bola.vy *= k;
    }
  }

  function chocarSegmento(s: Seg, prevX: number, prevY: number): boolean {
    const [qx, qy] = cercano(bola.x, bola.y, s.x1, s.y1, s.x2, s.y2);
    let dx = bola.x - qx;
    let dy = bola.y - qy;
    const minD = P.R + s.r;
    const d2 = dx * dx + dy * dy;
    if (d2 >= minD * minD) return false;
    let dist = Math.sqrt(d2);
    if (dist < 1e-9) {
      // Degenerado: normal del segmento orientada hacia la posición previa.
      let nx = -(s.y2 - s.y1);
      let ny = s.x2 - s.x1;
      const l = Math.hypot(nx, ny) || 1;
      nx /= l;
      ny /= l;
      if ((prevX - qx) * nx + (prevY - qy) * ny < 0) {
        nx = -nx;
        ny = -ny;
      }
      dx = nx;
      dy = ny;
      dist = 1;
    }
    const nx = dx / dist;
    const ny = dy / dist;
    bola.x = qx + nx * minD;
    bola.y = qy + ny * minD;
    const vn = bola.vx * nx + bola.vy * ny;
    if (vn < 0) {
      bola.vx -= (1 + s.e) * vn * nx;
      bola.vy -= (1 + s.e) * vn * ny;
      if (s.sling >= 0 && vn < -0.6 && enfriarSling[s.sling] === 0) {
        bola.vx += nx * 4;
        bola.vy += ny * 4;
        enfriarSling[s.sling] = P.ENFRIAR_SLING;
        flashSling[s.sling] = 10;
        sumar(P.PTS_SLING);
        cx.sonido.efecto("sling");
      }
    }
    return true;
  }

  function chocarFlipper(f: Flipper): void {
    const tx = f.px + Math.cos(f.ang) * f.largo;
    const ty = f.py + Math.sin(f.ang) * f.largo;
    const [qx, qy] = cercano(bola.x, bola.y, f.px, f.py, tx, ty);
    let dx = bola.x - qx;
    let dy = bola.y - qy;
    const minD = P.R + FR;
    const d2 = dx * dx + dy * dy;
    if (d2 >= minD * minD) return;
    let dist = Math.sqrt(d2);
    if (dist < 1e-9) {
      dx = Math.sin(f.ang);
      dy = -Math.cos(f.ang);
      if (dy > 0) {
        dx = -dx;
        dy = -dy;
      }
      dist = 1;
    }
    const nx = dx / dist;
    const ny = dy / dist;
    bola.x = qx + nx * minD;
    bola.y = qy + ny * minD;
    // Velocidad de la superficie del flipper en el punto de contacto: ω × r.
    const rx = qx - f.px;
    const ry = qy - f.py;
    const sx = -f.omega * ry;
    const sy = f.omega * rx;
    let relx = bola.vx - sx;
    let rely = bola.vy - sy;
    const vn = relx * nx + rely * ny;
    if (vn < 0) {
      relx -= 1.3 * vn * nx;
      rely -= 1.3 * vn * ny;
      bola.vx = relx + sx;
      bola.vy = rely + sy;
    }
  }

  function chocarBumpers(): void {
    for (let i = 0; i < BUMPERS.length; i++) {
      const b = BUMPERS[i];
      let dx = bola.x - b.x;
      let dy = bola.y - b.y;
      const minD = P.R + b.r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= minD * minD) {
        if (d2 > (minD + 1) * (minD + 1)) contactoBumper[i] = false;
        continue;
      }
      let dist = Math.sqrt(d2);
      if (dist < 1e-9) {
        dx = 0;
        dy = -1;
        dist = 1;
      }
      const nx = dx / dist;
      const ny = dy / dist;
      bola.x = b.x + nx * minD;
      bola.y = b.y + ny * minD;
      const vn = bola.vx * nx + bola.vy * ny;
      if (vn < 0) {
        bola.vx -= 1.9 * vn * nx;
        bola.vy -= 1.9 * vn * ny;
      }
      if (!contactoBumper[i]) {
        contactoBumper[i] = true;
        // Empuje radial.
        bola.vx += nx * 3.5;
        bola.vy += ny * 3.5;
        flashBumper[i] = 12;
        if (enfriarBumper[i] === 0) {
          enfriarBumper[i] = P.ENFRIAR_BUMPER;
          sumar(P.PTS_BUMPER);
          cx.sonido.efecto("bumper");
        }
      }
    }
  }

  function moverFlippers(): void {
    const izq = (entrada.sostenida("fizq") || holdIzq > 0) && fase !== "tilt" && fase !== "fin";
    const der = (entrada.sostenida("fder") || holdDer > 0) && fase !== "tilt" && fase !== "fin";
    const act = [izq, der];
    for (let i = 0; i < 2; i++) {
      const f = flippers[i];
      const objetivo = act[i] ? f.activo : f.reposo;
      const subiendo = act[i];
      const w = (subiendo ? W_SUBIR : W_BAJAR) / P.SUBPASOS;
      const delta = clamp(objetivo - f.ang, -w, w);
      f.ang += delta;
      f.omega = delta * P.SUBPASOS;
    }
  }

  function subpaso(): void {
    const prevX = bola.x;
    const prevY = bola.y;
    const dt = 1 / P.SUBPASOS;
    bola.vy += P.G * dt;
    bola.x += bola.vx * dt;
    bola.y += bola.vy * dt;
    for (const s of SEGMENTOS) chocarSegmento(s, prevX, prevY);
    chocarBumpers();
    for (const f of flippers) chocarFlipper(f);
    limitarVel();
    // Carriles A-B-C: solo al atravesarlos hacia arriba.
    if (prevY >= P.CARRIL_Y && bola.y < P.CARRIL_Y) {
      for (let i = 0; i < 3; i++) {
        if (Math.abs(bola.x - CARRILES[i]) < P.CARRIL_MEDIO && !carriles[i]) {
          carriles[i] = true;
          sumar(P.PTS_CARRIL);
          cx.sonido.efecto("carril");
        }
      }
      if (carriles.every((c) => c)) {
        multiplicador = 2;
        carriles = [false, false, false];
        avisar("¡MULTIPLICADOR x2!");
        cx.sonido.efecto("premio");
      }
    }
    // Rampa orbital izquierda (sensor al subir).
    if (prevY >= P.RAMPA_Y && bola.y < P.RAMPA_Y && bola.x > 220 && bola.x < 250) {
      sumar(P.PTS_RAMPA);
      avisar("RAMPA ORBITAL +50");
      cx.sonido.efecto("carril");
    }
    if (!Number.isFinite(bola.x) || !Number.isFinite(bola.y) || !Number.isFinite(bola.vx) || !Number.isFinite(bola.vy)) {
      aReposo();
      if (fase === "jugando") fase = "lanzamiento";
    }
  }

  function tickJuego(): void {
    tick += 1;
    if (ticksMensaje > 0) ticksMensaje -= 1;
    for (let i = 0; i < 3; i++) {
      if (enfriarBumper[i] > 0) enfriarBumper[i] -= 1;
      if (flashBumper[i] > 0) flashBumper[i] -= 1;
    }
    for (let i = 0; i < 2; i++) {
      if (enfriarSling[i] > 0) enfriarSling[i] -= 1;
      if (flashSling[i] > 0) flashSling[i] -= 1;
    }
    if (fase === "fin") {
      entrada.finTick();
      return;
    }
    if (tiltTicks > 0) {
      tiltTicks -= 1;
      if (tiltTicks === 0 && fase === "tilt") fase = enReposo ? "lanzamiento" : "jugando";
    }
    if (cargando && fase === "lanzamiento") carga = Math.min(1, carga + 1 / P.TICKS_CARGA);
    for (let s = 0; s < P.SUBPASOS; s++) {
      moverFlippers();
      if (!enReposo) subpaso();
      if ((fase as Fase) === "fin") break;
    }
    if (holdIzq > 0) holdIzq -= 1;
    if (holdDer > 0) holdDer -= 1;
    if (!enReposo && (fase as Fase) !== "fin") {
      if (bola.y > P.DRENAJE_Y) drenar();
      else if (bola.x > 547 && bola.y >= P.REPOSO.y - 6 && Math.abs(bola.vy) < 1 && Math.abs(bola.vx) < 1) {
        aReposo();
        if (fase === "jugando") fase = "lanzamiento";
      }
    }
    entrada.finTick();
  }

  // ---------- entrada ----------
  const ACCION: Record<string, string> = {
    z: "fizq",
    arrowleft: "fizq",
    "tactil-flipper-izq": "fizq",
    m: "fder",
    arrowright: "fder",
    "tactil-flipper-der": "fder",
    arrowdown: "embolo",
    espacio: "embolo",
    "tactil-embolo": "embolo",
  };

  function teclaAbajo(t: string, repetida: boolean): void {
    if (pausado) return;
    const acc = ACCION[t];
    if (acc) {
      const nueva = !entrada.sostenida(acc);
      entrada.presionar(acc, t);
      if (repetida || !nueva) return;
      if (acc === "fizq" || acc === "fder") {
        if (acc === "fizq") holdIzq = 6;
        else holdDer = 6;
        if (fase !== "tilt" && fase !== "fin") cx.sonido.efecto("flipper");
      } else if (acc === "embolo" && fase === "lanzamiento" && enReposo) {
        cargando = true;
      }
      return;
    }
    if (repetida) return;
    if (t === "t" || t === "tactil-tilt") activarTilt();
    else if (t === "enter" && fase === "fin") nuevaPartida();
  }

  function teclaArriba(t: string): void {
    const acc = ACCION[t];
    if (!acc) return;
    entrada.soltar(acc, t);
    if (acc === "embolo" && !entrada.sostenida("embolo") && cargando) lanzar();
  }

  function puntero(_t: TipoPuntero, _x: number, _y: number, _tp: string, _b: number): void {
    /* el pinball se controla con teclado o panel táctil */
  }

  // ---------- dibujo ----------
  function dibujar(ctx: CanvasRenderingContext2D, ms: number): void {
    const reducir = cx.opciones().reducirMovimiento;
    ctx.fillStyle = "#05030f";
    ctx.fillRect(0, 0, 800, 600);
    // Paneles laterales
    const gl = ctx.createLinearGradient(0, 0, 210, 600);
    gl.addColorStop(0, "#1c0e3d");
    gl.addColorStop(1, "#0a1f3d");
    ctx.fillStyle = gl;
    ctx.fillRect(0, 0, 212, 600);
    ctx.fillRect(588, 0, 212, 600);
    // Mesa
    ctx.fillStyle = "#0b0826";
    ctx.fillRect(220, 20, 360, 580);
    for (const e of ESTRELLAS) {
      const tw = reducir ? 0.6 : 0.4 + 0.6 * Math.abs(Math.sin(ms / 700 + e.b * 10));
      ctx.fillStyle = `rgba(200,220,255,${(tw * 0.8).toFixed(2)})`;
      ctx.fillRect(e.x, e.y, 2, 2);
    }
    ctx.fillStyle = "rgba(255,120,60,0.18)";
    ctx.beginPath();
    ctx.arc(330, 360, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,170,90,0.35)";
    ctx.beginPath();
    ctx.ellipse(330, 360, 74, 14, -0.3, 0, Math.PI * 2);
    ctx.stroke();
    // Carriles
    for (let i = 0; i < 3; i++) {
      const on = carriles[i];
      ctx.fillStyle = on ? "#7dffb0" : "#29405a";
      ctx.fillRect(CARRILES[i] - 12, 120, 24, 14);
      texto(ctx, "ABC"[i], CARRILES[i], 104, 16, on ? "#7dffb0" : "#5c7a99", "center");
    }
    // Segmentos
    ctx.lineCap = "round";
    for (const s of SEGMENTOS) {
      const flash = s.sling >= 0 && flashSling[s.sling] > 0;
      ctx.strokeStyle = s.sling >= 0 ? (flash ? "#ffffff" : "#ff5fd2") : "#48e1ff";
      ctx.lineWidth = Math.max(3, s.r * 2);
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    }
    texto(ctx, "RAMPA", 235, 240, 10, "#9de7ff", "center");
    // Bumpers (planetas)
    for (let i = 0; i < BUMPERS.length; i++) {
      const b = BUMPERS[i];
      const f = flashBumper[i] > 0;
      ctx.fillStyle = f ? "#fff6c8" : ["#ff7a59", "#8f6bff", "#3fd0c9"][i];
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = f ? "#ffffff" : "rgba(255,255,255,0.5)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r + 4, 0, Math.PI * 2);
      ctx.stroke();
      texto(ctx, "100", b.x, b.y, 10, "#1b1030", "center");
    }
    // Flippers
    ctx.strokeStyle = tiltTicks > 0 ? "#666" : "#ffb347";
    ctx.lineWidth = FR * 2;
    for (const f of flippers) {
      ctx.beginPath();
      ctx.moveTo(f.px, f.py);
      ctx.lineTo(f.px + Math.cos(f.ang) * f.largo, f.py + Math.sin(f.ang) * f.largo);
      ctx.stroke();
    }
    ctx.lineWidth = 1;
    // Émbolo
    const comp = carga * 22;
    ctx.strokeStyle = "#c9c2ff";
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) {
      const y = 576 + comp + (i * (22 - comp)) / 8;
      ctx.lineTo(i % 2 ? 556 : 569, y);
    }
    ctx.stroke();
    ctx.fillStyle = "#ffd34d";
    ctx.fillRect(549, 572 + comp, 27, 4);
    // Bola
    const gb = ctx.createRadialGradient(bola.x - 3, bola.y - 3, 1, bola.x, bola.y, P.R);
    gb.addColorStop(0, "#ffffff");
    gb.addColorStop(1, "#8a93b8");
    ctx.fillStyle = gb;
    ctx.beginPath();
    ctx.arc(bola.x, Math.min(bola.y, 640), P.R, 0, Math.PI * 2);
    ctx.fill();
    // HUD
    texto(ctx, "PINBALL", 106, 40, 24, "#ffd34d", "center");
    texto(ctx, "ESTELAR", 106, 68, 24, "#ff5fd2", "center");
    texto(ctx, "PUNTAJE", 106, 130, 16, "#9de7ff", "center");
    texto(ctx, String(puntaje), 106, 158, 26, "#ffffff", "center");
    texto(ctx, `BOLAS ${bolas}`, 106, 210, 18, "#ffffff", "center");
    texto(ctx, `x${multiplicador}`, 106, 250, 26, multiplicador > 1 ? "#7dffb0" : "#5c7a99", "center");
    texto(ctx, carriles.map((c, i) => (c ? "ABC"[i] : "·")).join(" "), 106, 286, 18, "#7dffb0", "center");
    if (tiltTicks > 0) texto(ctx, "TILT", 106, 340, 34, "#ff4d4d", "center");
    texto(ctx, "CONTROLES", 694, 40, 16, "#ffd34d", "center");
    const ayuda = ["Z / ← flipper izq", "M / → flipper der", "↓ / Espacio émbolo", "(mantén y suelta)", "T tilt", "U silencio", "P pausa · ESC menú"];
    ayuda.forEach((s, i) => texto(ctx, s, 694, 74 + i * 26, 13, "#e8e4ff", "center"));
    texto(ctx, "Bumper 100 · Sling 10", 694, 290, 12, "#9de7ff", "center");
    texto(ctx, "Carril 25 · Rampa 50", 694, 310, 12, "#9de7ff", "center");
    texto(ctx, "ABC = x2 hasta perder", 694, 330, 12, "#9de7ff", "center");
    texto(ctx, "la bola", 694, 348, 12, "#9de7ff", "center");
    if (fase === "lanzamiento") texto(ctx, "CARGA", 694, 420, 14, "#ffd34d", "center");
    if (fase === "lanzamiento") {
      ctx.fillStyle = "#29405a";
      ctx.fillRect(624, 436, 140, 14);
      ctx.fillStyle = "#ffd34d";
      ctx.fillRect(624, 436, 140 * carga, 14);
    }
    if (ticksMensaje > 0) texto(ctx, mensaje, 400, 330, 18, "#ffe66d", "center");
    if (fase === "fin") {
      ctx.fillStyle = "rgba(0,0,0,0.6)";
      ctx.fillRect(0, 0, 800, 600);
      texto(ctx, "FIN DE LA PARTIDA", 400, 270, 34, "#ff6b6b", "center");
      texto(ctx, `Puntaje ${puntaje} · Enter o Reiniciar`, 400, 320, 18, "#ffffff", "center");
    }
    if (pausado && fase !== "fin") {
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.fillRect(0, 0, 800, 600);
      texto(ctx, "PAUSA", 400, 300, 40, "#ffffff", "center");
    }
  }

  nuevaPartida();

  const api = {
    estado: () => ({
      fase: pausado && fase !== "fin" ? "pausa" : fase,
      puntaje,
      bolas,
      multiplicador,
      carriles: carriles.slice(),
      tilt: tiltTicks > 0,
      bola: { x: bola.x, y: bola.y, vx: bola.vx, vy: bola.vy, r: P.R },
      flippers: { izq: flippers[0].ang, der: flippers[1].ang },
      carga,
      bumpers: BUMPERS.map((b) => ({ x: b.x, y: b.y, r: b.r })),
      tick,
    }),
    zonaLibre: () => ({ x: 382, y: 330 }),
    carrilesPos: () => CARRILES.map((x) => ({ x, y: P.CARRIL_Y })),
    drenajePos: () => ({ x: 382, y: 578 }),
    colocarBola: (x: number, y: number, vx: number, vy: number) => {
      if (fase === "fin") return;
      enReposo = false;
      cargando = false;
      carga = 0;
      contactoBumper.fill(false);
      bola = { x: finito(x, 382), y: finito(y, 330), vx: finito(vx), vy: finito(vy) };
      limitarVel();
      if (fase !== "tilt") fase = "jugando";
    },
  };

  return {
    id: "pinball",
    tick: tickJuego,
    dibujar,
    teclaAbajo,
    teclaArriba,
    soltarTodo: () => {
      entrada.limpiar();
      cargando = false;
    },
    puntero,
    setPausa: (p) => {
      pausado = p;
      entrada.limpiar();
      holdIzq = 0;
      holdDer = 0;
      if (cargando) {
        cargando = false;
        carga = 0;
      }
    },
    puedePausar: () => fase !== "fin",
    reiniciar: nuevaPartida,
    destruir: () => entrada.limpiar(),
    puntaje: () => puntaje,
    cursorOculto: () => false,
    api,
    ayuda:
      "<h2>Pinball Estelar</h2><p>Lanza la bola con el émbolo y mantenla en juego con los flippers.</p><ul><li>Flipper izquierdo: Z o ←. Flipper derecho: M o →.</li><li>Émbolo: mantén ↓ o Espacio y suelta; más carga, más fuerza.</li><li>Bumpers 100, slingshots 10, carril 25, rampa orbital 50. Encender A-B-C activa x2 hasta perder la bola.</li><li>T: tilt (2 s sin flippers ni puntos; como máximo cada 5 s).</li><li>3 bolas. U silencio, P pausa, ESC menú.</li></ul>",
  };
}
