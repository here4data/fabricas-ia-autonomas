import "./estilos.css";
import { Almacen } from "./almacen";
import { crearRng } from "./rng";
import { Sonido } from "./sonido";
import { texto } from "./sprites";
import { ALTO, ANCHO, type Contexto, type IdJuego, type Juego } from "./tipos";
import { crearCirco } from "./juegos/circo";
import { crearPinball } from "./juegos/pinball";
import { crearTiro } from "./juegos/tiro";

// ---------------- parámetros ----------------
const params = new URLSearchParams(window.location.search);
const semillaRaw = params.get("seed");
const semilla = semillaRaw !== null && /^-?\d+$/.test(semillaRaw.trim()) ? Number(semillaRaw.trim()) | 0 : null;
const MANUAL = params.get("manual") === "1";
const PASO_MS = 1000 / 60;

const JUEGOS: IdJuego[] = ["circo", "pinball", "tiro"];
const NOMBRES: Record<IdJuego, string> = { circo: "CIRCO BALANCÍN", pinball: "PINBALL ESTELAR", tiro: "GALERÍA ALADA" };
const SUBTITULOS: Record<IdJuego, string> = {
  circo: "acróbatas, balancín y globos",
  pinball: "flippers, bumpers y carriles ABC",
  tiro: "patos de feria y el búho Bruma",
};
const ITEMS = JUEGOS.map((juego, i) => ({ juego, x: 170, y: 190 + i * 112, w: 460, h: 92 }));

// ---------------- estado del Hub ----------------
const rng = crearRng(semilla);
const almacen = new Almacen();
const sonido = new Sonido();
const prefiereMenosMov = (() => {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
})();
const hub = {
  pantalla: "menu" as "menu" | IdJuego,
  seleccion: 0,
  reducirDestellos: prefiereMenosMov,
  reducirMovimiento: prefiereMenosMov,
  tick: 0,
  pausado: false,
  ayuda: false,
  tactil: false,
};
let juego: Juego | null = null;
const simulaciones = new Set<Juego>();
let restoManual = 0; // resto de ms·60 (en milésimas) entre llamadas a paso()

const contexto: Contexto = {
  rng,
  sonido,
  opciones: () => ({ reducirDestellos: hub.reducirDestellos, reducirMovimiento: hub.reducirMovimiento }),
};

// ---------------- DOM ----------------
function el<T extends HTMLElement>(id: string): T {
  const e = document.getElementById(id);
  if (!e) throw new Error(`falta #${id}`);
  return e as T;
}
const canvas = el<HTMLCanvasElement>("pantalla");
const ctx = canvas.getContext("2d")!;
const escenario = el<HTMLElement>("escenario");
const btnMenu = el<HTMLButtonElement>("btn-menu");
const btnMute = el<HTMLButtonElement>("btn-mute");
const btnPausa = el<HTMLButtonElement>("btn-pausa");
const btnReiniciar = el<HTMLButtonElement>("btn-reiniciar");
const btnAyuda = el<HTMLButtonElement>("btn-ayuda");
const optDestellos = el<HTMLInputElement>("opt-destellos");
const optMovimiento = el<HTMLInputElement>("opt-movimiento");
const aviso = el<HTMLElement>("aviso-almacenamiento");
const panelAyuda = el<HTMLElement>("ayuda");
const ayudaTexto = el<HTMLElement>("ayuda-texto");
const ayudaCerrar = el<HTMLButtonElement>("ayuda-cerrar");
const tactilCirco = el<HTMLElement>("tactil-circo");
const tactilPinball = el<HTMLElement>("tactil-pinball");

const AYUDA_MENU =
  "<h2>Retro Arcade</h2><p>Elige un juego con ↑ ↓ y Enter, o con clic/toque sobre su recuadro.</p><ul><li>ESC o «Menú» vuelve aquí desde cualquier estado.</li><li>U o «Sonido» silencia todo. P o «Pausa» congela el juego; «Reiniciar» empieza de nuevo.</li><li>«Reducir destellos» y «Reducir movimiento» suavizan efectos visuales.</li><li>Los récords se guardan por juego si el navegador lo permite.</li></ul><p>Inspired by classic arcade mechanics. Arte y sonido originales.</p>";

function detectarTactil(): boolean {
  try {
    return window.matchMedia("(pointer: coarse)").matches || (navigator.maxTouchPoints ?? 0) > 0 || "ontouchstart" in window;
  } catch {
    return false;
  }
}
hub.tactil = detectarTactil();

function actualizarDOM(): void {
  aviso.hidden = almacen.modo !== "memoria";
  btnMute.textContent = sonido.mute ? "Sonido: no" : "Sonido: sí";
  btnMute.setAttribute("aria-pressed", String(sonido.mute));
  btnPausa.textContent = hub.pausado ? "Seguir" : "Pausa";
  btnPausa.setAttribute("aria-pressed", String(hub.pausado));
  btnAyuda.setAttribute("aria-expanded", String(hub.ayuda));
  panelAyuda.hidden = !hub.ayuda;
  ayudaTexto.innerHTML = juego ? juego.ayuda : AYUDA_MENU;
  optDestellos.checked = hub.reducirDestellos;
  optMovimiento.checked = hub.reducirMovimiento;
  tactilCirco.hidden = !(hub.tactil && hub.pantalla === "circo");
  tactilPinball.hidden = !(hub.tactil && hub.pantalla === "pinball");
  ajustarCanvas();
}

let ultimoTam = "";
function ajustarCanvas(): void {
  const w = escenario.clientWidth;
  const h = escenario.clientHeight;
  if (w <= 0 || h <= 0) return;
  const s = Math.min(w / ANCHO, h / ALTO);
  const cw = Math.max(4, Math.floor((ANCHO * s) / 4) * 4);
  const ch = (cw * 3) / 4;
  const tam = `${cw}x${ch}`;
  if (tam === ultimoTam) return;
  ultimoTam = tam;
  canvas.style.width = `${cw}px`;
  canvas.style.height = `${ch}px`;
}

/** Remapeo exacto puntero → coordenadas lógicas 800×600. */
function aLogico(clientX: number, clientY: number): { x: number; y: number } {
  const r = canvas.getBoundingClientRect();
  return {
    x: ((clientX - r.left) / (r.width || 1)) * ANCHO,
    y: ((clientY - r.top) / (r.height || 1)) * ALTO,
  };
}

// ---------------- récords ----------------
function registrarRecord(): void {
  if (!juego) return;
  if (almacen.registrar(juego.id, juego.puntaje())) actualizarDOM();
  else if (aviso.hidden !== (almacen.modo !== "memoria")) actualizarDOM();
}

// ---------------- ciclo de vida ----------------
function crearJuego(id: IdJuego): Juego {
  if (id === "circo") return crearCirco(contexto);
  if (id === "pinball") return crearPinball(contexto);
  return crearTiro(contexto);
}

function cerrarJuego(): void {
  if (!juego) return;
  registrarRecord();
  juego.soltarTodo();
  juego.destruir();
  simulaciones.delete(juego);
  juego = null;
}

function abrir(id: IdJuego): void {
  if (!JUEGOS.includes(id)) return;
  cerrarJuego();
  hub.seleccion = JUEGOS.indexOf(id);
  hub.pantalla = id;
  hub.pausado = false;
  juego = crearJuego(id);
  simulaciones.add(juego);
  sonido.efecto("entrar");
  actualizarDOM();
}

function menu(): void {
  cerrarJuego();
  hub.pantalla = "menu";
  hub.pausado = false;
  canvas.style.cursor = "default";
  actualizarDOM();
}

function setPausa(p: boolean): void {
  if (!juego) return;
  if (p && !juego.puedePausar()) return;
  hub.pausado = p;
  juego.setPausa(p);
  actualizarDOM();
}

function reiniciar(): void {
  if (!juego) return;
  registrarRecord();
  juego.reiniciar();
  hub.pausado = false;
  juego.setPausa(false);
  actualizarDOM();
}

function alternarMute(): void {
  sonido.setMute(!sonido.mute);
  actualizarDOM();
}

function alternarAyuda(v?: boolean): void {
  hub.ayuda = v ?? !hub.ayuda;
  actualizarDOM();
}

// ---------------- simulación ----------------
function pasoFijo(): void {
  hub.tick += 1;
  if (juego && !hub.pausado) {
    juego.tick();
    registrarRecord();
  }
}

function paso(ms: number): void {
  const v = typeof ms === "number" && Number.isFinite(ms) && ms > 0 ? ms : 0;
  const total = restoManual + v * 60;
  const n = Math.floor(total / 1000 + 1e-9);
  restoManual = Math.max(0, total - n * 1000);
  for (let i = 0; i < n; i++) pasoFijo();
}

// ---------------- dibujo ----------------
function dibujarMenu(ms: number): void {
  const mov = !hub.reducirMovimiento;
  const g = ctx.createRadialGradient(400, 300, 50, 400, 300, 520);
  g.addColorStop(0, "#1b1440");
  g.addColorStop(1, "#04030a");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, ANCHO, ALTO);
  // Rejilla de horizonte (attract mode procedural, sin azar)
  ctx.strokeStyle = "rgba(255,95,210,0.25)";
  const off = mov ? (ms / 40) % 40 : 0;
  for (let y = 470 + off; y < 600; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(800, y);
    ctx.stroke();
  }
  for (let x = -400; x <= 1200; x += 80) {
    ctx.beginPath();
    ctx.moveTo(400, 460);
    ctx.lineTo(x, 600);
    ctx.stroke();
  }
  const pulso = mov ? Math.sin(ms / 400) * 4 : 0;
  texto(ctx, "RETRO ARCADE", 400, 86 + pulso, 54, "#ffd34d", "center");
  texto(ctx, "elige un juego · ↑ ↓ Enter · clic o toque", 400, 140, 16, "#9de7ff", "center");
  const recs = almacen.records;
  ITEMS.forEach((it, i) => {
    const sel = hub.seleccion === i;
    ctx.fillStyle = sel ? "rgba(255,211,77,0.18)" : "rgba(40,30,80,0.7)";
    ctx.fillRect(it.x, it.y, it.w, it.h);
    ctx.strokeStyle = sel ? "#ffd34d" : "#5a4ca8";
    ctx.lineWidth = sel ? 4 : 2;
    ctx.strokeRect(it.x, it.y, it.w, it.h);
    ctx.lineWidth = 1;
    // icono attract
    const ix = it.x + 50;
    const iy = it.y + it.h / 2;
    const t = mov ? ms / 1000 : 0;
    if (it.juego === "circo") {
      for (let k = 0; k < 3; k++) {
        ctx.fillStyle = ["#ff3b4f", "#3d7bff", "#ffe97a"][k];
        ctx.fillRect(ix - 24 + k * 16 + Math.sin(t * 2 + k) * 3, iy - 22 + k * 14, 12, 14);
      }
    } else if (it.juego === "pinball") {
      ctx.fillStyle = "#8f6bff";
      ctx.beginPath();
      ctx.arc(ix, iy, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(ix + Math.cos(t * 3) * 26, iy + Math.sin(t * 3) * 26, 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = "#c8463c";
      const dx = Math.sin(t * 1.5) * 16;
      ctx.fillRect(ix - 14 + dx, iy - 6, 28, 14);
      ctx.fillStyle = "#2fa39a";
      ctx.fillRect(ix + 8 + dx, iy - 14, 10, 10);
      ctx.strokeStyle = "#fff6c8";
      ctx.beginPath();
      ctx.arc(ix - dx, iy, 10, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (sel) texto(ctx, "▶", it.x - 26 + (mov ? Math.sin(ms / 200) * 4 : 0), iy, 26, "#ffd34d", "center");
    texto(ctx, NOMBRES[it.juego], it.x + 100, iy - 16, 24, sel ? "#ffffff" : "#d8d0ff");
    texto(ctx, SUBTITULOS[it.juego], it.x + 100, iy + 10, 13, "#9de7ff");
    texto(ctx, `RÉCORD ${recs[it.juego]}`, it.x + 100, iy + 30, 13, "#ffd34d");
  });
  if (almacen.modo === "memoria") texto(ctx, "récord temporal (sin almacenamiento)", 400, 545, 13, "#ffcf7a", "center");
  texto(ctx, "Inspired by classic arcade mechanics · arte y sonido originales", 400, 575, 12, "#a89bc9", "center");
}

function efectoCRT(): void {
  ctx.fillStyle = "rgba(0,0,0,0.16)";
  for (let y = 0; y < ALTO; y += 3) ctx.fillRect(0, y, ANCHO, 1);
  const v = ctx.createRadialGradient(400, 300, 260, 400, 300, 560);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, "rgba(0,0,0,0.45)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, ANCHO, ALTO);
}

function dibujar(ms: number): void {
  ctx.setTransform(canvas.width / ANCHO, 0, 0, canvas.height / ALTO, 0, 0);
  ctx.save();
  try {
    if (juego) {
      juego.dibujar(ctx, ms);
      canvas.style.cursor = juego.cursorOculto() ? "none" : "default";
    } else dibujarMenu(ms);
  } finally {
    ctx.restore();
  }
  efectoCRT();
}

// ---------------- scheduler único ----------------
let ultimo = -1;
let acumulado = 0;
function cuadro(ahora: number): void {
  if (ultimo < 0) ultimo = ahora;
  let dt = ahora - ultimo;
  ultimo = ahora;
  if (!(dt >= 0)) dt = 0;
  if (dt > 250) dt = 250; // timestep acotado: sin saltos tras volver de segundo plano
  if (!MANUAL && !document.hidden) {
    acumulado += dt;
    while (acumulado >= PASO_MS) {
      acumulado -= PASO_MS;
      pasoFijo();
    }
  }
  dibujar(ahora);
  requestAnimationFrame(cuadro);
}

// ---------------- entrada global (registrada una sola vez) ----------------
function normalizar(e: KeyboardEvent): string {
  if (e.key === " " || e.key === "Spacebar" || e.code === "Space") return "espacio";
  return e.key.toLowerCase();
}

function esControlDeFormulario(t: EventTarget | null): boolean {
  return t instanceof HTMLButtonElement || t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement;
}

const NAVEGACION = new Set(["arrowup", "arrowdown", "arrowleft", "arrowright", "espacio", "pageup", "pagedown", "home", "end"]);

function gesto(e: Event): void {
  if (e.isTrusted) sonido.desbloquear();
}

window.addEventListener("keydown", (e) => {
  const k = normalizar(e);
  gesto(e);
  const enControl = esControlDeFormulario(e.target);
  if (k === "escape") {
    e.preventDefault();
    hub.ayuda = false;
    menu();
    return;
  }
  if (enControl && (k === "enter" || k === "espacio")) return; // activación nativa del control
  if (NAVEGACION.has(k)) e.preventDefault();
  if (k === "u") {
    if (!e.repeat) alternarMute();
    return;
  }
  if (!juego) {
    if (e.repeat && k === "enter") return;
    if (k === "arrowup" || k === "w") {
      hub.seleccion = (hub.seleccion + 2) % 3;
      sonido.efecto("blip");
    } else if (k === "arrowdown" || k === "s") {
      hub.seleccion = (hub.seleccion + 1) % 3;
      sonido.efecto("blip");
    } else if (k === "enter" || k === "espacio") {
      abrir(JUEGOS[hub.seleccion]);
    } else if (k === "h" && !e.repeat) alternarAyuda();
    return;
  }
  if (k === "p" && !e.repeat) {
    setPausa(!hub.pausado);
    return;
  }
  if (k === "r" && !e.repeat) {
    reiniciar();
    return;
  }
  if (k === "h" && !e.repeat) {
    alternarAyuda();
    return;
  }
  juego.teclaAbajo(k, e.repeat);
  registrarRecord();
});

window.addEventListener("keyup", (e) => {
  const k = normalizar(e);
  if (NAVEGACION.has(k) && !esControlDeFormulario(e.target)) e.preventDefault();
  if (juego) juego.teclaArriba(k);
});

let menuPulsado = -1;
function itemEn(x: number, y: number): number {
  return ITEMS.findIndex((it) => x >= it.x && x <= it.x + it.w && y >= it.y && y <= it.y + it.h);
}

canvas.addEventListener("pointerdown", (e) => {
  gesto(e);
  if (e.pointerType === "touch" && !hub.tactil) {
    hub.tactil = true;
    actualizarDOM();
  }
  const p = aLogico(e.clientX, e.clientY);
  if (!juego) {
    menuPulsado = itemEn(p.x, p.y);
    if (menuPulsado >= 0) hub.seleccion = menuPulsado;
    return;
  }
  e.preventDefault();
  juego.puntero("down", p.x, p.y, e.pointerType, e.button);
  registrarRecord();
});
canvas.addEventListener("pointermove", (e) => {
  const p = aLogico(e.clientX, e.clientY);
  if (!juego) {
    const i = itemEn(p.x, p.y);
    if (i >= 0 && i !== hub.seleccion && e.pointerType === "mouse") hub.seleccion = i;
    return;
  }
  juego.puntero("move", p.x, p.y, e.pointerType, e.button);
});
canvas.addEventListener("pointerup", (e) => {
  const p = aLogico(e.clientX, e.clientY);
  if (!juego) {
    const i = itemEn(p.x, p.y);
    if (i >= 0 && i === menuPulsado) abrir(JUEGOS[i]);
    menuPulsado = -1;
    return;
  }
  juego.puntero("up", p.x, p.y, e.pointerType, e.button);
});
canvas.addEventListener("pointerleave", () => {
  menuPulsado = -1;
});
canvas.addEventListener("contextmenu", (e) => e.preventDefault());

// Botones: tras un clic de ratón se quita el foco para que Espacio/Enter vayan al juego.
function boton(b: HTMLButtonElement, f: () => void): void {
  b.addEventListener("click", (e) => {
    gesto(e);
    f();
    if (e.detail > 0) b.blur();
  });
}
boton(btnMenu, () => {
  hub.ayuda = false;
  menu();
});
boton(btnMute, alternarMute);
boton(btnPausa, () => setPausa(!hub.pausado));
boton(btnReiniciar, reiniciar);
boton(btnAyuda, () => alternarAyuda());
boton(ayudaCerrar, () => alternarAyuda(false));
optDestellos.addEventListener("change", () => {
  hub.reducirDestellos = optDestellos.checked;
  actualizarDOM();
});
optMovimiento.addEventListener("change", () => {
  hub.reducirMovimiento = optMovimiento.checked;
  actualizarDOM();
});

// Panel táctil: mantener presionado = tecla mantenida.
for (const b of Array.from(document.querySelectorAll<HTMLButtonElement>(".tactil button"))) {
  const accion = b.dataset.accion ?? "";
  const activos = new Set<number>();
  const soltar = (e: PointerEvent) => {
    if (!activos.has(e.pointerId)) return;
    activos.delete(e.pointerId);
    if (activos.size === 0 && juego) juego.teclaArriba(accion);
  };
  b.addEventListener("pointerdown", (e) => {
    gesto(e);
    e.preventDefault();
    try {
      b.setPointerCapture(e.pointerId);
    } catch {
      /* captura opcional */
    }
    const primero = activos.size === 0;
    activos.add(e.pointerId);
    if (primero && juego && !hub.pausado) juego.teclaAbajo(accion, false);
  });
  b.addEventListener("pointerup", soltar);
  b.addEventListener("pointercancel", soltar);
  b.addEventListener("lostpointercapture", soltar);
  b.addEventListener("contextmenu", (e) => e.preventDefault());
}

// Pausa al perder foco o visibilidad; se liberan entradas sostenidas.
function perderFoco(): void {
  if (juego) {
    juego.soltarTodo();
    if (!hub.pausado) setPausa(true);
  }
}
window.addEventListener("blur", perderFoco);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) perderFoco();
  ultimo = -1;
});

window.addEventListener("resize", ajustarCanvas);
if (typeof ResizeObserver !== "undefined") new ResizeObserver(() => ajustarCanvas()).observe(escenario);

// ---------------- contrato observable ----------------
const arcade = {
  estado: () => ({
    pantalla: hub.pantalla,
    seleccion: hub.seleccion,
    records: { circo: almacen.records.circo, pinball: almacen.records.pinball, tiro: almacen.records.tiro },
    almacenamiento: almacen.modo,
    mute: sonido.mute,
    reducirDestellos: hub.reducirDestellos,
    reducirMovimiento: hub.reducirMovimiento,
    simulaciones: simulaciones.size,
    tick: hub.tick,
  }),
  paso,
  abrir: (j: IdJuego) => abrir(j),
  menu: () => menu(),
  menuItems: () => ITEMS.map((it) => ({ ...it })),
  juego: () => (juego ? juego.api : null),
};

declare global {
  interface Window {
    __arcade: typeof arcade;
  }
}
window.__arcade = arcade;

actualizarDOM();
requestAnimationFrame(cuadro);
