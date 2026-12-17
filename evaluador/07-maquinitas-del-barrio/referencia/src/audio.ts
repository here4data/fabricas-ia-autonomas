export class AudioBarrio {
    private ctx: AudioContext | null = null;
    private activos = new Set<AudioScheduledSourceNode>();
    private canales = new Map<'pulso1' | 'pulso2' | 'triangulo' | 'ruido', AudioScheduledSourceNode>();
    mute = false;
    get voces() { return this.activos.size; }
    gesto() { if (!this.mute && !this.ctx) {
        try {
            this.ctx = new AudioContext();
        }
        catch { /* audio opcional */ }
    } }
    silencio() { for (const n of this.activos)
        try {
            n.stop();
        }
        catch { /* ya finalizó */ } this.activos.clear(); this.canales.clear(); }
    tono(f = 440, tipo: 'square' | 'triangle' | 'ruido' = 'square', duracion = .08, pulso: 'pulso1' | 'pulso2' = 'pulso1') { if (this.mute || !this.ctx)
        return; const canal = tipo === 'square' ? pulso : tipo === 'triangle' ? 'triangulo' : 'ruido'; const anterior = this.canales.get(canal); if (anterior) {
        try { anterior.stop(); } catch { /* ya finalizó */ }
        this.activos.delete(anterior);
        this.canales.delete(canal);
    } const ctx = this.ctx, g = ctx.createGain(); g.gain.value = .025; g.connect(ctx.destination); let n: AudioScheduledSourceNode; if (tipo === 'ruido') {
        const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duracion), ctx.sampleRate), datos = buf.getChannelData(0);
        let semilla = 0x12345678;
        for (let i = 0; i < datos.length; i++) {
            semilla ^= semilla << 13; semilla ^= semilla >>> 17; semilla ^= semilla << 5;
            datos[i] = (semilla >>> 0) / 2147483648 - 1;
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        n = src;
    }
    else {
        const osc = ctx.createOscillator();
        osc.type = tipo;
        osc.frequency.value = f;
        n = osc;
    } n.connect(g); this.activos.add(n); this.canales.set(canal, n); n.onended = () => { this.activos.delete(n); if (this.canales.get(canal) === n) this.canales.delete(canal); n.disconnect(); g.disconnect(); }; n.start(); n.stop(ctx.currentTime + duracion); }
}
