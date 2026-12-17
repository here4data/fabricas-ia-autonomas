import { clamp, rect, type Input, type Juego } from './core';
type Globo = {
    id: number;
    x: number;
    y: number;
    color: 'rojo' | 'azul' | 'amarillo';
    pesado: boolean;
    impactos: number;
    quieto: number;
    base: number;
    edad: number;
    golpeado: number;
};
export class AcroPop implements Juego {
    fase = 'preparados';
    oleada = 1;
    cuota = 12;
    reventados = 0;
    publico = 10;
    vidas: number[];
    turno = 1;
    puntaje = [0, 0];
    rachas = [0, 0];
    private colores: {
        color: string | null;
        cuenta: number;
    }[] = [{ color: null, cuenta: 0 }, { color: null, cuenta: 0 }];
    get colorSeguido() { return this.colores[this.turno - 1]; }
    set colorSeguido(color: { color: string | null; cuenta: number }) { this.colores[this.turno - 1] = color; }
    lona = { x: 160, ancho: 48 };
    acrobata = { x: 160, y: 216, vx: 0, vy: 0, enLona: true };
    globos: Globo[] = [];
    nubes: {
        x: number;
        y: number;
    }[] = [];
    private cuenta = 84;
    private id = 0;
    private spawn = 0;
    private premios = [0, 0];
    puntero: number | null = null;
    constructor(private dos: boolean, private random: () => number, private sonido: () => void = () => {}) { this.vidas = [3, dos ? 3 : 0]; }
    get racha() { return this.rachas[this.turno - 1]; }
    estado() { return { fase: this.fase, oleada: this.oleada, cuota: this.cuota, reventados: this.reventados, publico: this.publico, vidas: [...this.vidas], turno: this.turno, puntaje: [...this.puntaje], racha: this.racha, colorSeguido: { ...this.colorSeguido }, lona: { ...this.lona }, acrobata: { ...this.acrobata }, globos: this.globos.map(({ quieto: _, base: __, edad: ___, golpeado: ____, ...g }) => ({ ...g })), nubes: this.nubes.map(n => ({ ...n })) }; }
    puntajes() { return this.puntaje.slice(0, this.dos ? 2 : 1); }
    private wave(n: number) { this.oleada = n; this.cuota = 12 + 4 * (n - 1); this.reventados = 0; this.publico = 10; this.globos = []; this.lona.ancho = n < 4 ? 48 : n < 7 ? 40 : 32; this.nubes = n >= 5 ? [{ x: 0, y: 60 + this.random() * 80 }] : []; this.reset(); }
    private reset() { this.acrobata = { x: this.lona.x, y: 216, vx: 0, vy: 0, enLona: true }; this.fase = 'esperando'; this.rachas[this.turno - 1] = 0; this.colorSeguido = { color: null, cuenta: 0 }; }
    private perder() { this.vidas[this.turno - 1]--; if (this.vidas.every(v => v <= 0)) {
        this.fase = 'fin';
        return;
    } const otro = this.turno === 1 ? 2 : 1; if (this.dos && this.vidas[otro - 1] > 0)
        this.turno = otro; this.reset(); }
    private crear(x: number, y: number, color: Globo['color'], pesado: boolean, quieto = 0) { this.globos.push({ id: ++this.id, x, y, base: x, color, pesado, impactos: pesado ? 2 : 1, quieto, edad: 0, golpeado: 0 }); }
    fixture(nombre: string, ...a: unknown[]) { if (nombre === 'lanzarCentro') {
        this.acrobata = { x: this.lona.x, y: 216, vx: 0, vy: -420, enLona: false };
        this.fase = 'jugando';
    } if (nombre === 'globo') {
        this.crear(Number(a[0]), Number(a[1]), a[2] as Globo['color'], Boolean(a[3]), 60);
        this.acrobata = { x: Number(a[0]), y: Number(a[1]) + 12, vx: 0, vy: -100, enLona: false };
        this.fase = 'jugando';
    } if (nombre === 'escape')
        this.crear(100, 19, 'rojo', false); if (nombre === 'cuota')
        this.reventados = this.cuota - Number(a[0]); if (nombre === 'oleada')
        this.wave(Number(a[0])); if (nombre === 'puntaje')
        this.puntaje[this.turno - 1] = Number(a[0]); }
    paso(i: Input[]) {
        if (this.fase === 'pausa' || this.fase === 'fin')
            return;
        if (this.fase === 'preparados') {
            if (--this.cuenta <= 0)
                this.reset();
            return;
        }
        const b = i[this.turno - 1];
        const dx = ((b.derecha ? 1 : 0) - (b.izquierda ? 1 : 0)) * 280 / 60;
        this.lona.x = clamp(this.lona.x + (this.puntero === null ? dx : clamp(this.puntero - this.lona.x, -10, 10)), this.lona.ancho / 2, 320 - this.lona.ancho / 2);
        if (this.acrobata.enLona) {
            this.acrobata.x = this.lona.x;
            if (b.A) {
                this.acrobata.enLona = false;
                this.acrobata.vy = -420;
                this.fase = 'jugando';
            }
        }
        else {
            const a = this.acrobata;
            const old = a.y;
            a.vy += 520 / 60;
            a.x += a.vx / 60;
            a.y += a.vy / 60;
            if (a.x < 14 || a.x > 306) {
                a.x = clamp(a.x, 14, 306);
                a.vx = -a.vx;
            }
            if (a.y < 30) {
                a.y = 30;
                a.vy = Math.abs(a.vy) * .6;
            }
            if (a.vy > 0 && old <= 216 && a.y >= 216 && Math.abs(a.x - this.lona.x) <= this.lona.ancho / 2) {
                const off = clamp((a.x - this.lona.x) / (this.lona.ancho / 2), -1, 1);
                a.y = 216;
                a.vy = -(420 + 5 * Math.min(this.oleada - 1, 4));
                a.vx = clamp(.35 * a.vx + 170 * off, -220, 220);
                if (Math.abs(off) < .08 && Math.abs(a.vx) < 1)
                    a.vx = 20;
                this.rachas[this.turno - 1] = 0;
                this.colorSeguido = { color: null, cuenta: 0 };
            }
            if (a.y > 240) {
                this.perder();
                if (this.fase === 'fin') return;
            }
        }
        if (--this.spawn <= 0) {
            const colors: Globo['color'][] = ['rojo', 'azul', 'amarillo'];
            this.crear(24 + this.random() * 272, 244, colors[Math.floor(this.random() * 3)], this.oleada >= 3 && (this.id + 1) % 6 === 0);
            this.spawn = Math.round(Math.max(.6, 1.6 - .1 * (this.oleada - 1)) * 60);
        }
        for (const g of this.globos) {
            g.edad++;
            if (g.golpeado > 0)
                g.golpeado--;
            if (g.quieto > 0)
                g.quieto--;
            else {
                g.y -= Math.min(45, 18 + 3 * (this.oleada - 1)) / 60;
                g.x = g.base + 6 * Math.sin(g.edad * Math.PI / 60);
            }
            if (g.y + 12 <= 30) {
                g.impactos = 0;
                if (--this.publico <= 0) {
                    this.publico = 10;
                    this.perder();
                    if (this.fase === 'fin') return;
                }
                continue;
            }
            const a = this.acrobata;
            if (!a.enLona && g.golpeado === 0 && Math.abs(g.x - a.x) < 10 && Math.abs(g.y - a.y) < 12) {
                g.impactos--;
                g.golpeado = 15;
                if (g.impactos <= 0) {
                    this.sonido();
                    const idx = this.turno - 1;
                    this.rachas[idx] = Math.min(8, this.rachas[idx] + 1);
                    this.puntaje[idx] += (g.pesado ? 30 : 10) * this.racha;
                    this.colorSeguido = g.color === this.colorSeguido.color ? { color: g.color, cuenta: this.colorSeguido.cuenta + 1 } : { color: g.color, cuenta: 1 };
                    if (this.colorSeguido.cuenta >= 3 && this.colorSeguido.cuenta % 3 === 0)
                        this.puntaje[idx] += 50;
                    this.reventados++;
                }
            }
        }
        this.globos = this.globos.filter(g => g.impactos > 0);
        for (const n of this.nubes) {
            n.x += 40 / 60;
            if (n.x > 320)
                n.x = -24;
            if (Math.abs(this.acrobata.x - n.x) < 16 && Math.abs(this.acrobata.y - n.y) < 10)
                this.acrobata.vy = 120;
        }
        const idx = this.turno - 1;
        if (this.reventados >= this.cuota) {
            this.puntaje[idx] += 100 * this.vidas[idx];
            this.wave(this.oleada + 1);
        }
        while (this.premios[idx] < 2 && this.puntaje[idx] >= [5000, 15000][this.premios[idx]]) {
            this.vidas[idx] = Math.min(5, this.vidas[idx] + 1);
            this.premios[idx]++;
        }
    }
    dibujar(c: CanvasRenderingContext2D) { rect(c, 0, 0, 320, 240, 0); rect(c, 0, 220, 320, 20, 3); rect(c, 8, 30, 100, 5, 2); rect(c, 8, 30, this.publico * 10, 5, 11); rect(c, this.lona.x - this.lona.ancho / 2, 216, this.lona.ancho, 4, 14); rect(c, this.lona.x - this.lona.ancho / 2, 219, 8, 17, 9); rect(c, this.lona.x + this.lona.ancho / 2 - 8, 219, 8, 17, 9); rect(c, this.acrobata.x - 6, this.acrobata.y - 16, 12, 16, 10); for (const g of this.globos)
        rect(c, g.x - 5, g.y, 10, 12, g.color === 'rojo' ? 8 : g.color === 'azul' ? 14 : 10); for (const n of this.nubes)
        rect(c, n.x, n.y, 24, 10, 15); }
}
