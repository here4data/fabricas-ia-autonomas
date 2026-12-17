import './styles.css';
import { ArcadeController, type ArcadeDomRefs } from './hub/arcade.js';
import type { ActionId } from './types.js';

function parseUrlConfig(): { seed: number; manual: boolean } {
  const params = new URLSearchParams(window.location.search);
  const seedRaw = params.get('seed');
  let seed = 0x51a7c0de;
  if (seedRaw !== null && /^-?\d+$/.test(seedRaw.trim())) {
    seed = Number.parseInt(seedRaw.trim(), 10);
  }
  const manual = params.get('manual') === '1';
  return { seed, manual };
}

function requireElement<T extends Element>(selector: string): T {
  const el = document.querySelector<T>(selector);
  if (!el) {
    throw new Error(`Elemento DOM requerido ausente: ${selector}`);
  }
  return el;
}

function collectDomRefs(): ArcadeDomRefs {
  const tactilMap: [string, ActionId][] = [
    ['[data-testid="tactil-izq"]', 'left'],
    ['[data-testid="tactil-der"]', 'right'],
    ['[data-testid="tactil-girar"]', 'action'],
    ['[data-testid="tactil-flipper-izq"]', 'flipLeft'],
    ['[data-testid="tactil-flipper-der"]', 'flipRight'],
    ['[data-testid="tactil-embolo"]', 'plunger'],
    ['[data-testid="tactil-tilt"]', 'tilt']
  ];

  return {
    canvas: requireElement<HTMLCanvasElement>('[data-testid="pantalla"]'),
    header: requireElement<HTMLElement>('#barra-global'),
    bottomBar: requireElement<HTMLElement>('#barra-inferior'),
    btnMenu: requireElement<HTMLButtonElement>('[data-testid="btn-menu"]'),
    btnMute: requireElement<HTMLButtonElement>('[data-testid="btn-mute"]'),
    btnPausa: requireElement<HTMLButtonElement>('[data-testid="btn-pausa"]'),
    btnReiniciar: requireElement<HTMLButtonElement>('[data-testid="btn-reiniciar"]'),
    btnAyuda: requireElement<HTMLButtonElement>('[data-testid="btn-ayuda"]'),
    optDestellos: requireElement<HTMLInputElement>('[data-testid="opt-destellos"]'),
    optMovimiento: requireElement<HTMLInputElement>('[data-testid="opt-movimiento"]'),
    panelOpciones: requireElement<HTMLElement>('#panel-opciones'),
    avisoAlmacenamiento: requireElement<HTMLElement>('[data-testid="aviso-almacenamiento"]'),
    ayudaPanel: requireElement<HTMLElement>('[data-testid="ayuda"]'),
    ayudaContenido: requireElement<HTMLElement>('#ayuda-contenido'),
    tactilCirco: requireElement<HTMLElement>('#tactil-circo'),
    tactilPinball: requireElement<HTMLElement>('#tactil-pinball'),
    tactilButtons: tactilMap.map(([sel, action]) => ({
      element: requireElement<HTMLButtonElement>(sel),
      action
    }))
  };
}

function bootstrap(): void {
  const { seed, manual } = parseUrlConfig();
  const dom = collectDomRefs();
  const controller = new ArcadeController({ seed, manual, dom });
  window.__arcade = controller.getPublicAPI();
  controller.start();
}

bootstrap();
