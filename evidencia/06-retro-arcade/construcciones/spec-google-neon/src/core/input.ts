import type { ActionId, InputSnapshot, PantallaId } from '../types.js';

export interface LogicalPoint {
  x: number;
  y: number;
}

export function mapClientToLogical(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number }
): LogicalPoint {
  const w = rect.width > 0 ? rect.width : 800;
  const h = rect.height > 0 ? rect.height : 600;
  const lx = ((clientX - rect.left) / w) * 800;
  const ly = ((clientY - rect.top) / h) * 600;
  return {
    x: Math.max(0, Math.min(800, lx)),
    y: Math.max(0, Math.min(600, ly))
  };
}

export interface GlobalKeyHandlers {
  onEscape: () => void;
  onToggleMute: () => void;
  onMenuMove: (delta: -1 | 1) => void;
  onMenuSelect: () => void;
  onUserGesture: () => void;
}

export class InputManager {
  private readonly held = new Set<ActionId>();
  private readonly latched = new Set<ActionId>();
  private readonly justPressed = new Set<ActionId>();
  private readonly activeKeyActions = new Map<string, ActionId[]>();
  private readonly activePointers = new Map<number, ActionId>();
  private pantalla: PantallaId = 'menu';
  private pointerX = 400;
  private pointerY = 300;
  private pointerActive = false;

  public setPantalla(p: PantallaId): void {
    if (this.pantalla !== p) {
      this.releaseAll();
      this.pantalla = p;
    }
  }

  public setPointer(lx: number, ly: number, active = true): void {
    this.pointerX = Math.max(0, Math.min(800, lx));
    this.pointerY = Math.max(0, Math.min(600, ly));
    this.pointerActive = active;
  }

  public pressAction(action: ActionId): void {
    if (!this.held.has(action)) {
      this.justPressed.add(action);
    }
    this.held.add(action);
    this.latched.add(action);
  }

  public releaseAction(action: ActionId): void {
    this.held.delete(action);
  }

  public pressPointerAction(pointerId: number, action: ActionId): void {
    this.activePointers.set(pointerId, action);
    this.pressAction(action);
  }

  public releasePointerAction(pointerId: number): void {
    const action = this.activePointers.get(pointerId);
    if (!action) return;
    this.activePointers.delete(pointerId);
    for (const remaining of this.activePointers.values()) {
      if (remaining === action) return;
    }
    this.releaseAction(action);
  }

  public releaseAll(): void {
    this.held.clear();
    this.latched.clear();
    this.justPressed.clear();
    this.activeKeyActions.clear();
    this.activePointers.clear();
  }

  public consumeTick(): void {
    this.latched.clear();
    this.justPressed.clear();
  }

  public getSnapshot(): InputSnapshot {
    return {
      isActive: (action: ActionId) => this.held.has(action) || this.latched.has(action),
      wasJustPressed: (action: ActionId) => this.justPressed.has(action),
      pointerX: this.pointerX,
      pointerY: this.pointerY,
      pointerActive: this.pointerActive
    };
  }

  public handleKeyDown(code: string, preventDefault: () => void, handlers: GlobalKeyHandlers): void {
    handlers.onUserGesture();

    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      preventDefault();
    }

    if (code === 'Escape') {
      preventDefault();
      handlers.onEscape();
      return;
    }

    if (code === 'KeyU') {
      handlers.onToggleMute();
      return;
    }

    if (this.pantalla === 'menu') {
      if (code === 'ArrowUp') {
        handlers.onMenuMove(-1);
      } else if (code === 'ArrowDown') {
        handlers.onMenuMove(1);
      } else if (code === 'Enter') {
        preventDefault();
        handlers.onMenuSelect();
      }
      return;
    }

    const mapped = this.mapKeyToActions(code);
    if (mapped.length > 0) {
      this.activeKeyActions.set(code, mapped);
      for (const act of mapped) {
        this.pressAction(act);
      }
    }
  }

  public handleKeyUp(code: string): void {
    const mapped = this.activeKeyActions.get(code);
    if (!mapped) return;
    this.activeKeyActions.delete(code);
    for (const act of mapped) {
      let stillHeld = false;
      for (const otherActions of this.activeKeyActions.values()) {
        if (otherActions.includes(act)) {
          stillHeld = true;
          break;
        }
      }
      if (!stillHeld) {
        for (const pAct of this.activePointers.values()) {
          if (pAct === act) {
            stillHeld = true;
            break;
          }
        }
      }
      if (!stillHeld) {
        this.releaseAction(act);
      }
    }
  }

  private mapKeyToActions(code: string): ActionId[] {
    if (this.pantalla === 'circo') {
      switch (code) {
        case 'ArrowLeft':
        case 'KeyA':
          return ['left'];
        case 'ArrowRight':
        case 'KeyD':
          return ['right'];
        case 'Space':
          return ['action'];
        default:
          return [];
      }
    }

    if (this.pantalla === 'pinball') {
      switch (code) {
        case 'KeyZ':
        case 'ArrowLeft':
          return ['flipLeft'];
        case 'KeyM':
        case 'ArrowRight':
          return ['flipRight'];
        case 'ArrowDown':
        case 'Space':
          return ['plunger'];
        case 'KeyT':
          return ['tilt'];
        default:
          return [];
      }
    }

    return [];
  }
}
