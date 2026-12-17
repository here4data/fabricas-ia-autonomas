import type { AudioSynth } from '../../core/audio.js';
import type { SeededRNG } from '../../core/rng.js';
import { drawCenterBanner, drawCrtScanlines, drawHudBar } from '../../core/sprites.js';
import type {
  EstadoPinball,
  FasePinball,
  InputSnapshot,
  JuegoModulo,
  PinballAPI,
  RenderOptions
} from '../../types.js';
import {
  type BallState,
  type FlipperState,
  integrateBallSubstep,
  PINBALL_GRAVITY,
  PINBALL_SUBSTEPS,
  resolveBallBumper,
  resolveBallFlipper,
  resolveBallSegment,
  stepFlipperSubstep
} from './physics.js';
import {
  createInitialFlippers,
  PINBALL_BALL_RADIUS,
  PINBALL_BUMPERS,
  PINBALL_DRAIN_POS,
  PINBALL_DRAIN_Y,
  PINBALL_FREE_ZONE,
  PINBALL_GATE_SEGMENT,
  PINBALL_LANES_POS,
  PINBALL_LANE_WALL_X,
  PINBALL_PLUNGER_SPAWN,
  PINBALL_RAMP_SENSOR,
  PINBALL_STATIC_SEGMENTS
} from './table.js';

const INITIAL_BALLS = 3;
const TILT_DURATION_TICKS = 120;
const TILT_COOLDOWN_TICKS = 300;
const BUMPER_COOLDOWN_TICKS = 6;
const SLINGSHOT_COOLDOWN_TICKS = 6;

export class PinballGame implements JuegoModulo {
  public readonly id = 'pinball' as const;
  public modoMision = false;

  private readonly audio: AudioSynth;
  private readonly rng: SeededRNG;
  private readonly onScoreChange: (score: number) => void;

  private fase: FasePinball = 'lanzamiento';
  private fasePrevia: FasePinball = 'lanzamiento';
  private puntaje = 0;
  private bolas = INITIAL_BALLS;
  private multiplicador: 1 | 2 = 1;
  private carriles: [boolean, boolean, boolean] = [false, false, false];
  private tilt = false;
  private tiltTimer = 0;
  private tiltCooldown = 0;
  private carga = 0;
  private tick = 0;
  private bola: BallState = {
    x: PINBALL_PLUNGER_SPAWN.x,
    y: PINBALL_PLUNGER_SPAWN.y,
    vx: 0,
    vy: 0,
    r: PINBALL_BALL_RADIUS
  };
  private flippers: { izq: FlipperState; der: FlipperState } = createInitialFlippers();
  private bumperCooldowns: [number, number, number] = [0, 0, 0];
  private bumperFlashes: [number, number, number] = [0, 0, 0];
  private slingshotCooldown = 0;
  private rampCooldown = 0;
  private gateClosed = false;
  private prevFlipLeft = false;
  private prevFlipRight = false;

  // Mejora creativa reversible: Mision Pulso del Reactor
  private missionHits: [boolean, boolean, boolean] = [false, false, false];
  private missionTargetActive = false;
  private missionTargetCooldown = 0;
  private destroyed = false;

  constructor(audio: AudioSynth, rng: SeededRNG, onScoreChange: (score: number) => void) {
    this.audio = audio;
    this.rng = rng;
    this.onScoreChange = onScoreChange;
    this.reset();
  }

  public reset(): void {
    this.fase = 'lanzamiento';
    this.fasePrevia = 'lanzamiento';
    this.puntaje = 0;
    this.bolas = INITIAL_BALLS;
    this.multiplicador = 1;
    this.carriles = [false, false, false];
    this.tilt = false;
    this.tiltTimer = 0;
    this.tiltCooldown = 0;
    this.carga = 0;
    this.tick = 0;
    this.bumperCooldowns = [0, 0, 0];
    this.bumperFlashes = [0, 0, 0];
    this.slingshotCooldown = 0;
    this.rampCooldown = 0;
    this.gateClosed = false;
    this.prevFlipLeft = false;
    this.prevFlipRight = false;
    this.missionHits = [false, false, false];
    this.missionTargetActive = false;
    this.missionTargetCooldown = 0;
    this.flippers = createInitialFlippers();
    this.serveBall();
  }

  private serveBall(): void {
    this.bola = {
      x: PINBALL_PLUNGER_SPAWN.x,
      y: PINBALL_PLUNGER_SPAWN.y,
      vx: 0,
      vy: 0,
      r: PINBALL_BALL_RADIUS
    };
    this.carga = 0;
    this.gateClosed = false;
    this.fase = 'lanzamiento';
  }

  public destroy(): void {
    this.destroyed = true;
  }

  public getScore(): number {
    return this.puntaje;
  }

  public isPointerHidden(): boolean {
    return false;
  }

  public onCanvasPointerDown(_lx: number, _ly: number, _isTouch: boolean): void {
    // En Pinball el control es teclado o botones tactiles dedicados
  }

  public onCanvasPointerMove(_lx: number, _ly: number): void {
    // Sin efecto
  }

  public togglePause(): void {
    if (this.fase === 'fin') return;
    if (this.fase === 'pausa') {
      this.fase = this.fasePrevia;
    } else {
      this.fasePrevia = this.fase;
      this.fase = 'pausa';
      this.audio.stopAllActiveNodes();
    }
  }

  public pauseFromBlur(): void {
    if (this.fase === 'fin' || this.fase === 'pausa') return;
    this.fasePrevia = this.fase;
    this.fase = 'pausa';
    this.audio.stopAllActiveNodes();
  }

  private addScore(basePoints: number): void {
    if (this.tilt || basePoints <= 0) return;
    this.puntaje += basePoints * this.multiplicador;
    this.onScoreChange(this.puntaje);
  }

  private isBallInShooterLane(): boolean {
    return this.bola.x > PINBALL_LANE_WALL_X && this.bola.y > 475;
  }

  public updateTick(input: InputSnapshot): void {
    if (this.destroyed || this.fase === 'pausa' || this.fase === 'fin') return;

    this.tick += 1;

    // Cooldowns por tick
    for (let i = 0; i < 3; i++) {
      if ((this.bumperCooldowns[i] ?? 0) > 0) this.bumperCooldowns[i]!--;
      if ((this.bumperFlashes[i] ?? 0) > 0) this.bumperFlashes[i]!--;
    }
    if (this.slingshotCooldown > 0) this.slingshotCooldown -= 1;
    if (this.rampCooldown > 0) this.rampCooldown -= 1;
    if (this.missionTargetCooldown > 0) this.missionTargetCooldown -= 1;
    if (this.tiltCooldown > 0) this.tiltCooldown -= 1;

    // Gestion de Tilt
    if (input.wasJustPressed('tilt') && this.tiltCooldown === 0 && !this.tilt) {
      this.tilt = true;
      this.tiltTimer = TILT_DURATION_TICKS;
      this.tiltCooldown = TILT_COOLDOWN_TICKS;
      this.fase = 'tilt';
      this.audio.playTilt();
    }

    if (this.tilt) {
      this.tiltTimer -= 1;
      if (this.tiltTimer <= 0) {
        this.tilt = false;
        this.fase = this.isBallInShooterLane() && Math.abs(this.bola.vy) < 0.05 ? 'lanzamiento' : 'jugando';
      }
    }

    // Embolo (carga y disparo solo si la bola esta en carril de saque)
    const inLane = this.isBallInShooterLane();
    const plungerHeld = input.isActive('plunger');
    if (inLane) {
      if (plungerHeld) {
        this.carga = Math.min(1, this.carga + 1 / 45);
      } else if (this.carga > 0) {
        const launchSpeed = 4.8 + 10.7 * this.carga;
        const jitter = (this.rng.next() - 0.5) * 0.04;
        this.bola.vy = -launchSpeed;
        this.bola.vx = jitter;
        this.audio.playPlunger(this.carga);
        this.carga = 0;
        if (!this.tilt) {
          this.fase = 'jugando';
        }
      }
    } else {
      this.carga = 0;
    }

    // Sonido de flanco de subida de flippers
    const leftPressed = !this.tilt && input.isActive('flipLeft');
    const rightPressed = !this.tilt && input.isActive('flipRight');
    if (leftPressed && !this.prevFlipLeft) this.audio.playFlipper();
    if (rightPressed && !this.prevFlipRight) this.audio.playFlipper();
    this.prevFlipLeft = leftPressed;
    this.prevFlipRight = rightPressed;

    // 4 substeps exactos por tick
    const h = 1 / PINBALL_SUBSTEPS;
    for (let s = 0; s < PINBALL_SUBSTEPS; s++) {
      stepFlipperSubstep(this.flippers.izq, leftPressed, h);
      stepFlipperSubstep(this.flippers.der, rightPressed, h);

      const prevY = this.bola.y;
      const restingOnPlunger =
        this.bola.x > PINBALL_LANE_WALL_X &&
        this.bola.y >= PINBALL_PLUNGER_SPAWN.y &&
        this.bola.vy >= 0;

      if (restingOnPlunger) {
        this.bola.y = PINBALL_PLUNGER_SPAWN.y;
        this.bola.vx = 0;
        this.bola.vy = 0;
      } else {
        integrateBallSubstep(this.bola, h, PINBALL_GRAVITY);
      }

      if (this.bola.x < PINBALL_LANE_WALL_X - this.bola.r - 2) {
        this.gateClosed = true;
      }

      // Colisiones con paredes y slingshots
      for (const seg of PINBALL_STATIC_SEGMENTS) {
        const effectiveSeg =
          this.tilt && seg.tag === 'slingshot' ? { ...seg, kick: 0, restitution: 0.25 } : seg;
        const hit = resolveBallSegment(this.bola, effectiveSeg);
        if (hit && !this.tilt && seg.tag === 'slingshot' && this.slingshotCooldown === 0) {
          this.slingshotCooldown = SLINGSHOT_COOLDOWN_TICKS;
          this.addScore(25);
          this.audio.playSlingshot();
        }
      }

      // Compuerta unidireccional del carril de saque
      if (this.gateClosed) {
        resolveBallSegment(this.bola, PINBALL_GATE_SEGMENT);
      }

      // Colisiones con los 3 bumpers (en tilt actuan como postes pasivos sin patada ni puntos)
      for (let i = 0; i < PINBALL_BUMPERS.length; i++) {
        const bumper = PINBALL_BUMPERS[i];
        if (!bumper) continue;
        const hitBumper = this.tilt
          ? resolveBallBumper(this.bola, bumper, 0, 0.18)
          : resolveBallBumper(this.bola, bumper, 7.0, 0.85);
        if (hitBumper && !this.tilt) {
          if ((this.bumperCooldowns[i] ?? 0) === 0) {
            this.bumperCooldowns[i] = BUMPER_COOLDOWN_TICKS;
            this.bumperFlashes[i] = 8;
            this.addScore(100);
            this.audio.playBumper();
            if (this.modoMision) {
              this.missionHits[i] = true;
              if (this.missionHits[0] && this.missionHits[1] && this.missionHits[2]) {
                this.missionTargetActive = true;
              }
            }
          }
        }
      }

      // Mejora creativa reversible: diana Reactor Core (solo si modoMision activo)
      if (this.modoMision && this.missionTargetActive && this.missionTargetCooldown === 0) {
        const dx = this.bola.x - 380;
        const dy = this.bola.y - 310;
        if (dx * dx + dy * dy <= (this.bola.r + 16) * (this.bola.r + 16)) {
          this.missionTargetActive = false;
          this.missionHits = [false, false, false];
          this.missionTargetCooldown = 30;
          this.addScore(250);
          this.audio.playBonus();
        }
      }

      // Colisiones con flippers dinamicos
      resolveBallFlipper(this.bola, this.flippers.izq);
      resolveBallFlipper(this.bola, this.flippers.der);

      // Sensores de carriles superiores A, B, C (cruce vertical, incluido ascenso vy < 0)
      for (let i = 0; i < PINBALL_LANES_POS.length; i++) {
        const lane = PINBALL_LANES_POS[i];
        if (!lane) continue;
        const crossed =
          (prevY >= lane.y && this.bola.y < lane.y) || (prevY <= lane.y && this.bola.y > lane.y);
        if (crossed && Math.abs(this.bola.x - lane.x) <= 14) {
          if (!this.tilt && !this.carriles[i]) {
            this.carriles[i] = true;
            this.addScore(50);
            this.audio.playUiClick();
            if (this.carriles[0] && this.carriles[1] && this.carriles[2]) {
              this.multiplicador = 2;
              this.carriles = [false, false, false];
              this.audio.playBonus();
            }
          }
        }
      }

      // Sensor de rampa izquierda (Warp Chute)
      if (
        this.rampCooldown === 0 &&
        prevY >= PINBALL_RAMP_SENSOR.y &&
        this.bola.y < PINBALL_RAMP_SENSOR.y &&
        Math.abs(this.bola.x - PINBALL_RAMP_SENSOR.x) <= PINBALL_RAMP_SENSOR.halfW
      ) {
        this.rampCooldown = 30;
        this.addScore(150);
        this.audio.playBonus();
      }

      // Drenaje inferior
      if (this.bola.y >= PINBALL_DRAIN_Y && this.bola.x < PINBALL_LANE_WALL_X) {
        this.handleDrain();
        return;
      }
    }
  }

  private handleDrain(): void {
    this.bolas = Math.max(0, this.bolas - 1);
    this.multiplicador = 1;
    this.carriles = [false, false, false];
    this.tilt = false;
    this.tiltTimer = 0;
    this.carga = 0;
    this.audio.playFall();

    if (this.bolas <= 0) {
      this.bolas = 0;
      this.fase = 'fin';
      this.bola.vx = 0;
      this.bola.vy = 0;
    } else {
      this.serveBall();
    }
  }

  public getPublicAPI(): PinballAPI {
    return {
      estado: (): EstadoPinball => ({
        fase: this.fase,
        puntaje: this.puntaje,
        bolas: this.bolas,
        multiplicador: this.multiplicador,
        carriles: [this.carriles[0], this.carriles[1], this.carriles[2]],
        tilt: this.tilt,
        bola: {
          x: this.bola.x,
          y: this.bola.y,
          vx: this.bola.vx,
          vy: this.bola.vy,
          r: this.bola.r
        },
        flippers: {
          izq: this.flippers.izq.angle,
          der: this.flippers.der.angle
        },
        carga: this.carga,
        bumpers: PINBALL_BUMPERS.map((b) => ({ x: b.x, y: b.y, r: b.r })),
        tick: this.tick
      }),
      zonaLibre: () => ({ x: PINBALL_FREE_ZONE.x, y: PINBALL_FREE_ZONE.y }),
      carrilesPos: () => PINBALL_LANES_POS.map((p) => ({ x: p.x, y: p.y })),
      drenajePos: () => ({ x: PINBALL_DRAIN_POS.x, y: PINBALL_DRAIN_POS.y }),
      colocarBola: (x: number, y: number, vx: number, vy: number) => {
        this.bola.x = Number.isFinite(x) ? x : PINBALL_FREE_ZONE.x;
        this.bola.y = Number.isFinite(y) ? y : PINBALL_FREE_ZONE.y;
        this.bola.vx = Number.isFinite(vx) ? vx : 0;
        this.bola.vy = Number.isFinite(vy) ? vy : 0;
        this.gateClosed = this.bola.x < PINBALL_LANE_WALL_X - this.bola.r;
        if (!this.isBallInShooterLane()) {
          this.carga = 0;
        }
        if (this.fase === 'lanzamiento' || this.fase === 'jugando') {
          this.fase = 'jugando';
        }
        // Si esta en 'tilt', conserva 'tilt'
      }
    };
  }

  public render(ctx: CanvasRenderingContext2D, opts: RenderOptions): void {
    // Fondo espacial 16-bit
    ctx.fillStyle = '#080c18';
    ctx.fillRect(0, 0, 800, 600);

    // Paneles laterales decorativos con telemetria
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(20, 56, 174, 520);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 56, 174, 520);

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(606, 56, 174, 520);
    ctx.strokeRect(606, 56, 174, 520);

    // Info lateral izquierda
    ctx.font = 'bold 13px "Courier New", ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#22d3ee';
    ctx.fillText('SONDA ASTRAL', 34, 86);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(`MULT: x${this.multiplicador}`, 34, 118);
    ctx.fillText(`BOLAS: ${this.bolas}`, 34, 144);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('A-B-C => x2', 34, 182);
    ctx.fillText('BUMPER +100', 34, 204);
    ctx.fillText('RAMPA  +150', 34, 226);
    ctx.fillText('SLING   +25', 34, 248);

    // Medidor lateral derecho del embolo
    ctx.fillStyle = '#22d3ee';
    ctx.fillText('ÉMBOLO', 622, 86);
    ctx.strokeStyle = '#334155';
    ctx.strokeRect(622, 102, 28, 160);
    const fillH = Math.round(156 * this.carga);
    ctx.fillStyle = this.carga > 0.75 ? '#fb7185' : '#facc15';
    ctx.fillRect(624, 260 - fillH, 24, fillH);

    // Superficie de la mesa
    const deckGrad = ctx.createLinearGradient(210, 28, 590, 585);
    deckGrad.addColorStop(0, '#0f172a');
    deckGrad.addColorStop(0.5, '#172554');
    deckGrad.addColorStop(1, '#0b1120');
    ctx.fillStyle = deckGrad;
    ctx.fillRect(210, 28, 380, 557);

    // Etiqueta rampa izquierda
    ctx.save();
    ctx.fillStyle = 'rgba(129, 140, 248, 0.16)';
    ctx.fillRect(212, 122, 42, 210);
    ctx.fillStyle = '#818cf8';
    ctx.font = 'bold 11px "Courier New", ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('WARP', 233, 154);
    ctx.restore();

    // Carriles superiores A, B, C
    const labels = ['A', 'B', 'C'];
    for (let i = 0; i < PINBALL_LANES_POS.length; i++) {
      const lane = PINBALL_LANES_POS[i];
      if (!lane) continue;
      const lit = this.carriles[i];
      ctx.fillStyle = lit ? '#22d3ee' : '#1e293b';
      ctx.beginPath();
      ctx.arc(lane.x, lane.y, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = lit ? '#f8fafc' : '#475569';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = lit ? '#0b1020' : '#f8fafc';
      ctx.font = 'bold 12px "Courier New", ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(labels[i] ?? '', lane.x, lane.y);
    }

    // Paredes y slingshots
    for (const seg of PINBALL_STATIC_SEGMENTS) {
      ctx.strokeStyle =
        seg.tag === 'slingshot' ? '#e879f9' : seg.tag === 'ramp' ? '#818cf8' : '#38bdf8';
      ctx.lineWidth = seg.tag === 'slingshot' ? 4 : 3;
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();
    }

    // Resorte visual del embolo
    const springTop = 524 + Math.round(this.carga * 28);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(570, springTop);
    ctx.lineTo(570, 558);
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.fillRect(558, springTop - 4, 24, 6);

    // 3 Bumpers
    const bumperColors = ['#fb7185', '#38bdf8', '#facc15'];
    for (let i = 0; i < PINBALL_BUMPERS.length; i++) {
      const b = PINBALL_BUMPERS[i];
      if (!b) continue;
      const flashing = (this.bumperFlashes[i] ?? 0) > 0;
      ctx.fillStyle = flashing ? '#ffffff' : (bumperColors[i] ?? '#fb7185');
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#0b1020';
      ctx.font = 'bold 11px "Courier New", ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('100', b.x, b.y);
    }

    // Diana Reactor Core (solo si mejora activa)
    if (this.modoMision && this.missionTargetActive) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(380, 310, 16, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Flippers
    this.drawFlipper(ctx, this.flippers.izq);
    this.drawFlipper(ctx, this.flippers.der);

    // Bola cromada
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(this.bola.x, this.bola.y, this.bola.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(this.bola.x - 3, this.bola.y - 3, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // HUD superior
    drawHudBar(
      ctx,
      `PUNTOS ${this.puntaje}  REC ${opts.record}`,
      `PINBALL · x${this.multiplicador}`,
      `BOLAS ${this.bolas}`
    );

    if (this.tilt) {
      drawCenterBanner(ctx, '¡TILT!', 'Flippers y puntaje bloqueados temporalmente', '#fb7185');
    } else if (this.fase === 'pausa') {
      drawCenterBanner(ctx, 'PAUSA', 'Pulsa Pausa para continuar o ESC para Menú', '#facc15');
    } else if (this.fase === 'fin') {
      drawCenterBanner(
        ctx,
        'FIN DE PARTIDA',
        `Puntaje: ${this.puntaje} · Pulsa Reiniciar o Menú`,
        '#fb7185'
      );
    }

    drawCrtScanlines(ctx, opts.reducirMovimiento);
  }

  private drawFlipper(ctx: CanvasRenderingContext2D, f: FlipperState): void {
    const tipX = f.pivotX + Math.cos(f.angle) * f.length;
    const tipY = f.pivotY + Math.sin(f.angle) * f.length;
    ctx.save();
    ctx.strokeStyle = this.tilt ? '#64748b' : '#22d3ee';
    ctx.lineWidth = f.radius * 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(f.pivotX, f.pivotY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(f.pivotX, f.pivotY, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
