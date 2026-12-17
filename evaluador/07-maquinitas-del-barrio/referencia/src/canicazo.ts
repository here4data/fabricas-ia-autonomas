import { clamp, rect, type Input, type Juego } from './core';
type Bola = {
    id: number;
    x: number;
    y: number;
    vx: number;
    vy: number;
    r: number;
    dorada: boolean;
    fuera: boolean;
};
export class Canicazo implements Juego {
    fase = 'preparados';
    ronda = 1;
    turno = 1;
    tiros = [7, 0];
    puntaje = [0, 0];
    fuerza = 0;
    angulo = -90;
    tirita = { x: 160, y: 222, vx: 0, vy: 0, r: 5 };
    canicas: Bola[] = [];
    tapitas: {
        x: number;
        y: number;
        r: number;
    }[] = [];
    circulo = { x: 160, y: 120, r: 80 };
    teQuedaste = 0;
    private cuenta = 84;
    private carga = 0;
    constructor(private dos: boolean, private random: () => number, private sonido: () => void = () => {}) { this.generar(); }
    estado() { return { fase: this.fase, ronda: this.ronda, turno: this.turno, tiros: [...this.tiros], puntaje: [...this.puntaje], fuerza: this.fuerza, angulo: this.angulo, tirita: { ...this.tirita }, canicas: this.canicas.map(c => ({ ...c })), tapitas: this.tapitas.map(t => ({ ...t })), circulo: { ...this.circulo } }; }
    puntajes() { return this.puntaje.slice(0, this.dos ? 2 : 1); }
    private generar() { const n = Math.min(14, 6 + 2 * (this.ronda - 1)); this.canicas = []; for (let id = 1; id <= n; id++) {
        let x = 160, y = 120;
        for (let k = 0; k < 1000; k++) {
            const a = this.random() * Math.PI * 2, r = Math.sqrt(this.random()) * 65;
            x = 160 + Math.cos(a) * r;
            y = 120 + Math.sin(a) * r;
            if (this.canicas.every(c => Math.hypot(c.x - x, c.y - y) >= 10))
                break;
        }
        this.canicas.push({ id, x, y, vx: 0, vy: 0, r: 4, dorada: this.ronda >= 3 && id === 1, fuera: false });
    } const nT = Math.ceil(.75 * n) + 2; this.tiros = [nT, this.dos ? nT : 0]; this.tapitas = Array.from({ length: Math.min(3, Math.floor(this.ronda / 2) - 1) }, (_, i) => ({ x: 130 + i * 30, y: 120, r: 6 })); }
    private tirar() { const v = 60 + 300 * this.fuerza; this.tirita.vx = Math.cos(this.angulo * Math.PI / 180) * v; this.tirita.vy = Math.sin(this.angulo * Math.PI / 180) * v; this.tiros[this.turno - 1]--; this.fase = 'rodando'; }
    fixture(nombre: string, ...a: unknown[]) { if (nombre === 'ronda') {
        this.ronda = Number(a[0]);
        this.generar();
        this.fase = 'apuntando';
    } if (nombre === 'canicas') {
        this.canicas = (a[0] as number[][]).map((p, i) => ({ id: i + 1, x: p[0], y: p[1], vx: 0, vy: 0, r: 4, dorada: false, fuera: false }));
    } if (nombre === 'tirar') {
        this.tirita = { x: Number(a[0]), y: 222, vx: 0, vy: 0, r: 5 };
        this.angulo = Number(a[1]);
        this.fuerza = Number(a[2]);
        this.tirar();
    } }
    paso(inputs: Input[]) {
        if (this.teQuedaste > 0 && this.fase !== 'pausa') this.teQuedaste--;
        if (this.fase === 'pausa' || this.fase === 'fin')
            return;
        if (this.fase === 'preparados') {
            if (--this.cuenta <= 0)
                this.fase = 'apuntando';
            return;
        }
        const b = inputs[this.turno - 1];
        if (this.fase === 'apuntando' || this.fase === 'cargando') {
            this.tirita.x = clamp(this.tirita.x + ((b.derecha ? 1 : 0) - (b.izquierda ? 1 : 0)) * 80 / 60, 20, 300);
            this.angulo = clamp(this.angulo + ((b.abajo ? 1 : 0) - (b.arriba ? 1 : 0)) * 1.5, -160, -20);
            if (b.A) {
                this.fase = 'cargando';
                this.carga = (this.carga + 1 / 60) % 2;
                this.fuerza = this.carga <= 1 ? this.carga : 2 - this.carga;
            }
            else if (this.fase === 'cargando') {
                this.tirar();
                this.carga = 0;
            }
            return;
        }
        if (this.fase !== 'rodando')
            return;
        const bolas = [this.tirita, ...this.canicas];
        for (let sub = 0; sub < 4; sub++) {
            for (const o of bolas) {
                const speed = Math.hypot(o.vx, o.vy);
                if (speed > 0) {
                    const ns = Math.max(0, speed - 120 / 240);
                    o.vx *= ns / speed;
                    o.vy *= ns / speed;
                    o.x += o.vx / 240;
                    o.y += o.vy / 240;
                }
                if (o.x - o.r < 8 || o.x + o.r > 312) {
                    o.x = clamp(o.x, 8 + o.r, 312 - o.r);
                    o.vx *= -.7;
                }
                if (o.y - o.r < 24 || o.y + o.r > 232) {
                    o.y = clamp(o.y, 24 + o.r, 232 - o.r);
                    o.vy *= -.7;
                }
                for (const t of this.tapitas) {
                    const dx = o.x - t.x, dy = o.y - t.y, d = Math.hypot(dx, dy);
                    if (d < o.r + t.r && d > 0) {
                        const nx = dx / d, ny = dy / d;
                        o.x = t.x + nx * (o.r + t.r);
                        o.y = t.y + ny * (o.r + t.r);
                        const v = o.vx * nx + o.vy * ny;
                        if (v < 0) {
                            o.vx -= 2 * v * nx;
                            o.vy -= 2 * v * ny;
                        }
                    }
                }
            }
            for (let i = 0; i < bolas.length; i++)
                for (let j = i + 1; j < bolas.length; j++) {
                    const a = bolas[i], b = bolas[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
                    if (d > 0 && d < a.r + b.r) {
                        const nx = dx / d, ny = dy / d, over = (a.r + b.r - d) / 2;
                        a.x -= nx * over;
                        a.y -= ny * over;
                        b.x += nx * over;
                        b.y += ny * over;
                        const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
                        if (rel > 0) {
                            this.sonido();
                            const m1 = i === 0 ? 1.5 : 1, m2 = 1, imp = 2 * rel / (1 / m1 + 1 / m2);
                            a.vx -= imp / m1 * nx;
                            a.vy -= imp / m1 * ny;
                            b.vx += imp / m2 * nx;
                            b.vy += imp / m2 * ny;
                        }
                    }
                }
        }
        for (const c of this.canicas)
            c.fuera = Math.hypot(c.x - 160, c.y - 120) > 80;
        if (bolas.every(o => Math.hypot(o.vx, o.vy) < 2)) {
            let k = 0;
            for (const c of this.canicas.filter(c => c.fuera).sort((a, b) => a.id - b.id))
                this.puntaje[this.turno - 1] += (c.dorada ? 300 : 100) * ++k;
            this.canicas = this.canicas.filter(c => !c.fuera);
            if (Math.hypot(this.tirita.x - 160, this.tirita.y - 120) < 80) {
                this.puntaje[this.turno - 1] = Math.max(0, this.puntaje[this.turno - 1] - 50);
                this.teQuedaste = 90;
            }
            const otro = this.turno === 1 ? 2 : 1;
            if (!this.canicas.length) {
                for (let n = 0; n < (this.dos ? 2 : 1); n++)
                    this.puntaje[n] += 50 * this.tiros[n];
                this.ronda++;
                if (this.dos)
                    this.turno = otro;
                this.generar();
            }
            else if (this.tiros.every(t => t <= 0)) {
                this.fase = 'fin';
                return;
            }
            else if (this.dos && this.tiros[otro - 1] > 0)
                this.turno = otro;
            this.tirita = { x: 160, y: 222, vx: 0, vy: 0, r: 5 };
            this.fase = 'apuntando';
        }
    }
    dibujar(c: CanvasRenderingContext2D) { rect(c, 0, 0, 320, 240, 2); for (let a = 0; a < 360; a += 3) {
        const x = 160 + 80 * Math.cos(a * Math.PI / 180), y = 120 + 80 * Math.sin(a * Math.PI / 180);
        rect(c, x, y, 2, 2, 6);
    } for (const b of this.canicas)
        rect(c, b.x - 4, b.y - 4, 8, 8, b.dorada ? 10 : 14); for (const t of this.tapitas)
        rect(c, t.x - 6, t.y - 6, 12, 12, 3); rect(c, this.tirita.x - 5, this.tirita.y - 5, 10, 10, 7); if (this.fase === 'cargando') {
        rect(c, 20, 228, 100, 5, 3);
        rect(c, 20, 228, 100 * this.fuerza, 5, 10);
    } if (this.fase === 'apuntando' || this.fase === 'cargando')
        for (let i = 1; i < 7; i++)
            rect(c, this.tirita.x + Math.cos(this.angulo * Math.PI / 180) * i * 4, this.tirita.y + Math.sin(this.angulo * Math.PI / 180) * i * 4, 2, 2, 7); }
}
