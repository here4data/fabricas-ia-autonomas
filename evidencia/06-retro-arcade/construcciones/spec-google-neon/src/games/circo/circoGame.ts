import type { AudioSynth } from '../../core/audio.js';
import type { SeededRNG } from '../../core/rng.js';
import {
  drawAcrobata16x16,
  drawCenterBanner,
  drawCrtScanlines,
  drawHudBar,
  LUMEN_PALETTE,
  VESPER_PALETTE
} from '../../core/sprites.js';
import type {
  AcrobataEstado,
  CircoAPI,
  EstadoCirco,
  FaseCirco,
  FilaGlobosEstado,
  InputSnapshot,
  JuegoModulo,
  RenderOptions
} from '../../types.js';
import {
  CIRCO_BOARD_SURFACE_Y,
  CIRCO_FLOOR_Y,
  CIRCO_HALF_ARM,
  CIRCO_PIVOTE_Y,
  CIRCO_ROW_DIRS,
  CIRCO_ROW_POINTS,
  CIRCO_ROW_Y,
  CIRCO_WAIT_Y,
  clampPivotX,
  computeNormalizedDistance,
  getFreeArmBounds,
  getWaitingAcrobatX,
  gravityForLevel,
  impulso,
  rowSpeedForLevel
} from './physics.js';

const BALLOONS_PER_ROW = 10;
const BALLOON_RADIUS = 13;
const BALLOON_HIT_DIST = 19;
const MAX_LIVES = 9;
const INITIAL_LIVES = 5;
const FLIP_COOLDOWN_TICKS = 3;
const TRANSITION_TICKS = 18;

export class CircoGame implements JuegoModulo {
  public readonly id = 'circo' as const;
  public modoEstelar = false;

  private readonly audio: AudioSynth;
  private readonly rng: SeededRNG;
  private readonly onScoreChange: (score: number) => void;

  private fase: FaseCirco = 'jugando';
  private fasePrevia: FaseCirco = 'jugando';
  private puntaje = 0;
  private vidas = INITIAL_LIVES;
  private nivel = 1;
  private pivoteX = 400;
  private orientacion: 'izq' | 'der' = 'izq';
  private flipCooldown = 0;
  private flipFeedbackTicks = 0;
  private transitionTicks = 0;
  private pendingRespawnRows = new Set<number>();
  private clearedRowsInLevel = new Set<number>();
  private acrobatas: [AcrobataEstado, AcrobataEstado] = [
    { x: 364, y: 250, vx: 0, vy: 0, enVuelo: true },
    { x: 436, y: CIRCO_WAIT_Y, vx: 0, vy: 0, enVuelo: false }
  ];
  private filas: FilaGlobosEstado[] = [];
  private starRingX = 400;
  private starRingDir: -1 | 1 = 1;
  private starBuffTicks = 0;
  private localTick = 0;
  private pointerTargetX: number | null = null;
  private destroyed = false;

  constructor(audio: AudioSynth, rng: SeededRNG, onScoreChange: (score: number) => void) {
    this.audio = audio;
    this.rng = rng;
    this.onScoreChange = onScoreChange;
    this.reset();
  }

  public reset(): void {
    this.fase = 'jugando';
    this.fasePrevia = 'jugando';
    this.puntaje = 0;
    this.vidas = INITIAL_LIVES;
    this.nivel = 1;
    this.pivoteX = 400;
    this.orientacion = 'izq';
    this.flipCooldown = 0;
    this.flipFeedbackTicks = 0;
    this.transitionTicks = 0;
    this.pendingRespawnRows.clear();
    this.clearedRowsInLevel.clear();
    this.starRingX = 400;
    this.starRingDir = 1;
    this.starBuffTicks = 0;
    this.localTick = 0;
    this.pointerTargetX = null;

    this.acrobatas = [
      { x: 364, y: 250, vx: 0, vy: 0, enVuelo: true },
      { x: getWaitingAcrobatX(this.pivoteX, this.orientacion), y: CIRCO_WAIT_Y, vx: 0, vy: 0, enVuelo: false }
    ];
    this.filas = [0, 1, 2].map((idx) => this.createRow(idx));
  }

  private createRow(rowIdx: number): FilaGlobosEstado {
    const puntos = CIRCO_ROW_POINTS[rowIdx] ?? 2;
    const direccion = CIRCO_ROW_DIRS[rowIdx] ?? 1;
    const globos = [];
    for (let i = 0; i < BALLOONS_PER_ROW; i++) {
      globos.push({
        x: 42 + i * 78,
        vivo: true
      });
    }
    return { puntos, direccion, globos };
  }

  public destroy(): void {
    this.destroyed = true;
    this.pointerTargetX = null;
  }

  public getScore(): number {
    return this.puntaje;
  }

  public isPointerHidden(): boolean {
    return false;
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
    this.pointerTargetX = null;
    this.audio.stopAllActiveNodes();
  }

  public onCanvasPointerDown(lx: number, _ly: number, isTouch: boolean): void {
    if (this.destroyed || this.fase !== 'jugando') return;
    this.pivoteX = clampPivotX(lx);
    this.pointerTargetX = this.pivoteX;
    this.syncWaitingAcrobat();
    if (!isTouch) {
      this.flipOrientation();
    }
  }

  public onCanvasPointerMove(lx: number, _ly: number): void {
    if (this.destroyed || this.fase !== 'jugando') return;
    this.pointerTargetX = clampPivotX(lx);
  }

  private flipOrientation(): void {
    if (this.flipCooldown > 0 || this.fase !== 'jugando') return;
    this.orientacion = this.orientacion === 'izq' ? 'der' : 'izq';
    this.flipCooldown = FLIP_COOLDOWN_TICKS;
    this.flipFeedbackTicks = 8;
    this.syncWaitingAcrobat();
    this.audio.playUiClick();
  }

  private syncWaitingAcrobat(): void {
    const waiting = this.acrobatas.find((a) => !a.enVuelo);
    if (waiting) {
      waiting.x = getWaitingAcrobatX(this.pivoteX, this.orientacion);
      waiting.y = CIRCO_WAIT_Y;
      waiting.vx = 0;
      waiting.vy = 0;
    }
  }

  private addScore(delta: number): void {
    if (delta <= 0) return;
    this.puntaje += delta;
    this.onScoreChange(this.puntaje);
  }

  public updateTick(input: InputSnapshot): void {
    if (this.destroyed || this.fase === 'pausa' || this.fase === 'fin') return;

    this.localTick += 1;
    if (this.flipCooldown > 0) this.flipCooldown -= 1;
    if (this.flipFeedbackTicks > 0) this.flipFeedbackTicks -= 1;
    if (this.starBuffTicks > 0) this.starBuffTicks -= 1;

    // Movimiento del balancin
    const moveSpeed = 7.5;
    const movingLeft = input.isActive('left');
    const movingRight = input.isActive('right');
    if (movingLeft && !movingRight) {
      this.pointerTargetX = null;
      this.pivoteX = clampPivotX(this.pivoteX - moveSpeed);
    } else if (movingRight && !movingLeft) {
      this.pointerTargetX = null;
      this.pivoteX = clampPivotX(this.pivoteX + moveSpeed);
    } else if (this.pointerTargetX !== null) {
      this.pivoteX = clampPivotX(this.pointerTargetX);
    }

    if (input.wasJustPressed('action')) {
      this.flipOrientation();
    }

    this.syncWaitingAcrobat();

    // Fase de transicion segura: congela caida y repone filas al finalizar
    if (this.fase === 'transicion') {
      this.transitionTicks -= 1;
      if (this.transitionTicks <= 0) {
        for (const rowIdx of this.pendingRespawnRows) {
          this.filas[rowIdx] = this.createRow(rowIdx);
        }
        this.pendingRespawnRows.clear();
        if (this.clearedRowsInLevel.size >= 3) {
          this.nivel += 1;
          this.clearedRowsInLevel.clear();
        }
        // Evitar puntos retroactivos sobre la fila recien repuesta (PRD §5.2 #5)
        const flying = this.acrobatas.find((a) => a.enVuelo);
        if (flying && flying.y < 235) {
          flying.y = 235;
          flying.vy = Math.max(flying.vy, 1.5);
        }
        this.fase = 'jugando';
      }
      return;
    }

    // Mover filas de globos
    for (let r = 0; r < this.filas.length; r++) {
      const fila = this.filas[r];
      if (!fila) continue;
      const speed = rowSpeedForLevel(r, this.nivel);
      for (const g of fila.globos) {
        g.x += fila.direccion * speed;
        if (g.x > 774) g.x = 26 + (g.x - 774);
        if (g.x < 26) g.x = 774 - (26 - g.x);
      }
    }

    // Mejora creativa reversible: Aro de Sincronia Estelar
    if (this.modoEstelar) {
      this.starRingX += this.starRingDir * 1.8;
      if (this.starRingX > 680) this.starRingDir = -1;
      if (this.starRingX < 120) this.starRingDir = 1;
    }

    // Actualizar acrobata en vuelo
    const flyingIdx = this.acrobatas.findIndex((a) => a.enVuelo);
    const waitingIdx = flyingIdx === 0 ? 1 : 0;
    const flying = this.acrobatas[flyingIdx];
    const waiting = this.acrobatas[waitingIdx];
    if (!flying || !waiting) return;

    const prevY = flying.y;
    const g = gravityForLevel(this.nivel);
    flying.vy += g;
    flying.x += flying.vx;
    flying.y += flying.vy;

    // Rebote lateral en paredes
    if (flying.x < 16) {
      flying.x = 16;
      flying.vx = Math.abs(flying.vx);
    } else if (flying.x > 784) {
      flying.x = 784;
      flying.vx = -Math.abs(flying.vx);
    }

    // Rebote techo
    if (flying.y < 52) {
      flying.y = 52;
      flying.vy = Math.abs(flying.vy) * 0.6;
    }

    // Colision con aro estelar (solo si modoEstelar activo)
    if (this.modoEstelar && this.starBuffTicks === 0) {
      const dx = flying.x - this.starRingX;
      const dy = flying.y - 310;
      if (dx * dx + dy * dy <= 28 * 28) {
        this.starBuffTicks = 240;
        this.addScore(15);
        this.audio.playBonus();
      }
    }

    // Colision discreta con globos (un globo puntua una sola vez y conserva su indice)
    for (let r = 0; r < this.filas.length; r++) {
      const fila = this.filas[r];
      const ry = CIRCO_ROW_Y[r];
      if (!fila || ry === undefined) continue;
      for (const globo of fila.globos) {
        if (!globo.vivo) continue;
        const dx = flying.x - globo.x;
        const dy = flying.y - ry;
        if (dx * dx + dy * dy <= BALLOON_HIT_DIST * BALLOON_HIT_DIST) {
          globo.vivo = false;
          this.addScore(fila.puntos);
          this.audio.playPop(r);
          this.checkRowCleared(r);
          break;
        }
      }
    }

    if (this.fase !== 'jugando') return;

    // Deteccion de recepcion valida en extremo libre
    const extraTol = this.modoEstelar && this.starBuffTicks > 0 ? 16 : 10;
    const arm = getFreeArmBounds(this.pivoteX, this.orientacion);
    const crossedBoard =
      flying.vy > 0 &&
      ((prevY <= CIRCO_BOARD_SURFACE_Y && flying.y >= CIRCO_BOARD_SURFACE_Y) ||
        (flying.y >= CIRCO_BOARD_SURFACE_Y - 4 && flying.y <= CIRCO_BOARD_SURFACE_Y + 14));

    if (crossedBoard && flying.x >= arm.minX - extraTol && flying.x <= arm.maxX + extraTol) {
      const d = computeNormalizedDistance(flying.x, this.pivoteX);
      const res = impulso(d, flying.vy);

      // Intercambio de papeles
      flying.enVuelo = false;
      flying.vx = 0;
      flying.vy = 0;

      // Invertir orientacion: el extremo recien desocupado queda libre
      const launchedFromSide = this.orientacion === 'izq' ? 'der' : 'izq';
      this.orientacion = launchedFromSide;

      flying.x = getWaitingAcrobatX(this.pivoteX, this.orientacion);
      flying.y = CIRCO_WAIT_Y;

      // Lanzar al companero
      const sideSign = launchedFromSide === 'der' ? -1 : 1;
      const horizMag = Math.min(5.2, res.vy * Math.sin((res.angulo * Math.PI) / 180) * 0.48);
      waiting.enVuelo = true;
      waiting.y = CIRCO_BOARD_SURFACE_Y - 4;
      waiting.vy = -res.vy;
      waiting.vx = sideSign * horizMag;

      this.audio.playBoing(d);
      return;
    }

    // Caida al suelo fuera del segmento de recepcion
    if (flying.y >= CIRCO_FLOOR_Y) {
      this.vidas = Math.max(0, this.vidas - 1);
      this.audio.playFall();
      if (this.vidas <= 0) {
        this.vidas = 0;
        this.fase = 'fin';
        flying.y = CIRCO_FLOOR_Y;
        flying.vx = 0;
        flying.vy = 0;
      } else {
        // Restaura jugada limpia sin reiniciar score
        const spawnOffset = this.orientacion === 'izq' ? -36 : 36;
        flying.x = clampPivotX(this.pivoteX) + spawnOffset;
        flying.y = 250;
        flying.vx = (this.rng.next() - 0.5) * 0.6;
        flying.vy = 0;
      }
    }
  }

  private checkRowCleared(rowIdx: number): void {
    const fila = this.filas[rowIdx];
    if (!fila || this.pendingRespawnRows.has(rowIdx)) return;
    if (fila.globos.every((g) => !g.vivo)) {
      this.pendingRespawnRows.add(rowIdx);
      this.clearedRowsInLevel.add(rowIdx);
      if (rowIdx === 0 && this.vidas < MAX_LIVES) {
        this.vidas = Math.min(MAX_LIVES, this.vidas + 1);
        this.audio.playBonus();
      }
      this.fase = 'transicion';
      this.transitionTicks = TRANSITION_TICKS;
    }
  }

  public getPublicAPI(): CircoAPI {
    return {
      estado: (): EstadoCirco => ({
        fase: this.fase,
        puntaje: this.puntaje,
        vidas: this.vidas,
        nivel: this.nivel,
        pivoteX: this.pivoteX,
        orientacion: this.orientacion,
        acrobatas: this.acrobatas.map((a) => ({
          x: a.x,
          y: a.y,
          vx: a.vx,
          vy: a.vy,
          enVuelo: a.enVuelo
        })),
        filas: this.filas.map((f) => ({
          puntos: f.puntos,
          direccion: f.direccion,
          globos: f.globos.map((g) => ({ x: g.x, vivo: g.vivo }))
        }))
      }),
      impulso: (d: number, v: number) => impulso(d, v),
      fixture: (nombre: string, ...args: number[]) => this.applyFixture(nombre, ...args)
    };
  }

  private applyFixture(nombre: string, ...args: number[]): void {
    const flying = this.acrobatas.find((a) => a.enVuelo) ?? this.acrobatas[0];

    if (nombre === 'recepcion') {
      this.fase = 'jugando';
      flying.enVuelo = true;
      flying.x = this.pivoteX + (this.orientacion === 'izq' ? -38 : 38);
      flying.y = 514;
      flying.vx = 0;
      flying.vy = 9.6;
      return;
    }

    if (nombre === 'caida') {
      this.fase = 'jugando';
      flying.enVuelo = true;
      flying.x = this.pivoteX < 400 ? 690 : 110;
      flying.y = 552;
      flying.vx = 0;
      flying.vy = 8.5;
      return;
    }

    if (nombre === 'globo') {
      const filaIdx = args[0] ?? 0;
      const globoIdx = args[1] ?? 0;
      const fila = this.filas[filaIdx];
      const ry = CIRCO_ROW_Y[filaIdx];
      const globo = fila?.globos[globoIdx];
      if (!fila || ry === undefined || !globo) return;
      this.fase = 'jugando';
      flying.enVuelo = true;
      flying.x = globo.x;
      flying.y = ry + 6;
      flying.vx = fila.direccion * rowSpeedForLevel(filaIdx, this.nivel);
      flying.vy = -6.5;
      return;
    }

    if (nombre === 'dejarUno') {
      const filaIdx = args[0] ?? 0;
      const fila = this.filas[filaIdx];
      if (!fila) return;
      for (let i = 0; i < fila.globos.length; i++) {
        const g = fila.globos[i];
        if (g) g.vivo = i === 0;
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D, opts: RenderOptions): void {
    // Cielo de observatorio nocturno
    const grad = ctx.createLinearGradient(0, 42, 0, 600);
    grad.addColorStop(0, '#0b1020');
    grad.addColorStop(0.65, '#132046');
    grad.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 800, 600);

    // Arco de cupula estelar
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(400, 560, 460, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();

    // Estrellas sutiles
    ctx.fillStyle = 'rgba(248, 250, 252, 0.45)';
    for (let i = 0; i < 24; i++) {
      const sx = ((i * 97 + 31) % 760) + 20;
      const sy = ((i * 53 + 60) % 240) + 55;
      ctx.fillRect(sx, sy, 2, 2);
    }

    // Suelo del escenario
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, CIRCO_FLOOR_Y + 8, 800, 30);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, CIRCO_FLOOR_Y + 8);
    ctx.lineTo(800, CIRCO_FLOOR_Y + 8);
    ctx.stroke();

    // Filas de globos/orbes luminosos
    const rowColors = ['#ff4d6d', '#38bdf8', '#fde047'];
    for (let r = 0; r < this.filas.length; r++) {
      const fila = this.filas[r];
      const ry = CIRCO_ROW_Y[r];
      if (!fila || ry === undefined) continue;
      const fill = rowColors[r] ?? '#fde047';
      for (const globo of fila.globos) {
        if (!globo.vivo) continue;
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.arc(globo.x, ry, BALLOON_RADIUS, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        // Brillo especular
        ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.beginPath();
        ctx.arc(globo.x - 4, ry - 4, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Aro estelar si mejora activa
    if (this.modoEstelar) {
      ctx.strokeStyle = this.starBuffTicks > 0 ? '#22d3ee' : '#facc15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(this.starRingX, 310, 22, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Balancin en y=540
    const leftY = this.orientacion === 'izq' ? CIRCO_BOARD_SURFACE_Y : CIRCO_PIVOTE_Y + 8;
    const rightY = this.orientacion === 'der' ? CIRCO_BOARD_SURFACE_Y : CIRCO_PIVOTE_Y + 8;

    // Fulcro de laton
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.moveTo(this.pivoteX, CIRCO_PIVOTE_Y - 2);
    ctx.lineTo(this.pivoteX - 16, CIRCO_FLOOR_Y + 8);
    ctx.lineTo(this.pivoteX + 16, CIRCO_FLOOR_Y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Tabla del balancin
    ctx.strokeStyle = this.flipFeedbackTicks > 0 ? '#facc15' : '#94a3b8';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(this.pivoteX - CIRCO_HALF_ARM, leftY);
    ctx.lineTo(this.pivoteX + CIRCO_HALF_ARM, rightY);
    ctx.stroke();

    // Resaltado del extremo receptor libre
    const arm = getFreeArmBounds(this.pivoteX, this.orientacion);
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(arm.minX, CIRCO_BOARD_SURFACE_Y - 1);
    ctx.lineTo(arm.maxX, CIRCO_BOARD_SURFACE_Y - 1);
    ctx.stroke();

    // Acrobatas 16x16 (Lumen y Vesper)
    const palettes = [LUMEN_PALETTE, VESPER_PALETTE] as const;
    for (let i = 0; i < 2; i++) {
      const a = this.acrobatas[i];
      const pal = palettes[i];
      if (!a || !pal) continue;
      const pose = !a.enVuelo ? 'idle' : a.vy < 0 ? 'rise' : 'fall';
      drawAcrobata16x16(ctx, a.x, a.y, pose, pal);
    }

    // HUD superior
    drawHudBar(
      ctx,
      `PUNTOS ${this.puntaje}  REC ${opts.record}`,
      `CIRCO · NIVEL ${this.nivel}`,
      `VIDAS ${this.vidas}`
    );

    if (this.fase === 'pausa') {
      drawCenterBanner(ctx, 'PAUSA', 'Pulsa Pausa para continuar o ESC para Menú', '#facc15');
    } else if (this.fase === 'transicion') {
      drawCenterBanner(ctx, '¡FILA COMPLETADA!', 'Reponiendo orbes del observatorio...', '#22d3ee');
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
}
