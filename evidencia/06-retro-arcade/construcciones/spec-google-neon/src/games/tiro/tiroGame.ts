import type { AudioSynth } from '../../core/audio.js';
import type { SeededRNG } from '../../core/rng.js';
import {
  drawBrumaOwl,
  drawCenterBanner,
  drawClockworkDuck,
  drawCrtScanlines,
  drawHudBar
} from '../../core/sprites.js';
import type {
  EstadoPato,
  EstadoTiro,
  FaseTiro,
  InputSnapshot,
  JuegoModulo,
  RenderOptions,
  TiroAPI
} from '../../types.js';

interface InternalDuck {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  vivo: boolean;
  estado: EstadoPato;
  turnTimer: number;
  golden: boolean;
}

export function umbralForLevel(nivel: number): number {
  if (nivel <= 1) return 6;
  if (nivel === 2) return 7;
  if (nivel === 3) return 8;
  return 9;
}

export function waveDurationForLevel(nivel: number): number {
  return Math.max(5, Math.min(15, 10 - Math.max(0, nivel - 1) * 0.75));
}

const INTRO_TICKS = 72;
const SPAWN_TICKS = 10;
const MIN_HIT_FALL_TICKS = 12;
const RETRIEVE_TICKS = 26;
const FLY_AWAY_TICKS = 24;
const SHRUG_TICKS = 26;
const NEXT_WAVE_TICKS = 10;
const LEVEL_RESULT_TICKS = 36;
const NEXT_LEVEL_TICKS = 28;
const DUCKS_PER_LEVEL = 10;
const BULLETS_PER_WAVE = 3;
const HITBOX_HALF_W = 24;
const HITBOX_HALF_H = 20;

export class TiroGame implements JuegoModulo {
  public readonly id = 'tiro' as const;
  public modoRafagaDorada = false;

  private readonly audio: AudioSynth;
  private readonly rng: SeededRNG;
  private readonly onScoreChange: (score: number) => void;

  private fase: FaseTiro = 'INTRO_COMPANION';
  private phaseTimer = 0;
  private nivel = 1;
  private umbral = 6;
  private patosNivel = 0;
  private aciertos = 0;
  private balas = BULLETS_PER_WAVE;
  private tiempoRestante = 10;
  private puntaje = 0;
  private destelloTicks = 0;
  private lastShotX = 400;
  private lastShotY = 260;
  private reticleFlashTicks = 0;
  private patos: InternalDuck[] = [];
  private nextDuckId = 1;
  private shotQueue: { x: number; y: number }[] = [];
  private waveHits = 0;
  private pendingFlyAwayAfterRetrieve = false;
  private pausado = false;
  private localTick = 0;
  private pointerX = 400;
  private pointerY = 260;
  private destroyed = false;

  constructor(audio: AudioSynth, rng: SeededRNG, onScoreChange: (score: number) => void) {
    this.audio = audio;
    this.rng = rng;
    this.onScoreChange = onScoreChange;
    this.reset();
  }

  public reset(): void {
    this.fase = 'INTRO_COMPANION';
    this.phaseTimer = 0;
    this.nivel = 1;
    this.umbral = umbralForLevel(1);
    this.patosNivel = 0;
    this.aciertos = 0;
    this.balas = BULLETS_PER_WAVE;
    this.tiempoRestante = waveDurationForLevel(1);
    this.puntaje = 0;
    this.destelloTicks = 0;
    this.lastShotX = 400;
    this.lastShotY = 260;
    this.reticleFlashTicks = 0;
    this.patos = [];
    this.nextDuckId = 1;
    this.shotQueue = [];
    this.waveHits = 0;
    this.pendingFlyAwayAfterRetrieve = false;
    this.pausado = false;
    this.localTick = 0;
  }

  public destroy(): void {
    this.destroyed = true;
    this.shotQueue = [];
  }

  public getScore(): number {
    return this.puntaje;
  }

  public isPointerHidden(): boolean {
    return !this.pausado && this.fase === 'FLYING';
  }

  public togglePause(): void {
    if (this.fase === 'GAME_OVER') return;
    this.pausado = !this.pausado;
    if (this.pausado) {
      this.audio.stopAllActiveNodes();
    }
  }

  public pauseFromBlur(): void {
    if (this.fase === 'GAME_OVER') return;
    this.pausado = true;
    this.audio.stopAllActiveNodes();
  }

  public onCanvasPointerDown(lx: number, ly: number, _isTouch: boolean): void {
    if (this.destroyed || this.pausado) return;
    this.pointerX = lx;
    this.pointerY = ly;
    this.enqueueShot(lx, ly);
  }

  public onCanvasPointerMove(lx: number, ly: number): void {
    this.pointerX = lx;
    this.pointerY = ly;
  }

  private enqueueShot(x: number, y: number): void {
    if (this.destroyed || this.pausado) return;
    const cx = Number.isFinite(x) ? Math.max(0, Math.min(800, x)) : 400;
    const cy = Number.isFinite(y) ? Math.max(0, Math.min(600, y)) : 300;
    this.shotQueue.push({ x: cx, y: cy });
  }

  private addScore(delta: number): void {
    if (delta <= 0) return;
    this.puntaje += delta;
    this.onScoreChange(this.puntaje);
  }

  public updateTick(_input: InputSnapshot): void {
    if (this.destroyed || this.pausado) return;

    this.localTick += 1;
    if (this.reticleFlashTicks > 0) this.reticleFlashTicks -= 1;

    // El destello dura exactamente 2 ticks logicos independientemente de los cambios de fase
    if (this.destelloTicks > 0) {
      this.destelloTicks -= 1;
    }

    if (this.fase === 'GAME_OVER') {
      this.shotQueue.length = 0;
      return;
    }

    if (this.fase === 'INTRO_COMPANION') {
      this.shotQueue.length = 0;
      this.phaseTimer += 1;
      if (this.phaseTimer >= INTRO_TICKS) {
        this.enterPhase('SPAWN');
      }
      return;
    }

    if (this.fase === 'SPAWN') {
      this.shotQueue.length = 0;
      if (this.phaseTimer === 0) {
        this.spawnWave();
      }
      this.phaseTimer += 1;
      if (this.phaseTimer >= SPAWN_TICKS) {
        this.enterPhase('FLYING');
      }
      return;
    }

    if (this.fase === 'FLYING') {
      // Resolver disparo encolado al inicio del tick antes de mover patos
      const shot = this.shotQueue.shift();
      if (shot && this.balas > 0) {
        this.resolveShot(shot.x, shot.y);
      }

      // Actualizar tiempo de vuelo solo en FLYING
      this.tiempoRestante = Math.max(0, this.tiempoRestante - 1 / 60);

      // Mover patos
      const wind = this.modoRafagaDorada ? Math.sin(this.localTick * 0.05) * 0.25 : 0;
      for (const p of this.patos) {
        if (p.estado === 'volando') {
          p.turnTimer -= 1;
          if (p.turnTimer <= 0) {
            p.turnTimer = this.rng.int(45, 70);
            const speed = Math.hypot(p.vx, p.vy) || 2.8;
            const angle = this.rng.range(-Math.PI, Math.PI);
            p.vx = Math.cos(angle) * speed;
            p.vy = Math.sin(angle) * speed;
            if (Math.abs(p.vx) < 0.9) p.vx = (p.vx >= 0 ? 1 : -1) * 1.1;
          }
          p.x += p.vx + wind;
          p.y += p.vy;

          if (p.x < 42) {
            p.x = 42;
            p.vx = Math.abs(p.vx);
          } else if (p.x > 758) {
            p.x = 758;
            p.vx = -Math.abs(p.vx);
          }
          if (p.y < 54) {
            p.y = 54;
            p.vy = Math.abs(p.vy);
          } else if (p.y > 432) {
            p.y = 432;
            p.vy = -Math.abs(p.vy);
          }
        } else if (p.estado === 'cayendo') {
          p.y += 5.5;
          if (p.y >= 452) {
            p.y = 452;
            p.estado = 'fuera';
          }
        }
      }

      // Evaluar cierre de oleada
      const survivors = this.patos.filter((p) => p.vivo);
      if (survivors.length === 0) {
        this.pendingFlyAwayAfterRetrieve = false;
        this.shotQueue.length = 0;
        this.enterPhase('HIT_FALL');
      } else if (this.balas <= 0 || this.tiempoRestante <= 0) {
        this.shotQueue.length = 0;
        if (this.waveHits > 0) {
          this.pendingFlyAwayAfterRetrieve = true;
          this.enterPhase('HIT_FALL');
        } else {
          this.markSurvivorsFleeing();
          this.enterPhase('FLY_AWAY');
        }
      }
      return;
    }

    // Fases no interactivas: descartar disparos
    this.shotQueue.length = 0;

    if (this.fase === 'HIT_FALL') {
      this.phaseTimer += 1;
      let anyFalling = false;
      for (const p of this.patos) {
        if (p.estado === 'cayendo') {
          p.y += 5.5;
          if (p.y >= 452) {
            p.y = 452;
            p.estado = 'fuera';
          } else {
            anyFalling = true;
          }
        }
      }
      if (!anyFalling && this.phaseTimer >= MIN_HIT_FALL_TICKS) {
        this.audio.playBrumaRetrieve();
        this.enterPhase('COMPANION_RETRIEVE');
      }
      return;
    }

    if (this.fase === 'COMPANION_RETRIEVE') {
      this.phaseTimer += 1;
      if (this.phaseTimer >= RETRIEVE_TICKS) {
        if (this.pendingFlyAwayAfterRetrieve) {
          this.pendingFlyAwayAfterRetrieve = false;
          this.markSurvivorsFleeing();
          this.enterPhase('FLY_AWAY');
        } else {
          this.enterPhase('NEXT_WAVE');
        }
      }
      return;
    }

    if (this.fase === 'FLY_AWAY') {
      this.phaseTimer += 1;
      for (const p of this.patos) {
        if (p.estado === 'huyendo') {
          p.y -= 7.2;
          if (p.y < -20) {
            p.estado = 'fuera';
          }
        }
      }
      if (this.phaseTimer >= FLY_AWAY_TICKS) {
        for (const p of this.patos) {
          if (p.estado === 'huyendo') p.estado = 'fuera';
        }
        this.audio.playBrumaShrug();
        this.enterPhase('COMPANION_SHRUG');
      }
      return;
    }

    if (this.fase === 'COMPANION_SHRUG') {
      this.phaseTimer += 1;
      if (this.phaseTimer >= SHRUG_TICKS) {
        this.enterPhase('NEXT_WAVE');
      }
      return;
    }

    if (this.fase === 'NEXT_WAVE') {
      this.phaseTimer += 1;
      if (this.phaseTimer >= NEXT_WAVE_TICKS) {
        if (this.patosNivel < DUCKS_PER_LEVEL) {
          this.enterPhase('SPAWN');
        } else {
          if (this.aciertos === DUCKS_PER_LEVEL) {
            this.addScore(500);
            this.audio.playBonus();
          }
          this.enterPhase('LEVEL_RESULT');
        }
      }
      return;
    }

    if (this.fase === 'LEVEL_RESULT') {
      this.phaseTimer += 1;
      if (this.phaseTimer >= LEVEL_RESULT_TICKS) {
        if (this.aciertos >= this.umbral) {
          this.audio.playBonus();
          this.enterPhase('NEXT_LEVEL');
        } else {
          this.audio.playFall();
          this.enterPhase('GAME_OVER');
        }
      }
      return;
    }

    if (this.fase === 'NEXT_LEVEL') {
      this.phaseTimer += 1;
      if (this.phaseTimer >= NEXT_LEVEL_TICKS) {
        this.nivel += 1;
        this.umbral = umbralForLevel(this.nivel);
        this.patosNivel = 0;
        this.aciertos = 0;
        this.enterPhase('SPAWN');
      }
    }
  }

  private enterPhase(next: FaseTiro): void {
    this.fase = next;
    this.phaseTimer = 0;
  }

  private markSurvivorsFleeing(): void {
    for (const p of this.patos) {
      if (p.vivo) {
        p.estado = 'huyendo';
      }
    }
  }

  private spawnWave(): void {
    const remaining = DUCKS_PER_LEVEL - this.patosNivel;
    const count = remaining <= 1 ? 1 : this.rng.next() < 0.45 ? 1 : 2;
    this.balas = BULLETS_PER_WAVE;
    this.tiempoRestante = waveDurationForLevel(this.nivel);
    this.waveHits = 0;
    this.pendingFlyAwayAfterRetrieve = false;
    this.patos = [];

    const speed = 2.6 + Math.max(0, this.nivel - 1) * 0.35;
    for (let i = 0; i < count; i++) {
      const startX = count === 1 ? this.rng.range(180, 620) : i === 0 ? this.rng.range(140, 340) : this.rng.range(460, 660);
      const angle = this.rng.range(-Math.PI * 0.82, -Math.PI * 0.18);
      this.patos.push({
        id: this.nextDuckId++,
        x: startX,
        y: 410,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        vivo: true,
        estado: 'volando',
        turnTimer: this.rng.int(45, 70),
        golden: this.modoRafagaDorada && i === 0
      });
    }
    this.patosNivel += count;
  }

  private resolveShot(x: number, y: number): void {
    const wasFirstShot = this.balas === BULLETS_PER_WAVE;
    this.balas = Math.max(0, this.balas - 1);
    this.destelloTicks = 2;
    this.lastShotX = x;
    this.lastShotY = y;
    this.reticleFlashTicks = 18;
    this.audio.playShot();

    let bestIdx = -1;
    let bestDistSq = Infinity;
    for (let i = 0; i < this.patos.length; i++) {
      const p = this.patos[i];
      if (!p || !p.vivo || p.estado !== 'volando') continue;
      const dx = Math.abs(x - p.x);
      const dy = Math.abs(y - p.y);
      if (dx <= HITBOX_HALF_W && dy <= HITBOX_HALF_H) {
        const dSq = dx * dx + dy * dy;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = i;
        }
      }
    }

    if (bestIdx >= 0) {
      const hitDuck = this.patos[bestIdx]!;
      hitDuck.vivo = false;
      hitDuck.estado = 'cayendo';
      hitDuck.vx = 0;
      hitDuck.vy = 5.5;
      this.aciertos += 1;
      this.waveHits += 1;
      const bonus = this.modoRafagaDorada && wasFirstShot ? 50 : 0;
      this.addScore(100 + bonus);
      this.audio.playPop(0);
    }
  }

  public getPublicAPI(): TiroAPI {
    return {
      estado: (): EstadoTiro => ({
        fase: this.fase,
        nivel: this.nivel,
        umbral: this.umbral,
        patosNivel: this.patosNivel,
        aciertos: this.aciertos,
        balas: this.balas,
        tiempoRestante: Number(this.tiempoRestante.toFixed(3)),
        puntaje: this.puntaje,
        destello: this.destelloTicks > 0,
        patos: this.patos.map((p) => ({
          id: p.id,
          x: p.x,
          y: p.y,
          vivo: p.vivo,
          estado: p.estado
        }))
      }),
      disparar: (x: number, y: number) => this.enqueueShot(x, y)
    };
  }

  public render(ctx: CanvasRenderingContext2D, opts: RenderOptions): void {
    // Cielo crepuscular violeta-cobre-ambar
    const sky = ctx.createLinearGradient(0, 42, 0, 465);
    sky.addColorStop(0, '#1e1b4b');
    sky.addColorStop(0.55, '#9a3412');
    sky.addColorStop(1, '#f59e0b');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 800, 600);

    // Sol crepuscular estilizado
    ctx.fillStyle = 'rgba(254, 240, 138, 0.28)';
    ctx.beginPath();
    ctx.arc(640, 220, 74, 0, Math.PI * 2);
    ctx.fill();

    // Colinas en silueta
    ctx.fillStyle = '#312e81';
    ctx.beginPath();
    ctx.moveTo(0, 465);
    ctx.quadraticCurveTo(180, 360, 380, 445);
    ctx.quadraticCurveTo(600, 340, 800, 455);
    ctx.lineTo(800, 600);
    ctx.lineTo(0, 600);
    ctx.closePath();
    ctx.fill();

    // Patos mecanicos
    for (const p of this.patos) {
      drawClockworkDuck(ctx, p.x, p.y, p.vx, p.estado, this.localTick, p.golden);
    }

    // Companero Bruma (buho mecanico de laton)
    if (this.fase === 'INTRO_COMPANION') {
      let by = 428;
      let pose: 'glide' | 'lookLeft' | 'lookRight' = 'glide';
      if (this.phaseTimer < 24) {
        by = 290 + (this.phaseTimer / 24) * 138;
        pose = 'glide';
      } else if (this.phaseTimer < 36) {
        pose = 'lookLeft';
      } else if (this.phaseTimer < 48) {
        pose = 'lookRight';
      } else {
        by = 428 + ((this.phaseTimer - 48) / 24) * 76;
        pose = 'glide';
      }
      drawBrumaOwl(ctx, 400, by, pose, this.localTick);
    } else if (this.fase === 'COMPANION_RETRIEVE') {
      drawBrumaOwl(ctx, 400, 442, 'retrieve', this.localTick);
    } else if (this.fase === 'COMPANION_SHRUG') {
      drawBrumaOwl(ctx, 400, 444, 'shrug', this.localTick);
    }

    // Seto frontal de bronce y follaje oscuro
    ctx.fillStyle = '#14532d';
    ctx.fillRect(0, 458, 800, 142);
    ctx.fillStyle = '#166534';
    for (let x = 20; x < 800; x += 64) {
      ctx.beginPath();
      ctx.arc(x, 464, 34, Math.PI, 0);
      ctx.fill();
    }
    ctx.strokeStyle = '#ca8a04';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 464);
    ctx.lineTo(800, 464);
    ctx.stroke();

    // Panel inferior de municion y progreso de 10 patos
    ctx.fillStyle = '#0b1020';
    ctx.fillRect(24, 514, 752, 68);
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 514, 752, 68);

    // Balas restantes (3)
    ctx.font = 'bold 14px "Courier New", ui-monospace, monospace';
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'left';
    ctx.fillText('BALAS', 44, 536);
    for (let i = 0; i < BULLETS_PER_WAVE; i++) {
      ctx.fillStyle = i < this.balas ? '#facc15' : '#334155';
      ctx.fillRect(44 + i * 24, 548, 14, 22);
    }

    // Progreso de 10 patos
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(`OBJETIVO ${this.aciertos}/${this.umbral} (PATOS ${this.patosNivel}/10)`, 210, 536);
    for (let i = 0; i < DUCKS_PER_LEVEL; i++) {
      const filled = i < this.aciertos;
      const seen = i < this.patosNivel;
      ctx.fillStyle = filled ? '#10b981' : seen ? '#fb7185' : '#334155';
      ctx.fillRect(210 + i * 32, 548, 22, 18);
    }

    // Temporizador
    ctx.textAlign = 'right';
    ctx.fillStyle = this.tiempoRestante < 3 ? '#fb7185' : '#22d3ee';
    ctx.fillText(`TIEMPO ${this.tiempoRestante.toFixed(1)}s`, 756, 552);

    // Destello de disparo de 2 ticks exactos
    if (this.destelloTicks > 0) {
      if (!opts.reducirDestellos) {
        // Destello normal: ilumina >50% del canvas (100%)
        ctx.fillStyle = 'rgba(255, 250, 235, 0.85)';
        ctx.fillRect(0, 0, 800, 600);
      } else {
        // Modo reducir destellos: feedback local sin flash full-screen
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.9)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(this.lastShotX, this.lastShotY, 16, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.7)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(this.lastShotX, this.lastShotY, 28, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Mira retro del puntero
    if (this.fase === 'FLYING' || this.reticleFlashTicks > 0) {
      const rx = this.reticleFlashTicks > 0 ? this.lastShotX : this.pointerX;
      const ry = this.reticleFlashTicks > 0 ? this.lastShotY : this.pointerY;
      ctx.save();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rx, ry, 14, 0, Math.PI * 2);
      ctx.moveTo(rx - 20, ry);
      ctx.lineTo(rx - 7, ry);
      ctx.moveTo(rx + 7, ry);
      ctx.lineTo(rx + 20, ry);
      ctx.moveTo(rx, ry - 20);
      ctx.lineTo(rx, ry - 7);
      ctx.moveTo(rx, ry + 7);
      ctx.lineTo(rx, ry + 20);
      ctx.stroke();
      ctx.restore();
    }

    // HUD superior
    drawHudBar(
      ctx,
      `PUNTOS ${this.puntaje}  REC ${opts.record}`,
      `GALERÍA ALADA · NIVEL ${this.nivel}`,
      `META ${this.umbral}/10`
    );

    // Carteles de estado
    if (this.pausado) {
      drawCenterBanner(ctx, 'PAUSA', 'Pulsa Pausa para continuar o ESC para Menú', '#facc15');
    } else if (this.fase === 'INTRO_COMPANION') {
      drawCenterBanner(
        ctx,
        `NIVEL ${this.nivel}`,
        `Bruma prepara la galería · Meta: ${this.umbral}/10 aciertos`,
        '#22d3ee'
      );
    } else if (this.fase === 'FLY_AWAY') {
      drawCenterBanner(ctx, 'FLY AWAY', 'Los autómatas escapan del horizonte', '#fb7185');
    } else if (this.fase === 'LEVEL_RESULT') {
      const ok = this.aciertos >= this.umbral;
      drawCenterBanner(
        ctx,
        ok ? '¡NIVEL SUPERADO!' : 'META NO ALCANZADA',
        `Aciertos: ${this.aciertos}/${DUCKS_PER_LEVEL} (Requerido: ${this.umbral})`,
        ok ? '#10b981' : '#fb7185'
      );
    } else if (this.fase === 'NEXT_LEVEL') {
      drawCenterBanner(
        ctx,
        `SIGUIENTE NIVEL ${this.nivel + 1}`,
        `Nueva meta: ${umbralForLevel(this.nivel + 1)}/10 aciertos`,
        '#facc15'
      );
    } else if (this.fase === 'GAME_OVER') {
      drawCenterBanner(
        ctx,
        'FIN DE PARTIDA',
        `Puntaje: ${this.puntaje} · Pulsa Reiniciar o Menú`,
        '#fb7185'
      );
    }

    drawCrtScanlines(ctx, opts.reducirMovimiento);
  }
}
