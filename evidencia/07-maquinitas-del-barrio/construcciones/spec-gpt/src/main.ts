import './style.css';
import { Acro } from './acro';
import { Audio8 } from './audio';
import { Calle } from './calle';
import { Canicas } from './canicas';
import { carts, Input, mulberry32, randomSeed, seededValue, titles,
  type Button, type Cartucho, type Emit, type Modo, type Player } from './core';
import { palette, Pixel } from './pixel';
import { decode, encode, maxScore, type Session } from './reto';
import { Save } from './save';
import { boot, challengeScreen, modes, overlay, renderGame, resultScreen, selector,
  type Game, type Spark } from './scenes';

type Screen = 'arranque' | 'selector' | 'modo' | 'juego' | 'resultados' | 'reto';
type Selection = 0 | 1 | 2;
const required = <T extends HTMLElement>(selector: string) => {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Falta un elemento de la consola: ${selector}`);
  return element;
};
const test = <T extends HTMLElement = HTMLElement>(id: string) => required<T>(`[data-testid="${id}"]`);
const canvas = test<HTMLCanvasElement>('pantalla');
const context = canvas.getContext('2d', { alpha: false });
if (!context) throw new Error('La pantalla necesita un contexto 2D.');
const pixel = new Pixel(context);
const frame = test('marco-pantalla');
const crt = test('crt');
const crtOption = test<HTMLInputElement>('opt-crt');
const motionOption = test<HTMLInputElement>('opt-movimiento');
const panel = required('#panel-reto');
const codeField = test<HTMLInputElement>('reto-codigo');
const inputCode = test<HTMLInputElement>('input-codigo');
const copy = test<HTMLButtonElement>('btn-copiar-enlace');
const create = test<HTMLButtonElement>('btn-crear-reto');
const retoStatus = test('reto-estado');
const labelCode = required('#etiqueta-reto');
const labelResult = required('#resultado-reto');
const resultField = required<HTMLInputElement>('#codigo-resultado');
const copyFallback = required('#respaldo');
const linkField = required<HTMLInputElement>('#enlace-manual');
const announcement = test('anuncio');
const cartridge = required('#cartucho');
const storageWarning = test('aviso-almacenamiento');
const keyboardWarning = test('aviso-2j-teclado');
const soundButton = test('btn-sonido');
const coarse = matchMedia('(pointer: coarse)');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const query = new URLSearchParams(location.search);
const manual = query.get('manual') === '1';
const requestedSeed = seededValue(query.get('seed'));
const http = location.protocol === 'https:' || location.protocol === 'http:';
const save = new Save();
const audio = new Audio8(save.mute);
const input = new Input();
const keyboard = new Map<string, [Player, Button]>();
const pointers = new Map<number, [Player, Button, HTMLButtonElement]>();

let screen: Screen = 'arranque';
let selection: Selection = 0;
let modeSelection: Selection = 0;
let mode: Modo | null = null;
let keyboardSeen = false;
let game: Game | null = null;
let bootTicks = 0;
let insert = 0;
let ready = 0;
let paused = false;
let tick = 0;
let carry = 0;
let scale = 0;
let sparks: Spark[] = [];
let shake = 0;
let resultLines: string[] = [];
let challenge: Session | null = null;
let challengeNotice: Session['aviso'] = null;
let linkNotice = '';
let drag: number | null = null;
let bootTone = false;
let dirty = true;
let last = performance.now();

motionOption.checked = motion.matches;
const modeNames: readonly Modo[] = ['1J', '2J', 'RETO'];
const available = () => selection === 0 && coarse.matches && !keyboardSeen ?
  modeNames.filter(m => m !== '2J') : [...modeNames];
const cart = () => screen === 'arranque' || screen === 'selector' && !insert ? null : carts[selection];
const challengeVisible = () => screen === 'reto' || mode === 'RETO' && (screen === 'juego' || screen === 'resultados');
const message = () => {
  const notice = challenge?.aviso ?? challengeNotice;
  if (notice) return notice;
  if (challenge?.comparacion) {
    const verdict = { gane: 'GANASTE', perdi: 'PERDISTE', empate: 'EMPATE' }[challenge.comparacion];
    return `${verdict} · TÚ ${save.result(challenge.codigo)} · RIVAL ${challenge.puntajeRival}`;
  }
  return !http ? 'COMPARTE EL CODIGO' : '';
};
const emit: Emit = (effect, x, y) => {
  audio.effect(effect);
  if (x !== undefined && y !== undefined) sparks.push({ x, y, life: 16, effect });
  if ((effect === 'patada' || effect === 'dano') && !motionOption.checked) shake = 6;
};

function clearControls() {
  input.clear();
  keyboard.clear();
  for (const [, , button] of pointers.values()) button.classList.remove('pulsado');
  pointers.clear();
  drag = null;
}

function sync() {
  const selected = cart();
  cartridge.textContent = selected ? titles[selected] : 'SIN CARTUCHO';
  crt.hidden = !crtOption.checked;
  soundButton.setAttribute('aria-pressed', String(save.mute));
  soundButton.title = save.mute ? 'Activar sonido' : 'Silenciar sonido';
  storageWarning.hidden = save.kind !== 'memoria';
  keyboardWarning.hidden = screen !== 'modo' || available().includes('2J');
  panel.hidden = !challengeVisible() || screen === 'juego';
  create.hidden = screen !== 'reto';
  labelCode.hidden = !challenge;
  codeField.value = challenge?.codigo ?? '';
  copy.hidden = !challenge?.enlace;
  labelResult.hidden = !challenge?.codigoResultado;
  resultField.value = challenge?.codigoResultado ?? '';
  retoStatus.textContent = [message(), linkNotice].filter(Boolean).join(' · ');
  dirty = true;
}

function goMenu() {
  screen = 'selector';
  mode = null;
  insert = ready = 0;
  paused = false;
  game = null;
  challenge = null;
  challengeNotice = null;
  linkNotice = '';
  copyFallback.hidden = true;
  sparks = [];
  shake = 0;
  clearControls();
  audio.silence();
  announcement.textContent = '';
  sync();
}

function startGame() {
  if (!mode || mode === 'RETO' && !challenge) return;
  const seed = mode === 'RETO' && challenge ? challenge.semilla : requestedSeed ?? randomSeed();
  const rng = mulberry32(seed);
  const count = mode === '2J' ? 2 : 1;
  game = selection === 0 ? new Calle(count, rng, emit) :
    selection === 1 ? new Acro(count, rng, emit) : new Canicas(count, rng, emit);
  if (mode === 'RETO' && challenge) {
    Object.assign(challenge, {
      fase: 'jugando', tickReto: 0, puntaje: 0, oficial: save.begin(challenge.codigo), codigoResultado: null,
      comparacion: null, puntajeRival: null, aviso: http ? null : 'COMPARTE EL CODIGO'
    });
    linkNotice = '';
    copyFallback.hidden = true;
  }
  clearControls();
  ready = 84;
  paused = false;
  sparks = [];
  shake = 0;
  screen = 'juego';
  announcement.textContent = '';
  audio.reset();
  emit('preparados');
  sync();
}

function open(target: Cartucho, selectedMode: Modo = '1J') {
  const index = carts.indexOf(target);
  if (index < 0 || !modeNames.includes(selectedMode)) return;
  goMenu();
  selection = index as Selection;
  if (selectedMode === 'RETO') {
    mode = 'RETO';
    screen = 'reto';
    clearControls();
    sync();
  } else if (available().includes(selectedMode)) {
    mode = selectedMode;
    startGame();
  } else {
    screen = 'modo';
    modeSelection = 0;
    sync();
  }
}

function setChallenge(cartucho: Cartucho, semilla: number) {
  const codigo = encode(cartucho, semilla);
  selection = carts.indexOf(cartucho) as Selection;
  challenge = {
    codigo, enlace: http ? `${location.origin}${location.pathname}?reto=${codigo}` : null,
    cartucho, semilla, fase: 'listo', tickReto: 0, puntaje: 0, oficial: save.isFirstAttempt(codigo),
    codigoResultado: null, comparacion: null, puntajeRival: null, aviso: http ? null : 'COMPARTE EL CODIGO'
  };
  challengeNotice = null;
  linkNotice = '';
  copyFallback.hidden = true;
  screen = 'reto';
  mode = 'RETO';
  game = null;
  insert = ready = 0;
  paused = false;
  announcement.textContent = '';
  clearControls();
  sync();
}

function createChallenge(cartucho: Cartucho) {
  if (carts.includes(cartucho)) setChallenge(cartucho, randomSeed());
}
function loadChallenge(text: string) {
  const loaded = decode(text);
  if (!loaded) {
    if (challenge) {
      challenge.aviso = 'CODIGO INVALIDO';
      challenge.comparacion = challenge.puntajeRival = null;
    } else challengeNotice = 'CODIGO INVALIDO';
    sync();
    return;
  }
  if (loaded.score === null || !challenge) setChallenge(loaded.cart, loaded.seed);
  if (loaded.score !== null && challenge) {
    challenge.comparacion = challenge.puntajeRival = null;
    const mine = save.result(challenge.codigo);
    if (challenge.codigo !== loaded.code) challenge.aviso = 'ESE RESULTADO ES DE OTRO RETO';
    else if (mine === undefined) challenge.aviso = 'JUEGA EL RETO PRIMERO';
    else {
      challenge.aviso = null;
      challenge.comparacion = mine === loaded.score ? 'empate' : mine > loaded.score ? 'gane' : 'perdi';
      challenge.puntajeRival = loaded.score;
    }
  }
  sync();
}
const challengeAPI = {
  estado: () => challenge ? { ...challenge } : {
    codigo: '', enlace: null, cartucho: carts[selection], semilla: 0, fase: 'listo' as const, tickReto: 0,
    puntaje: 0, oficial: true, codigoResultado: null, comparacion: null, puntajeRival: null,
    aviso: challengeNotice ?? (http ? null : 'COMPARTE EL CODIGO' as const)
  },
  crear: createChallenge,
  cargar: loadChallenge,
  jugar: () => { if (challenge && (screen === 'reto' || screen === 'resultados')) startGame(); }
};

function finish() {
  if (!game) return;
  const [p1, p2] = game.scores;
  const record = save.best(game.id, Math.max(p1, p2));
  resultLines = [`J1: ${p1} PUNTOS`];
  if (game.count === 2) {
    resultLines.push(`J2: ${p2} PUNTOS`, p1 === p2 ? 'EMPATE' : p1 > p2 ? 'GANA J1' : 'GANA J2');
  }
  resultLines.push(`RECORD: ${save.records[game.id]}`);
  if (record) resultLines.push('NUEVO RECORD');
  if (mode === 'RETO' && challenge) {
    const points = Math.min(maxScore, p1);
    if (challenge.oficial) challenge.oficial = save.register(challenge.codigo, points);
    if (!challenge.oficial) resultLines.push('PRACTICA');
    challenge.puntaje = points;
    challenge.codigoResultado = encode(game.id, challenge.semilla, points);
    challenge.fase = 'resultado';
  }
  screen = 'resultados';
  paused = false;
  ready = 0;
  clearControls();
  announcement.textContent = resultLines.join(' · ');
  emit('fin');
  sync();
}

function changePause(on: boolean) {
  if (screen !== 'juego' || paused === on) return;
  paused = on;
  clearControls();
  if (on) {
    if (game?.id === 'canicazo') game.cancelCharge();
    audio.silence();
  }
  dirty = true;
}

function step() {
  tick++;
  dirty = true;
  const pressed = (b: Button) => input.press(0, b) || input.press(1, b);
  const any = (['arriba', 'abajo', 'izquierda', 'derecha', 'A', 'B', 'START'] as const).some(pressed);
  if (screen === 'arranque') {
    if (++bootTicks >= 90 || any) {
      screen = 'selector';
      sync();
    }
  } else if (insert) {
    if (pressed('B')) goMenu();
    else if (!--insert) {
      screen = 'modo';
      sync();
    }
  } else if (screen === 'selector') {
    const move = Number(pressed('derecha')) - Number(pressed('izquierda'));
    if (move) {
      selection = ((selection + move + 3) % 3) as Selection;
      emit('menu');
    }
    if (pressed('A')) {
      modeSelection = 0;
      insert = 30;
      emit('insertar');
      sync();
    }
  } else if (screen === 'modo') {
    if (pressed('B')) goMenu();
    else {
      const move = Number(pressed('abajo')) - Number(pressed('arriba'));
      if (move) {
        do { modeSelection = ((modeSelection + move + 3) % 3) as Selection; }
        while (!available().includes(modeNames[modeSelection]));
        emit('menu');
      }
      if (pressed('A') && available().includes(modeNames[modeSelection])) {
        mode = modeNames[modeSelection];
        if (mode === 'RETO') { screen = 'reto'; sync(); }
        else startGame();
      }
    }
  } else if (screen === 'reto') {
    if (pressed('B')) goMenu();
    else if (pressed('A')) challengeAPI.jugar();
  } else if (screen === 'resultados') {
    if (pressed('B')) goMenu();
    else if (pressed('A')) startGame();
  } else if (game) {
    if (pressed('START')) changePause(!paused);
    else if (!paused) {
      if (ready) ready--;
      else {
        const isChallenge = mode === 'RETO' && challenge;
        if (!game.done) {
          if (isChallenge) isChallenge.tickReto++;
          if (shake) shake--;
          sparks = sparks.filter(s => --s.life > 0);
          game.step(input);
          if (isChallenge) isChallenge.puntaje = game.scores[0];
        }
        if (game.done || isChallenge && isChallenge.tickReto === 3600) finish();
        else audio.music(game.id);
      }
    }
  }
  input.next();
}

function draw() {
  if (!dirty) return;
  dirty = false;
  canvas.setAttribute('aria-label', `Pantalla de la consola: ${screen}`);
  if (screen === 'arranque') boot(pixel, bootTicks);
  else if (insert || screen === 'modo') modes(pixel, selection, modeSelection, available(), insert);
  else if (screen === 'selector') selector(pixel, selection);
  else if (screen === 'reto') challengeScreen(pixel, challenge?.codigo ?? '', carts[selection],
    challenge?.oficial === false, challenge?.aviso ?? challengeNotice ?? (http ? '' : 'COMPARTE EL CODIGO'));
  else if (screen === 'resultados') resultScreen(pixel, carts[selection], resultLines, challenge?.codigoResultado);
  else if (game) {
    renderGame(pixel, game, sparks, shake && !motionOption.checked ? (shake % 2 ? 2 : -2) : 0);
    if (mode === 'RETO' && challenge) {
      pixel.box(133, 228, 54, 11, 0);
      pixel.text(`${Math.ceil((3600 - challenge.tickReto) / 60)} S`, 160, 231, 7, 1, 'center');
    }
    if (paused) overlay(pixel, 'PAUSA', 'START PARA CONTINUAR');
    else if (ready) overlay(pixel, 'PREPARADOS', titles[game.id]);
  }
}

function advance(ms: number) {
  if (!Number.isFinite(ms) || ms < 0) return;
  carry += ms * 60 / 1000;
  const whole = Math.floor(carry + 1e-9);
  carry = Math.max(0, carry - whole);
  for (let i = 0; i < whole; i++) step();
  draw();
}
function measure() {
  const k = Math.max(1, Math.floor(Math.min(frame.clientWidth / 320, frame.clientHeight / 240)));
  if (scale !== k) {
    scale = k;
    frame.style.setProperty('--screen-w', `${320 * k}px`);
    frame.style.setProperty('--screen-h', `${240 * k}px`);
  }
}

function unlock() {
  if (audio.muted) return;
  const booting = screen === 'arranque' && !bootTone;
  if (booting) bootTone = true;
  audio.unlock(booting ? () => audio.effect('encendido') : undefined);
}
function toggleSound() {
  save.sound();
  audio.muted = save.mute;
  if (save.mute) audio.silence();
  else unlock();
  if (screen === 'arranque') screen = 'selector';
  sync();
}

const keys1: Readonly<Record<string, Button>> = {
  w: 'arriba', a: 'izquierda', s: 'abajo', d: 'derecha', f: 'A', g: 'B'
};
const arrows: Readonly<Record<string, Button>> = {
  arrowup: 'arriba', arrowleft: 'izquierda', arrowdown: 'abajo', arrowright: 'derecha'
};
window.addEventListener('keydown', event => {
  if (!keyboardSeen) { keyboardSeen = true; sync(); }
  const key = event.key.toLowerCase();
  if (key === 'escape') { event.preventDefault(); goMenu(); return; }
  const target = event.target;
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || event.ctrlKey || event.metaKey || event.altKey) return;
  if (!event.repeat && key === 'm') { event.preventDefault(); toggleSound(); return; }
  if (target instanceof HTMLButtonElement && screen !== 'juego' && (key === 'enter' || key === ' ')) return;
  const double = mode === '2J';
  const button = keys1[key] ?? arrows[key] ?? (key === 'enter' ? 'START' :
    key === 'k' && double || key === 'z' && !double ? 'A' : key === 'l' && double || key === 'x' && !double ? 'B' : null);
  if (!button) return;
  event.preventDefault();
  if (event.repeat) return;
  unlock();
  const n: Player = double && (arrows[key] || key === 'k' || key === 'l') ? 1 : 0;
  keyboard.set(key, [n, button]);
  input.set(n, button, true, `k:${key}`);
});
window.addEventListener('keyup', event => {
  const key = event.key.toLowerCase();
  const mapped = keyboard.get(key);
  if (mapped) {
    input.set(...mapped, false, `k:${key}`);
    keyboard.delete(key);
  }
});
function focusLost() {
  clearControls();
  changePause(true);
}
window.addEventListener('blur', focusLost);
document.addEventListener('visibilitychange', () => {
  last = performance.now();
  if (document.hidden) focusLost();
});

function touchPlayer(): Player {
  return screen === 'juego' && game && game.id !== 'callebravo' ? game.active : 0;
}
const controls = [
  ['arriba', 'arriba'], ['abajo', 'abajo'], ['izquierda', 'izquierda'], ['derecha', 'derecha'],
  ['a', 'A'], ['b', 'B'], ['start', 'START']
] as const;
for (const [name, action] of controls) {
  const button = test<HTMLButtonElement>(`btn-${name}`);
  button.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    unlock();
    const n = touchPlayer();
    if (e.isTrusted) button.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, [n, action, button]);
    button.classList.add('pulsado');
    input.set(n, action, true, `p:${e.pointerId}`);
  });
  const up = (e: PointerEvent) => {
    const p = pointers.get(e.pointerId);
    if (p) {
      input.set(p[0], p[1], false, `p:${e.pointerId}`);
      pointers.delete(e.pointerId);
      button.classList.toggle('pulsado', [...pointers.values()].some(([, , b]) => b === button));
    }
  };
  button.addEventListener('pointerup', up);
  button.addEventListener('pointercancel', up);
  button.addEventListener('lostpointercapture', up);
  button.addEventListener('click', e => {
    unlock();
    if (e.detail) return;
    const n = touchPlayer();
    input.set(n, action, true, `click:${name}`);
    input.set(n, action, false, `click:${name}`);
  });
}
function moveDrag(e: PointerEvent) {
  if (drag === e.pointerId) {
    const rect = canvas.getBoundingClientRect();
    input.setPointer((e.clientX - rect.left) * 320 / rect.width);
  }
}
canvas.addEventListener('pointerdown', e => {
  if (game?.id !== 'acropop' || screen !== 'juego' || paused || drag !== null) return;
  unlock();
  if (e.isTrusted) canvas.setPointerCapture(e.pointerId);
  drag = e.pointerId;
  moveDrag(e);
});
canvas.addEventListener('pointermove', moveDrag);
const endDrag = (e: PointerEvent) => {
  if (drag === e.pointerId) { drag = null; input.setPointer(null); }
};
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('lostpointercapture', endDrag);

soundButton.addEventListener('click', toggleSound);
test('btn-menu').addEventListener('click', () => { unlock(); goMenu(); });
crtOption.addEventListener('change', sync);
motionOption.addEventListener('change', () => { shake = 0; sync(); });
motion.addEventListener('change', e => { motionOption.checked = e.matches; shake = 0; sync(); });
coarse.addEventListener('change', () => { if (!available().includes(modeNames[modeSelection])) modeSelection = 0; sync(); });
const help = test('ayuda');
test('btn-ayuda').addEventListener('click', e => {
  unlock();
  if (screen === 'arranque') { screen = 'selector'; sync(); }
  help.hidden = !help.hidden;
  if (e.currentTarget instanceof HTMLElement) e.currentTarget.setAttribute('aria-expanded', String(!help.hidden));
});
create.addEventListener('click', () => { unlock(); createChallenge(carts[selection]); });
required('#formulario-reto').addEventListener('submit', e => { e.preventDefault(); unlock(); loadChallenge(inputCode.value); });
copy.addEventListener('click', async () => {
  const enlace = challenge?.enlace;
  if (!enlace) return;
  let copied = false;
  try {
    if (navigator.clipboard) { await navigator.clipboard.writeText(enlace); copied = true; }
  } catch { /* Se ofrece el campo seleccionable si se deniega el portapapeles. */ }
  if (challenge?.enlace !== enlace) return;
  copyFallback.hidden = copied;
  if (!copied) {
    linkField.value = enlace;
    linkField.focus();
    linkField.select();
  }
  linkNotice = copied ? 'ENLACE COPIADO' : 'COPIA EL ENLACE DEL CAMPO';
  sync();
});

interface Maquinitas {
  estado(): {
    pantalla: Screen; cartucho: Cartucho | null; seleccion: Selection; modo: Modo | null; modosDisponibles: Modo[];
    records: Save['records']; almacenamiento: Save['kind']; mute: boolean; reducirMovimiento: boolean; crt: boolean;
    simulaciones: number; voces: number; tick: number;
  };
  paso(ms: number): void;
  abrir: typeof open;
  menu: typeof goMenu;
  paleta(): string[];
  entrada(jugador: 1 | 2, boton: Button, presionado: boolean): void;
  juego(): {
    estado(): ReturnType<Game['estado']> & { fase: Game['phase'] | 'pausa' | 'preparados' | 'fin' };
    fixture(nombre: string, ...args: unknown[]): void;
  } | null;
  reto(): typeof challengeAPI | null;
}
declare global { interface Window { __maquinitas: Maquinitas; } }
window.__maquinitas = {
  estado: () => ({
    pantalla: screen, cartucho: cart(), seleccion: selection, modo: mode, modosDisponibles: available(),
    records: { ...save.records }, almacenamiento: save.kind, mute: save.mute,
    reducirMovimiento: motionOption.checked, crt: crtOption.checked,
    simulaciones: screen === 'juego' ? 1 : 0, voces: audio.voices, tick
  }),
  paso: advance, abrir: open, menu: goMenu, paleta: () => [...palette],
  entrada: (n, b, on) => { input.set(n === 2 ? 1 : 0, b, on, 'api'); },
  juego: () => {
    if (!game) return null;
    const current = game;
    return {
      estado: () => ({
        ...current.estado(), fase: screen === 'resultados' || current.done ? 'fin' :
          paused ? 'pausa' : ready ? 'preparados' : current.phase
      }),
      fixture: (name, ...args) => {
        if (current !== game || screen !== 'juego') return;
        current.fixture(name, ...args);
        dirty = true;
      }
    };
  },
  reto: () => challengeVisible() ? challengeAPI : null
};

const incoming = query.get('reto');
if (incoming !== null) {
  open(carts[0], 'RETO');
  if (decode(incoming)?.score === null) loadChallenge(incoming);
  else challengeNotice = 'CODIGO INVALIDO';
}
sync();
measure();
new ResizeObserver(measure).observe(frame);
draw();
function animate(now: number) {
  if (manual || document.hidden) draw();
  else advance(Math.max(0, now - last));
  last = now;
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
