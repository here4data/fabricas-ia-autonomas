import './style.css'
import { Circus } from './circus.ts'
import { Gallery } from './gallery.ts'
import { Pinball } from './pinball.ts'
import { Clock, Controls, HEIGHT, WIDTH, clamp, disc, line, random, text } from './core.ts'
import type { Action, Point, Title } from './core.ts'
import { ArcadeAudio, Records } from './services.ts'

function get<T extends HTMLElement>(selector: string) {
  const el = document.querySelector<T>(selector)
  if (!el) throw new Error(`Falta un control de Arcade: ${selector}`)
  return el
}

const canvas = get<HTMLCanvasElement>('[data-testid=pantalla]')
const context = canvas.getContext('2d', { alpha: false })
if (!context) throw new Error('Este navegador no ofrece Canvas 2D.')
const ctx = context
const cards = get<HTMLElement>('#juegos')
const touchscreen = get<HTMLDivElement>('#tactil')
const locationLabel = get<HTMLElement>('#ubicacion')
const help = get<HTMLElement>('#ayuda')
const helpTitle = get<HTMLElement>('#ayuda-titulo')
const helpBody = get<HTMLElement>('#ayuda-texto')
const options = get<HTMLElement>('#opciones')
const notice = get<HTMLElement>('[data-testid=aviso-almacenamiento]')
const menuButton = get<HTMLButtonElement>('[data-testid=btn-menu]')
const muteButton = get<HTMLButtonElement>('[data-testid=btn-mute]')
const pauseButton = get<HTMLButtonElement>('[data-testid=btn-pausa]')
const resetButton = get<HTMLButtonElement>('[data-testid=btn-reiniciar]')
const helpButton = get<HTMLButtonElement>('[data-testid=btn-ayuda]')
const flashes = get<HTMLInputElement>('[data-testid=opt-destellos]')
const motion = get<HTMLInputElement>('[data-testid=opt-movimiento]')

const titles = [
  { game: 'circo', name: 'Circus Reimagined', genre: 'ACROBACIA · BALANCÍN' },
  { game: 'pinball', name: 'Retro Space Pinball', genre: 'MESA · ÓRBITA ESPACIAL' },
  { game: 'tiro', name: 'Galería Alada', genre: 'PUNTERÍA · OLEADAS' },
] as const
const menuItems = titles.map(({ game }, i) => ({ juego: game, x: 87, y: 237 + i * 83, w: 626, h: 71 }))
const helpCopy: Record<Title | 'menu', string> = {
  menu: 'Usa ↑/↓ y Enter, o pulsa una tarjeta, para abrir un juego. Esc vuelve aquí y U alterna el sonido. Las opciones reducen los destellos y las animaciones decorativas.',
  circo: 'Mueve el balancín con el ratón, arrastrando, con A/D o con ←/→. Clic, Espacio o Girar cambian el extremo libre (verde). Recibe al acróbata que cae con ese lado: cuanto más cerca de la punta, más alto sale su compañero. Las filas valen 10, 5 y 2 puntos por globo; completar la roja da una vida (máximo 9).',
  pinball: 'Mantén ↓, Espacio o Émbolo y suelta para lanzar. Z/← y M/→ mueven los flippers; pueden usarse a la vez. Los rebotes en los centros rosas valen 100 puntos, los triángulos no puntúan. Pasa hacia arriba por A, B y C para duplicar puntos hasta perder la bola. T o Tilt deja dos segundos sin flippers ni puntos (una vez cada 5 s). Tienes tres bolas.',
  tiro: 'Pulsa o toca el centro de un pato mecánico para abatirlo. Espera a que Bruma se esconda. Hay tres disparos compartidos por oleada y 100 puntos por acierto. Debes acertar a 6 de 10 aves en el primer nivel; la meta aumenta en niveles posteriores.',
}
const pad: Record<Title, readonly (readonly [string, string, Action])[]> = {
  circo: [['tactil-izq', '◀ Izquierda', 'izq'], ['tactil-der', 'Derecha ▶', 'der'], ['tactil-girar', 'Girar', 'giro']],
  pinball: [['tactil-flipper-izq', '◀ Flipper', 'izq'], ['tactil-flipper-der', 'Flipper ▶', 'der'],
    ['tactil-embolo', 'Émbolo', 'embolo'], ['tactil-tilt', 'Tilt', 'tilt']],
  tiro: [],
}
const cardButtons = titles.map((entry, i) => {
  const rect = menuItems[i]
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'tarjeta'
  button.style.cssText = `left:${rect.x / 8}%;top:${rect.y / 6}%;width:${rect.w / 8}%;height:${rect.h / 6}%`
  const number = document.createElement('span')
  number.className = 'indice'
  number.textContent = `0${i + 1}`
  const caption = document.createElement('span')
  const name = document.createElement('span')
  name.className = 'juego-nombre'
  name.textContent = entry.name
  const genre = document.createElement('span')
  genre.className = 'juego-genero'
  genre.textContent = entry.genre
  const record = document.createElement('span')
  record.className = 'juego-record'
  caption.append(name, genre)
  button.append(number, caption, record)
  cards.append(button)
  return { button, record }
})

type Scene = { title: 'circo'; game: Circus } | { title: 'pinball'; game: Pinball } | { title: 'tiro'; game: Gallery }

const args = new URLSearchParams(window.location.search)
const manual = args.get('manual') === '1'
const seedArg = args.get('seed')
const seed = seedArg !== null && /^-?\d+$/.test(seedArg) ? Number(seedArg) : Date.now()
const clock = new Clock()
const controls = new Controls()
const audio = new ArcadeAudio()
const records = new Records(() => window.localStorage)
const touchPresses = new Map<number, HTMLButtonElement>()
motion.checked = window.matchMedia('(prefers-reduced-motion: reduce)').matches

let scene: Scene | null = null
let selected = 0
let paused = false
let helpOpen = false
let lastFrame: number | null = null
let drag: { id: number; start: Point; moved: boolean } | null = null
let ignoreCanvasClick = false

function selection(index: number) {
  selected = (index + titles.length) % titles.length
  cardButtons.forEach(({ button }, i) => button.setAttribute('aria-current', String(i === selected)))
}

function refreshRecords() {
  const saved = records.state()
  cardButtons.forEach(({ record }, i) => { record.textContent = `RÉCORD ${saved[titles[i].game]}` })
  notice.hidden = records.mode() === 'local'
}

function view() {
  return { reducirDestellos: flashes.checked, reducirMovimiento: motion.checked }
}

function reflectUI() {
  const title = scene?.title ?? 'menu'
  cards.hidden = !!scene
  locationLabel.textContent = scene ? titles[selected].name : 'SALÓN DE MÁQUINAS'
  pauseButton.textContent = paused ? 'Reanudar' : 'Pausa'
  pauseButton.setAttribute('aria-pressed', String(paused))
  pauseButton.disabled = !scene || (!paused && scene.game.ended())
  resetButton.disabled = !scene
  muteButton.setAttribute('aria-pressed', String(audio.muted))
  muteButton.textContent = audio.muted ? 'Activar sonido' : 'Silenciar'
  helpButton.setAttribute('aria-expanded', String(helpOpen))
  help.hidden = !helpOpen
  options.hidden = !!scene && !helpOpen
  helpTitle.textContent = scene ? `Cómo jugar · ${titles[selected].name}` : 'Cómo jugar · Retro Arcade'
  helpBody.textContent = helpCopy[title]
  canvas.setAttribute('aria-label', scene ? `Pantalla de ${titles[selected].name}` : 'Pantalla de Retro Arcade')
}

function replacePad() {
  const entries = scene ? pad[scene.title] : []
  touchscreen.replaceChildren(...entries.map(([id, label, action]) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.dataset.testid = id
    button.dataset.action = action
    button.textContent = label
    return button
  }))
  touchscreen.hidden = entries.length === 0
}

function clearInputs() {
  controls.clear()
  for (const [id, button] of touchPresses) {
    button.removeAttribute('data-presionado')
    if (button.hasPointerCapture(id)) button.releasePointerCapture(id)
  }
  touchPresses.clear()
  if (drag && canvas.hasPointerCapture(drag.id)) canvas.releasePointerCapture(drag.id)
  if (drag) ignoreCanvasClick = true
  drag = null
  if (scene?.title === 'tiro') scene.game.pointer(null)
}

function resetMoment() {
  lastFrame = null
  if (!manual) clock.clear()
}

function open(title: Title) {
  const index = titles.findIndex(entry => entry.game === title)
  if (index < 0) return
  clearInputs()
  audio.silence()
  resetMoment()
  selection(index)
  const effects = {
    sound: audio.play.bind(audio),
    record: (score: number) => { records.save(title, score); refreshRecords() },
  }
  switch (title) {
    case 'circo': scene = { title, game: new Circus(effects) }; break
    case 'pinball': scene = { title, game: new Pinball(effects) }; break
    case 'tiro': scene = { title, game: new Gallery(effects, random(seed)) }; break
  }
  paused = helpOpen = false
  replacePad()
  reflectUI()
  canvas.focus({ preventScroll: true })
  audio.play('select')
  draw()
}

function menu() {
  clearInputs()
  audio.silence()
  resetMoment()
  scene = null
  paused = helpOpen = false
  replacePad()
  reflectUI()
  canvas.focus({ preventScroll: true })
  draw()
}

function setPaused(value: boolean) {
  if (!scene || (!paused && scene.game.ended()) || paused === value) return
  clearInputs()
  audio.silence()
  resetMoment()
  paused = value
  scene.game.pause(paused)
  reflectUI()
  draw()
}

function toggleMute() { audio.toggle(); reflectUI() }

function step() {
  const ended = scene?.game.ended()
  const input = controls.sample()
  if (!paused && !ended && scene) {
    scene.game.update(input)
    if (scene.game.ended()) reflectUI()
  }
}

function attract() {
  const reduced = motion.checked
  const gradient = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT)
  gradient.addColorStop(0, '#17243f')
  gradient.addColorStop(.56, '#0b152c')
  gradient.addColorStop(1, '#261b37')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, WIDTH, HEIGHT)

  for (let i = 0; i < 24; i++) {
    const x = (i * 173 + 43) % WIDTH
    const y = (i * 113 + 31) % HEIGHT
    const opacity = reduced ? .68 : .48 + .28 * Math.sin(clock.tick / 39 + 3 * i)
    ctx.globalAlpha = opacity
    disc(ctx, x, y, i % 5 ? 1.5 : 3, i % 3 ? '#72b5c4' : '#e682a9')
  }
  ctx.globalAlpha = 1
  for (let y = 0; y < HEIGHT; y += 5) {
    ctx.fillStyle = '#080d252b'
    ctx.fillRect(0, y, WIDTH, 1)
  }
  ctx.strokeStyle = '#4a647b'
  ctx.lineWidth = 2
  ctx.strokeRect(25, 24, 750, 552)
  for (const x of [25, 755]) for (const y of [24, 557]) {
    ctx.fillStyle = '#99ffe2'
    ctx.fillRect(x, y, 20, 2)
    ctx.fillRect(x === 25 ? x : x + 18, y, 2, 19)
  }
  text(ctx, 'A R C A D E   D E   B O L S I L L O', 400, 67, 19, '#a2dbe9', 'center')
  text(ctx, 'RETRO ARCADE', 404, 136, 66, '#bf628a', 'center')
  text(ctx, 'RETRO ARCADE', 400, 131, 66, '#ffe6b8', 'center')
  text(ctx, 'TRES MÁQUINAS · TRES DESAFÍOS', 400, 186, 19, '#a5ffe3', 'center')
  const markerX = reduced ? 70 : 69 + Math.sin(clock.tick / 12) * 3
  const markerY = menuItems[selected].y + menuItems[selected].h / 2
  line(ctx, '#a5ffe3', 3, { x: markerX - 6, y: markerY - 6 }, { x: markerX, y: markerY }, { x: markerX - 6, y: markerY + 6 })
  text(ctx, '↑↓ ELEGIR · ENTER ENTRAR · O TOCA UNA TARJETA', 400, 528, 17, '#c4eae9', 'center')
}

function draw() {
  const aiming = scene?.title === 'tiro' && scene.game.aiming()
  canvas.classList.toggle('mira', aiming)
  if (scene) scene.game.render(ctx, view())
  else attract()
}

function frames(time: number) {
  if (!manual && !document.hidden) clock.advance(lastFrame === null ? 0 : clamp(time - lastFrame, 0, 100), step)
  lastFrame = time
  draw()
  window.requestAnimationFrame(frames)
}

function pointAt(event: MouseEvent): Point {
  const rect = canvas.getBoundingClientRect()
  return { x: (event.clientX - rect.left) * WIDTH / rect.width, y: (event.clientY - rect.top) * HEIGHT / rect.height }
}

function gameAPI() {
  const active = scene
  if (!active) return null
  const game = active.game
  const estado = () => game.estado()
  switch (active.title) {
    case 'circo': return {
      estado, impulso: active.game.impulso,
      fixture: (name: string, row?: number, i?: number) => {
        if (active === scene) active.game.fixture(name, row, i)
      },
    }
    case 'pinball': return {
      estado, zonaLibre: () => active.game.zonaLibre(), carrilesPos: () => active.game.carrilesPos(),
      drenajePos: () => active.game.drenajePos(),
      colocarBola: (x: number, y: number, vx: number, vy: number) => {
        if (active === scene) active.game.colocarBola(x, y, vx, vy)
      },
    }
    case 'tiro': return {
      estado, disparar: (x: number, y: number) => { if (active === scene) active.game.disparar(x, y) },
    }
  }
}

function gameAction(title: Title, key: string): Action | undefined {
  if (title === 'circo') {
    if (key === 'a' || key === 'arrowleft') return 'izq'
    if (key === 'd' || key === 'arrowright') return 'der'
    if (key === ' ') return 'giro'
  }
  if (title === 'pinball') {
    if (key === 'z' || key === 'arrowleft') return 'izq'
    if (key === 'm' || key === 'arrowright') return 'der'
    if (key === ' ' || key === 'arrowdown') return 'embolo'
    if (key === 't') return 'tilt'
  }
}

window.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return
  const key = event.key.toLowerCase()
  audio.gesture()
  if (key === 'escape') { event.preventDefault(); if (!event.repeat) menu(); return }
  if (key === 'u') { event.preventDefault(); if (!event.repeat) toggleMute(); return }
  if (event.target instanceof HTMLInputElement && key === ' ') return
  if (!scene) {
    if (key === 'arrowdown' || key === 'arrowup') {
      event.preventDefault()
      selection(selected + (key === 'arrowdown' ? 1 : -1))
      if (cards.contains(document.activeElement)) cardButtons[selected].button.focus({ preventScroll: true })
      audio.play('select')
      return
    }
    if (key === 'enter' && (!(event.target instanceof HTMLButtonElement) || cards.contains(event.target))) {
      event.preventDefault()
      if (!event.repeat) open(titles[selected].game)
      return
    }
    if (key === ' ' && event.target instanceof HTMLButtonElement) return
  } else {
    const action = gameAction(scene.title, key)
    if (action && !paused) {
      event.preventDefault()
      if (!event.repeat) controls.begin(`key:${event.code || key}`, action)
      return
    }
    if (key === ' ' && event.target instanceof HTMLButtonElement) return
  }
  if (key.startsWith('arrow') || key === ' ') event.preventDefault()
})
window.addEventListener('keyup', event => controls.end(`key:${event.code || event.key.toLowerCase()}`))

window.addEventListener('pointerdown', () => audio.gesture(), { passive: true })
window.addEventListener('blur', () => { clearInputs(); setPaused(true); resetMoment() })
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { clearInputs(); setPaused(true) }
  resetMoment()
})
cardButtons.forEach(({ button }, i) => {
  button.addEventListener('focus', () => selection(i))
  button.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') selection(i) })
  button.addEventListener('click', () => { audio.gesture(); open(titles[i].game) })
})
menuButton.addEventListener('click', menu)
muteButton.addEventListener('click', toggleMute)
pauseButton.addEventListener('click', () => setPaused(!paused))
resetButton.addEventListener('click', () => { if (scene) open(scene.title) })
helpButton.addEventListener('click', () => { helpOpen = !helpOpen; reflectUI() })
flashes.addEventListener('change', draw)
motion.addEventListener('change', draw)

canvas.addEventListener('pointerdown', event => {
  if (event.button !== 0 || paused) return
  ignoreCanvasClick = false
  if (scene?.title !== 'circo' || drag) return
  const point = pointAt(event)
  drag = { id: event.pointerId, start: point, moved: false }
  controls.paddle = point.x
  if (event.isTrusted) canvas.setPointerCapture(event.pointerId)
})
canvas.addEventListener('pointermove', event => {
  if (!scene || paused) return
  const point = pointAt(event)
  if (scene.title === 'circo') {
    if (drag?.id === event.pointerId) {
      drag.moved ||= Math.hypot(point.x - drag.start.x, point.y - drag.start.y) > 12
      controls.paddle = point.x
    } else if (event.pointerType === 'mouse') controls.paddle = point.x
  }
  if (scene.title === 'tiro' && event.pointerType !== 'touch') scene.game.pointer(point)
})
canvas.addEventListener('pointerleave', () => { if (scene?.title === 'tiro') scene.game.pointer(null) })
canvas.addEventListener('pointerup', event => {
  if (drag?.id !== event.pointerId) return
  ignoreCanvasClick = drag.moved && event.pointerType !== 'mouse'
  drag = null
})
canvas.addEventListener('pointercancel', event => {
  if (drag?.id !== event.pointerId) return
  drag = null
  controls.paddle = null
  ignoreCanvasClick = true
})
canvas.addEventListener('click', event => {
  if (event.button !== 0 || paused) return
  audio.gesture()
  const point = pointAt(event)
  if (!scene) {
    const item = menuItems.find(r => point.x >= r.x && point.x <= r.x + r.w && point.y >= r.y && point.y <= r.y + r.h)
    if (item) open(item.juego)
  } else if (scene.title === 'circo' && !ignoreCanvasClick) {
    controls.begin('clic', 'giro')
    controls.end('clic')
  } else if (scene.title === 'tiro') {
    const touch = event instanceof PointerEvent && event.pointerType === 'touch'
    scene.game.pointer(point, touch)
    scene.game.disparar(point.x, point.y)
  }
})

function padButton(event: Event) {
  return event.target instanceof HTMLButtonElement ? event.target : null
}
function padAction(button: HTMLButtonElement | null): Action | undefined {
  return scene && button ? pad[scene.title].find(([id]) => id === button.dataset.testid)?.[2] : undefined
}
touchscreen.addEventListener('pointerdown', event => {
  if (paused || event.button !== 0) return
  const button = padButton(event)
  const action = padAction(button)
  if (!button || !action) return
  if (event.isTrusted) button.setPointerCapture(event.pointerId)
  touchPresses.set(event.pointerId, button)
  button.setAttribute('data-presionado', '')
  controls.begin(`pointer:${event.pointerId}`, action)
})
function releasePad(event: PointerEvent) {
  const button = touchPresses.get(event.pointerId)
  touchPresses.delete(event.pointerId)
  controls.end(`pointer:${event.pointerId}`)
  if (button && ![...touchPresses.values()].includes(button)) button.removeAttribute('data-presionado')
}
touchscreen.addEventListener('pointerup', releasePad)
touchscreen.addEventListener('pointercancel', releasePad)
touchscreen.addEventListener('lostpointercapture', releasePad)
touchscreen.addEventListener('click', event => {
  const action = padAction(padButton(event))
  if (paused || !action || event.detail !== 0) return
  controls.begin('pad-key', action)
  controls.end('pad-key')
})

const arcade = {
  estado: () => ({
    pantalla: scene?.title ?? 'menu', seleccion: selected, records: records.state(), almacenamiento: records.mode(),
    mute: audio.muted, ...view(), simulaciones: scene ? 1 : 0, tick: clock.tick,
  }),
  paso(ms: number) { clock.advance(ms, step); draw() },
  abrir: open,
  menu,
  menuItems: () => menuItems.map(item => ({ ...item })),
  juego: gameAPI,
}

declare global {
  interface Window { __arcade: typeof arcade }
}
window.__arcade = arcade
selection(0)
refreshRecords()
reflectUI()
draw()
window.requestAnimationFrame(frames)
