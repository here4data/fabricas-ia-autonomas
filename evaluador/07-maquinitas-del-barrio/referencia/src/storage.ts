import type { Cartucho } from './core';
export class StorageSeguro {
    memoria = false;
    private datos: Record<string, string> = {};
    constructor() { try {
        void localStorage.length;
    }
    catch {
        this.memoria = true;
    } }
    get(k: string) { if (this.memoria)
        return this.datos[k] ?? null; try {
        return localStorage.getItem(k);
    }
    catch {
        this.memoria = true;
        return this.datos[k] ?? null;
    } }
    set(k: string, v: string) { this.datos[k] = v; if (!this.memoria)
        try {
            localStorage.setItem(k, v);
        }
        catch {
            this.memoria = true;
        } }
    record(c: Cartucho) { const v = this.get('maquinitas.v1.best.' + c); return v !== null && /^\d+$/.test(v) && Number.isSafeInteger(Number(v)) ? Number(v) : 0; }
    retos(): {
        codigo: string;
        puntaje: number;
    }[] { try {
        const v = JSON.parse(this.get('maquinitas.v1.retos') ?? '[]');
        return Array.isArray(v) ? v.filter(x => x && typeof x.codigo === 'string' && Number.isInteger(x.puntaje) && x.puntaje >= 0).slice(-200) : [];
    }
    catch {
        return [];
    } }
}
