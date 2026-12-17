import './style.css';
import { ArcadeAudio } from './audio.ts';
import { Circus } from './circus.ts';
import { FixedClock, H, Input, W, randomFrom, type Action, type GameId, type Point } from './core.ts';
import { Gallery } from './gallery.ts';
import { drawMenu, games, itemAt, menuItems } from './menu.ts';
import { Pinball } from './pinball.ts';

type Active = Circus | Pinball | Gallery;
type CircusApi = Pick<Circus, 'estado' | 'impulso' | 'fixture'>;
type PinballApi = Pick<Pinball, 'estado' | 'zonaLibre' | 'carrilesPos' | 'drenajePos' | 'colocarBola'>;
type GalleryApi = Pick<Gallery, 'estado' | 'disparar'>;
type ArcadeApi = {
  estado: typeof snapshot;
  paso: (ms: number) => void;
  abrir: typeof open;
  menu: typeof menu;
  menuItems: () => typeof menuItems;
  juego: () => CircusApi | PinballApi | GalleryApi | null;
};
declare global { interface Window { __arcade: ArcadeApi } }

function element<T extends HTMLElement = HTMLElement>(selector: string) {
  const found = document.querySelector<T>(selector);
  if (!found) throw new Error(`No se encontró el elemento ${selector}`);
  return found;
}
const testId = <T extends HTMLElement = HTMLElement>(id: string) => element<T>(`[data-testid="${id}"]`);
const canvas = testId<HTMLCanvasElement>('pantalla');
canvas.tabIndex = -1;
const ctx = canvas.getContext('2d', { alpha: false });
if (!ctx) throw new Error('El navegador no ofrece Canvas 2D.');
const menuBtn = testId<HTMLButtonElement>('btn-menu');
const muteBtn = testId<HTMLButtonElement>('btn-mute');
const pauseBtn = testId<HTMLButtonElement>('btn-pausa');
const resetBtn = testId<HTMLButtonElement>('btn-reiniciar');
const helpBtn = testId<HTMLButtonElement>('btn-ayuda');
const helpPanel = testId('ayuda');
const flashOpt = testId<HTMLInputElement>('opt-destellos');
const motionOpt = testId<HTMLInputElement>('opt-movimiento');
const options = element('#options');
const notice = testId('aviso-almacenamiento');
const category = element('#game-category');
const station = element('#station');
const number = element('#game-number');
const gameName = element('#game-name');
const summary = element('#game-summary');
const best = element('#game-best');
const helpTitle = element('#help-title');
const helpText = element('#help-text');
const touchPanel = element('#touch-panel');
const gameList = element('#game-list');

const storageKeys: Record<GameId, string> = {
  circo: 'retroArcade.v1.circus', pinball: 'retroArcade.v1.pinball', tiro: 'retroArcade.v1.duck',
};
const records: Record<GameId, number> = { circo: 0, pinball: 0, tiro: 0 };
let storageMode: 'local' | 'memoria' = 'local';
let storage: Storage | undefined;
try {
  storage = window.localStorage;
  for (const { id } of games) {
    const raw = storage.getItem(storageKeys[id]);
    if (raw !== null && /^\d+$/.test(raw) && Number.isSafeInteger(Number(raw))) records[id] = Number(raw);
  }
} catch {
  useMemory();
}

function useMemory() {
  storage = undefined;
  storageMode = 'memoria';
  notice.hidden = false;
}

const params = new URLSearchParams(location.search);
const manual = params.get('manual') === '1';
const seedText = params.get('seed');
const seed = seedText !== null && /^-?\d+$/.test(seedText) ? Number(seedText) : Date.now();
const audio = new ArcadeAudio();
const input = new Input();
const clock = new FixedClock();
motionOpt.checked = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let game: Active | null = null;
let gameApi: CircusApi | PinballApi | GalleryApi | null = null;
let selection = 0;
let paused = false;
let helpOpen = false;
let gameTicks = 0;
let drag: { id: number; origin: Point; moved: boolean } | null = null;
let lastFrame: number | undefined;
let mouse: Point | null = null;

const touchActions: Record<GameId, ReadonlyArray<readonly [string, Action, string]>> = {
  circo: [['izq', 'left', '← Izquierda'], ['der', 'right', 'Derecha →'], ['girar', 'flip', 'Girar']],
  pinball: [['flipper-izq', 'left', '← Flipper izq.'], ['flipper-der', 'right', 'Flipper der. →'],
    ['embolo', 'plunger', 'Cargar émbolo'], ['tilt', 'tilt', 'Tilt']],
  tiro: [],
};

function clearInput() {
  input.clear();
  if (drag && canvas.hasPointerCapture(drag.id)) canvas.releasePointerCapture(drag.id);
  drag = null;
  mouse = null;
  if (game instanceof Gallery) game.point(null);
  for (const btn of touchPanel.querySelectorAll('button.held')) btn.classList.remove('held');
  canvas.classList.remove('aiming', 'picking');
}

function buildTouchPanel() {
  touchPanel.replaceChildren();
  if (!game) return;
  for (const [id, action, label] of touchActions[game.id]) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.testid = `tactil-${id}`;
    btn.textContent = label;
    touchPanel.append(btn);
    btn.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || !game || paused || game.over) return;
      audio.unlock();
      btn.setPointerCapture(event.pointerId);
      btn.classList.add('held');
      input.down(`touch:${event.pointerId}`, action);
    });
    const release = (event: PointerEvent) => {
      input.up(`touch:${event.pointerId}`);
      btn.classList.remove('held');
    };
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('click', (event) => {
      audio.unlock();
      if (event.detail !== 0 || paused || !game || game.over) return;
      input.down(`button:${id}`, action);
      input.up(`button:${id}`);
    });
  }
}

function syncPause() {
  pauseBtn.disabled = !game || game.over;
  pauseBtn.setAttribute('aria-pressed', String(paused));
  pauseBtn.textContent = paused ? 'Reanudar' : 'Pausa';
}

function updateBest() {
  if (game) best.textContent = `RÉCORD · ${String(records[game.id]).padStart(5, '0')}`;
}

function updatePanel() {
  const info = game ? games[selection] : null;
  station.textContent = info ? `MÁQUINA 0${selection + 1}` : 'MENÚ';
  number.textContent = info ? `0${selection + 1}` : '00';
  category.textContent = info?.category ?? 'Salón de juegos';
  gameName.textContent = info?.title ?? 'Elige tu partida';
  summary.textContent = info?.summary ?? 'Tres máquinas originales. No necesitas fichas ni conexión.';
  best.hidden = !game;
  updateBest();
  resetBtn.disabled = !game;
  syncPause();
  helpBtn.setAttribute('aria-expanded', String(helpOpen));
  helpPanel.hidden = !helpOpen;
  helpTitle.textContent = info ? `Cómo jugar · ${info.title}` : 'Mandos del salón';
  helpText.textContent = info
    ? `${info.help} Esc vuelve al menú. U silencia.`
    : 'Usa ↑/↓ y Enter, o toca un juego. Dentro de cada máquina encontrarás sus mandos en Ayuda. U silencia.';
  options.hidden = !!game && !helpOpen;
  gameList.hidden = !!game;
  canvas.setAttribute('aria-label', info?.title ?? 'Selector de juegos');
}

function open(id: GameId) {
  const index = games.findIndex((g) => g.id === id);
  if (index < 0) return;
  clearInput();
  audio.unlock();
  audio.stop();
  selection = index;
  paused = helpOpen = false;
  gameTicks = 0;
  if (id === 'circo') {
    const circus = new Circus(audio.play);
    game = circus;
    gameApi = { estado: circus.estado, impulso: circus.impulso, fixture: circus.fixture };
  } else if (id === 'pinball') {
    const pinball = new Pinball(audio.play);
    game = pinball;
    gameApi = { estado: pinball.estado, zonaLibre: pinball.zonaLibre, carrilesPos: pinball.carrilesPos,
      drenajePos: pinball.drenajePos, colocarBola: pinball.colocarBola };
  } else {
    const gallery = new Gallery(audio.play, randomFrom(seed));
    game = gallery;
    gameApi = { estado: gallery.estado, disparar: gallery.disparar };
  }
  buildTouchPanel();
  updatePanel();
  canvas.focus({ preventScroll: true });
  audio.play('select');
}

function menu() {
  clearInput();
  audio.stop();
  game = gameApi = null;
  paused = helpOpen = false;
  gameTicks = 0;
  buildTouchPanel();
  updatePanel();
  canvas.focus({ preventScroll: true });
}

function setPause(next: boolean) {
  if (!game || game.over || paused === next) return;
  paused = next;
  clearInput();
  game.setPaused(paused);
  if (paused) audio.stop();
  syncPause();
}

function toggleMute() {
  audio.toggle();
  muteBtn.setAttribute('aria-pressed', String(audio.muted));
  muteBtn.firstChild!.textContent = audio.muted ? 'Activar audio ' : 'Silenciar ';
}

function snapshot() {
  return {
    pantalla: game?.id ?? 'menu' as const, seleccion: selection,
    records: { ...records }, almacenamiento: storageMode, mute: audio.muted,
    reducirDestellos: flashOpt.checked, reducirMovimiento: motionOpt.checked,
    simulaciones: game ? 1 : 0, tick: clock.tick,
  };
}

function point(event: MouseEvent): Point {
  const bounds = canvas.getBoundingClientRect();
  return { x: (event.clientX - bounds.left) * W / bounds.width, y: (event.clientY - bounds.top) * H / bounds.height };
}

canvas.addEventListener('pointermove', (event) => {
  const p = point(event);
  if (drag?.id === event.pointerId) {
    if (Math.hypot(p.x - drag.origin.x, p.y - drag.origin.y) > 10) drag.moved = true;
    if (drag.moved && !paused) input.pointer = p;
    return;
  }
  if (event.pointerType === 'touch') return;
  mouse = p;
  if (!game) {
    const i = itemAt(p);
    if (i !== -1) selection = i;
    canvas.classList.toggle('picking', i !== -1);
  } else if (!paused) {
    if (game instanceof Circus) input.pointer = p;
    if (game instanceof Gallery) game.point(p);
  }
});
canvas.addEventListener('pointerleave', () => {
  mouse = null;
  if (game instanceof Gallery) game.point(null);
  canvas.classList.remove('picking', 'aiming');
});
canvas.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  audio.unlock();
  if (event.pointerType === 'touch' && game instanceof Circus && !paused && !drag) {
    drag = { id: event.pointerId, origin: point(event), moved: false };
    canvas.setPointerCapture(event.pointerId);
  }
});
canvas.addEventListener('pointerup', (event) => {
  if (drag?.id !== event.pointerId) return;
  if (!paused) {
    if (drag.moved) input.pointer = point(event);
    else input.tap('flip');
  }
  drag = null;
});
function cancelDrag(event: PointerEvent) { if (drag?.id === event.pointerId) drag = null; }
canvas.addEventListener('pointercancel', cancelDrag);
canvas.addEventListener('lostpointercapture', cancelDrag);
canvas.addEventListener('click', (event) => {
  if (event.button !== 0) return;
  audio.unlock();
  const p = point(event);
  if (!game) {
    const found = itemAt(p);
    if (found !== -1) open(games[found].id);
  } else if (!paused && !game.over) {
    if (game instanceof Circus && (!(event instanceof PointerEvent) || event.pointerType !== 'touch')) input.tap('flip');
    if (game instanceof Gallery) game.disparar(p.x, p.y);
  }
});

for (const g of games) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = g.title;
  button.addEventListener('click', () => open(g.id));
  gameList.append(button);
}
menuBtn.addEventListener('click', menu);
pauseBtn.addEventListener('click', () => {
  audio.unlock();
  setPause(!paused);
  if (!paused && game) canvas.focus({ preventScroll: true });
});
resetBtn.addEventListener('click', () => { if (game) open(game.id); });
muteBtn.addEventListener('click', toggleMute);
helpBtn.addEventListener('click', () => { helpOpen = !helpOpen; updatePanel(); });

function eventKey(event: KeyboardEvent) {
  return event.code || (event.key === ' ' ? 'Space' : /^[a-z]$/i.test(event.key) ? `Key${event.key.toUpperCase()}` : event.key);
}

function binding(key: string): Action | undefined {
  if (game instanceof Circus) {
    if (key === 'ArrowLeft' || key === 'KeyA') return 'left';
    if (key === 'ArrowRight' || key === 'KeyD') return 'right';
    if (key === 'Space') return 'flip';
  }
  if (game instanceof Pinball) {
    if (key === 'ArrowLeft' || key === 'KeyZ') return 'left';
    if (key === 'ArrowRight' || key === 'KeyM') return 'right';
    if (key === 'ArrowDown' || key === 'Space') return 'plunger';
    if (key === 'KeyT') return 'tilt';
  }
}

window.addEventListener('keydown', (event) => {
  const key = eventKey(event);
  if (key === 'Escape') { event.preventDefault(); menu(); return; }
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (key === 'KeyU') {
    event.preventDefault();
    if (!event.repeat) toggleMute();
    return;
  }
  if ((key === 'Enter' || key === 'Space') && event.target instanceof HTMLElement &&
      event.target.matches('button:focus-visible, input:focus-visible')) return;
  if (key.startsWith('Arrow') || key === 'Space') event.preventDefault();
  if (!game) {
    if (key === 'ArrowUp' || key === 'ArrowDown') {
      audio.unlock();
      selection = (selection + (key === 'ArrowUp' ? 2 : 1)) % 3;
      audio.play('select');
    } else if (key === 'Enter' && !event.repeat) {
      event.preventDefault();
      open(games[selection].id);
    }
    return;
  }
  if (paused || game.over || event.repeat) return;
  const action = binding(key);
  if (action) {
    audio.unlock();
    input.down(`key:${key}`, action);
  }
});
window.addEventListener('keyup', (event) => input.up(`key:${eventKey(event)}`));

function loseFocus() {
  clearInput();
  setPause(true);
  lastFrame = undefined;
  if (!manual) clock.resetRemainder();
}
window.addEventListener('blur', loseFocus);
document.addEventListener('visibilitychange', () => { if (document.hidden) loseFocus(); });

function tick() {
  if (game && !paused && !game.over) {
    gameTicks++;
    game.update(input);
    if (game.score > records[game.id]) {
      records[game.id] = game.score;
      try { storage?.setItem(storageKeys[game.id], String(game.score)); }
      catch { useMemory(); }
      updateBest();
    }
    if (game.over) {
      clearInput();
      syncPause();
    }
  }
  input.finish();
}

function paint() {
  if (!ctx) return;
  const view = { reducedFlash: flashOpt.checked, reducedMotion: motionOpt.checked, tick: game ? gameTicks : clock.tick };
  if (game) game.render(ctx, view);
  else drawMenu(ctx, selection, records, view);
  canvas.classList.toggle('aiming', game instanceof Gallery && game.aiming && mouse !== null);
}

function frame(now: number) {
  if (!manual && !document.hidden && lastFrame !== undefined) clock.step(Math.min(now - lastFrame, 100), tick);
  lastFrame = now;
  paint();
  requestAnimationFrame(frame);
}

window.__arcade = {
  estado: snapshot,
  paso(ms) { clock.step(ms, tick); paint(); },
  abrir: open,
  menu,
  menuItems: () => menuItems.map((m) => ({ ...m })),
  juego: () => gameApi,
};
updatePanel();
paint();
requestAnimationFrame(frame);
