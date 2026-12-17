import { clamp, rect, type Input, type Juego } from './core';
type Jugador = {
    n: number;
    x: number;
    y: number;
    vx: number;
    vy: number;
    corazones: number;
    puntaje: number;
    invulnerable: number;
    accion: string;
    cuadro: number;
    ataque: number;
    direccion: number;
};
type Enemigo = {
    id: number;
    tipo: string;
    x: number;
    y: number;
    pv: number;
    avisando: boolean;
    quieto: number;
    aviso: number;
};
export class CalleBravo implements Juego {
    fase = 'preparados';
    tramo = 1;
    bajasTramo = 0;
    t = 0;
    hitstop = 0;
    jugadores: Jugador[];
    enemigos: Enemigo[] = [];
    churros: {
        x: number;
        y: number;
        vida: number;
    }[] = [];
    private bajas = 0;
    private proximoJefe = 10;
    private jefePendiente = false;
    private id = 0;
    private cuenta = 84;
    private spawn = 0;
    private mover = 0;
    constructor(private dos: boolean, private random: () => number) { this.jugadores = Array.from({ length: dos ? 2 : 1 }, (_, i) => ({ n: i + 1, x: 110 + i * 30, y: 204, vx: 0, vy: 0, corazones: 5, puntaje: 0, invulnerable: 0, accion: 'quieto', cuadro: 0, ataque: 0, direccion: 1 })); }
    estado() { return { fase: this.fase, tramo: this.tramo, bajasTramo: this.bajasTramo, t: this.t, hitstop: this.hitstop, jugadores: this.jugadores.map(({ ataque: _, direccion: __, ...j }) => ({ ...j })), enemigos: this.enemigos.map(({ quieto: _, aviso: __, ...e }) => ({ ...e })), churros: this.churros.map(c => ({ ...c })) }; }
    puntajes() { return this.jugadores.map(j => j.puntaje); }
    private crear(tipo: string, x: number, y: number, quieto = 0) { const pv: Record<string, number> = { maton: 2, rapido: 1, bruto: 5, jefe: 14 + 2 * Math.floor(this.bajas / 20) }; this.enemigos.push({ id: ++this.id, tipo, x, y, pv: pv[tipo] ?? 2, avisando: false, quieto, aviso: 0 }); }
    private herir(n: number) { const j = this.jugadores[n - 1]; if (j && j.corazones > 0 && j.invulnerable <= 0) {
        j.corazones--;
        j.invulnerable = 78;
        j.accion = 'herido';
        if (this.jugadores.every(x => x.corazones === 0))
            this.fase = 'fin';
    } }
    fixture(nombre: string, ...a: unknown[]) { const j = this.jugadores[0]; if (nombre === 'enemigo')
        this.crear(String(a[0]), j.x + Number(a[1]), j.y + Number(a[2]), 60); if (nombre === 'bajas') {
        this.bajas += Number(a[0]);
        this.bajasTramo += Number(a[0]);
    } if (nombre === 'churro')
        this.churros.push({ x: j.x + Number(a[0]), y: j.y, vida: 8 }); if (nombre === 'herir')
        this.herir(Number(a[0])); }
    paso(i: Input[]) {
        if (this.fase === 'pausa' || this.fase === 'fin')
            return;
        if (this.fase === 'preparados') {
            if (--this.cuenta <= 0)
                this.fase = 'jugando';
            return;
        }
        if (this.fase === 'desplazando') {
            if (--this.mover <= 0) {
                this.tramo++;
                this.fase = 'jugando';
            }
            return;
        }
        this.t += 1 / 60;
        if (this.hitstop > 0) {
            this.hitstop--;
            return;
        }
        for (const j of this.jugadores) {
            if (j.corazones <= 0)
                continue;
            const b = i[j.n - 1];
            if (j.invulnerable > 0)
                j.invulnerable--;
            if (j.ataque > 0) {
                j.ataque--;
                const kick = j.accion === 'patada';
                if (j.ataque === (kick ? 15 : 12)) {
                    for (const e of this.enemigos) {
                        if (Math.abs(e.x - j.x) <= (kick ? 28 : 20) && Math.abs(e.y - j.y) < 26) {
                            e.pv -= kick ? 2 : 1;
                            e.x += j.direccion * (kick ? 14 : 7);
                            this.hitstop = 4;
                            if (e.pv <= 0) {
                                j.puntaje += ({ maton: 100, rapido: 150, bruto: 300, jefe: 1000 } as Record<string, number>)[e.tipo];
                                this.bajas++;
                                this.bajasTramo++;
                                if (this.bajas >= this.proximoJefe) {
                                    this.jefePendiente = true;
                                    while (this.bajas >= this.proximoJefe)
                                        this.proximoJefe += 12;
                                }
                                if (e.tipo === 'bruto' || e.tipo === 'jefe')
                                    this.churros.push({ x: e.x, y: e.y, vida: 8 });
                            }
                        }
                    }
                    this.enemigos = this.enemigos.filter(e => e.pv > 0);
                }
            }
            else if (b.A || b.B) {
                j.accion = b.B ? 'patada' : 'puno';
                j.ataque = b.B ? 25 : 17;
            }
            else {
                j.vx = ((b.derecha ? 1 : 0) - (b.izquierda ? 1 : 0)) * 95;
                if (j.vx)
                    j.direccion = Math.sign(j.vx);
                j.x = clamp(j.x + j.vx / 60, 12, 308);
                if (b.arriba && j.y >= 204) {
                    j.vy = -250;
                }
                j.vy += 800 / 60;
                j.y = Math.min(204, j.y + j.vy / 60);
                if (j.y === 204)
                    j.vy = 0;
                j.accion = j.y < 204 ? 'salta' : j.vx ? 'camina' : 'quieto';
                j.cuadro = Math.floor(this.t * 8) % 2;
            }
            for (const c of this.churros)
                if (Math.abs(c.x - j.x) < 12 && j.corazones < 5) {
                    j.corazones++;
                    c.vida = 0;
                }
        }
        this.churros.forEach(c => c.vida -= 1 / 60);
        this.churros = this.churros.filter(c => c.vida > 0);
        this.spawn--;
        const max = 2 + Math.min(3, Math.floor(this.t / 25)) + (this.dos ? 1 : 0);
        if (this.spawn <= 0 && this.enemigos.length < max) {
            let tipo = this.t >= 25 && this.random() < .2 ? 'bruto' : this.t >= 10 && this.random() < .4 ? 'rapido' : 'maton';
            if (this.jefePendiente) {
                tipo = 'jefe';
                this.jefePendiente = false;
            }
            this.crear(tipo, this.random() < .5 ? 8 : 312, 204);
            this.spawn = Math.round(Math.max(.7, 2.3 - .02 * this.t) * 60);
        }
        for (const e of this.enemigos) {
            if (e.quieto > 0) {
                e.quieto--;
                continue;
            }
            const vivos = this.jugadores.filter(j => j.corazones > 0).sort((a, b) => Math.abs(a.x - e.x) - Math.abs(b.x - e.x));
            const j = vivos[0];
            if (!j)
                continue;
            if (Math.abs(j.x - e.x) > 16) {
                e.x += Math.sign(j.x - e.x) * ({ maton: 38, rapido: 72, bruto: 26, jefe: 46 } as Record<string, number>)[e.tipo] / 60;
                e.avisando = false;
                e.aviso = 0;
            }
            else {
                e.avisando = true;
                if (++e.aviso >= 25) {
                    this.herir(j.n);
                    e.aviso = 0;
                }
            }
        }
        if (this.bajasTramo >= 8) {
            this.bajasTramo -= 8;
            this.fase = 'desplazando';
            this.mover = 60;
        }
    }
    dibujar(c: CanvasRenderingContext2D) { rect(c, 0, 0, 320, 240, 13); rect(c, 0, 165, 320, 75, 3); const offset = this.fase === 'desplazando' ? (60 - this.mover) * 320 / 60 : 0; for (let x = -320; x < 640; x += 80)
        rect(c, x - offset % 320, 150, 24, 54, (this.tramo % 3) + 11); rect(c, 0, 204, 320, 36, 4); for (const j of this.jugadores)
        if (j.corazones && (!j.invulnerable || Math.floor(j.invulnerable / 5) % 2)) {
            rect(c, j.x - 8, j.y - 24, 16, 19, j.n === 1 ? 9 : 14);
            rect(c, j.x - 4, j.y - 24, 8, 8, 6);
            rect(c, j.x - 7 + (j.accion === 'camina' ? j.cuadro * 3 : 0), j.y - 5, 5, 5, 7);
            rect(c, j.x + 2 - (j.accion === 'camina' ? j.cuadro * 3 : 0), j.y - 5, 5, 5, 7);
            if (j.accion === 'puno' || j.accion === 'patada')
                rect(c, j.x + j.direccion * 8, j.y - (j.accion === 'puno' ? 16 : 5), j.direccion * 8, 4, 6);
        } for (const e of this.enemigos) {
        rect(c, e.x - 8, e.y - 24, 16, 24, e.avisando ? 7 : 8);
        rect(c, e.x - 4, e.y - 24, 8, 8, 5);
    } for (const x of this.churros)
        rect(c, x.x - 3, x.y - 4, 6, 4, 10); }
}
