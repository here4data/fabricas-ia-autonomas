import './style.css';
import { type Boton, type Cartucho, type Input, type Juego, type Modo, botones, vacio, mulberry32, paleta, rect } from './core';
import { CalleBravo } from './callebravo';
import { AcroPop } from './acropop';
import { Canicazo } from './canicazo';
import { codigo, parse } from './reto';
import { StorageSeguro } from './storage';
import { texto } from './font';
import { AudioBarrio } from './audio';
const $ = <T extends HTMLElement>(id: string) => document.querySelector<T>(`[data-testid="${id}"]`)!;
const canvas = $<HTMLCanvasElement>('pantalla'), ctx = canvas.getContext('2d')!;
ctx.imageSmoothingEnabled = false;
const storage = new StorageSeguro(), audio = new AudioBarrio(), params = new URLSearchParams(location.search), manual = params.get('manual') === '1';
audio.mute = storage.get('maquinitas.v1.mute') === '1';
const nombres: Cartucho[] = ['callebravo', 'acropop', 'canicazo'], titulos = ['CALLE BRAVO', 'ACRO-POP', 'CANICAZO'], modos: Modo[] = ['1J', '2J', 'RETO'];
let pantalla: 'arranque' | 'selector' | 'modo' | 'juego' | 'resultados' | 'reto' = 'arranque', seleccion = 0, cartucho: Cartucho | null = null, modo: Modo | null = null, modoSel = 0, juego: Juego | null = null, tick = 0, arranque = 90, acumulado = 0, teclado = false, reducir = false, crt = true, pausaAnterior = 'jugando', ultimo = 0, insercion = 0, nuevoRecord = false, temblor = 0;
const sostenido: Input[] = [vacio(), vacio()], pulsos: Input[] = [vacio(), vacio()], anterior: Input[] = [vacio(), vacio()];
type RetoEstado = {
    codigo: string;
    enlace: string | null;
    cartucho: Cartucho;
    semilla: number;
    fase: 'listo' | 'jugando' | 'resultado';
    tickReto: number;
    puntaje: number;
    oficial: boolean;
    codigoResultado: string | null;
    comparacion: 'gane' | 'perdi' | 'empate' | null;
    puntajeRival: number | null;
    aviso: string | null;
};
let reto: RetoEstado | null = null;
let avisoSinReto: string | null = null;
function records() { return { callebravo: storage.record('callebravo'), acropop: storage.record('acropop'), canicazo: storage.record('canicazo') }; }
function disponible() { return !(cartucho === 'callebravo' && matchMedia('(pointer: coarse)').matches && !teclado); }
function estado() { return { pantalla, cartucho, seleccion, modo, modosDisponibles: disponible() ? modos : ['1J', 'RETO'], records: records(), almacenamiento: storage.memoria ? 'memoria' : 'local', mute: audio.mute, reducirMovimiento: reducir, crt, simulaciones: juego && pantalla === 'juego' ? 1 : 0, voces: audio.voces, tick }; }
function actualizar() { $('aviso-almacenamiento').hidden = !storage.memoria; $('aviso-2j-teclado').hidden = !(pantalla === 'modo' && !disponible()); $('crt').hidden = !crt; const panel = document.querySelector<HTMLElement>('.reto-panel')!; panel.hidden = pantalla !== 'reto' && !(reto && pantalla === 'resultados'); $<HTMLInputElement>('reto-codigo').value = reto?.codigo ?? ''; $('btn-copiar-enlace').hidden = !reto?.enlace; const r = reto; $('reto-estado').textContent = r ? (r.aviso ?? (r.comparacion ? ({ gane: 'GANASTE', perdi: 'PERDISTE', empate: 'EMPATE' }[r.comparacion] + ` ${r.puntaje} / ${r.puntajeRival}`) : r.fase === 'resultado' ? `${r.oficial ? 'OFICIAL' : 'PRACTICA'} ${r.codigoResultado}` : '')) : avisoSinReto ?? ''; }
function menu() { insercion = 0; pantalla = 'selector'; juego = null; cartucho = null; modo = null; reto = null; actualizar(); dibujar(); }
function abrir(c: Cartucho, m: Modo = '1J', semilla?: number) { if (!nombres.includes(c))
    return; seleccion = nombres.indexOf(c); cartucho = c; modo = m; if (m === 'RETO' && semilla === undefined) {
    pantalla = 'reto';
    juego = null;
    reto = null;
    avisoSinReto = null;
    actualizar();
    dibujar();
    return;
} const seed = semilla ?? (Number(params.get('seed') ?? 0) >>> 0), random = mulberry32(seed), dos = m === '2J', ruido = () => audio.tono(0, 'ruido', .07); juego = c === 'callebravo' ? new CalleBravo(dos, random) : c === 'acropop' ? new AcroPop(dos, random, ruido) : new Canicazo(dos, random, ruido); pantalla = 'juego'; actualizar(); dibujar(); }
function crear(c: Cartucho) { const a = new Uint32Array(1); crypto.getRandomValues(a); iniciarReto(c, a[0]); }
function iniciarReto(c: Cartucho, seed: number) { const cod = codigo(c, seed), enlace = /^https?:$/.test(location.protocol) ? location.origin + location.pathname + '?reto=' + cod : null; cartucho = c; seleccion = nombres.indexOf(c); modo = 'RETO'; pantalla = 'reto'; juego = null; avisoSinReto = null; reto = { codigo: cod, enlace, cartucho: c, semilla: seed, fase: 'listo', tickReto: 0, puntaje: 0, oficial: !storage.retos().some(r => r.codigo === cod), codigoResultado: null, comparacion: null, puntajeRival: null, aviso: enlace ? null : 'COMPARTE EL CODIGO' }; actualizar(); dibujar(); }
function cargar(s: string) { const p = parse(s); if (!p) {
    if (reto)
        reto.aviso = 'CODIGO INVALIDO';
    else
        avisoSinReto = 'CODIGO INVALIDO';
    actualizar();
    return;
} if (p.puntaje === undefined) {
    iniciarReto(p.cartucho, p.semilla);
    return;
} if (!reto) {
    iniciarReto(p.cartucho, p.semilla);
} if (!reto)
    return; reto.comparacion = null; reto.puntajeRival = null; if (reto.cartucho !== p.cartucho || reto.semilla !== p.semilla)
    reto.aviso = 'ESE RESULTADO ES DE OTRO RETO';
else {
    const propio = storage.retos().find(r => r.codigo === reto!.codigo);
    if (!propio)
        reto.aviso = 'JUEGA EL RETO PRIMERO';
    else {
        reto.aviso = null;
        reto.puntaje = propio.puntaje;
        reto.puntajeRival = p.puntaje;
        reto.comparacion = propio.puntaje > p.puntaje ? 'gane' : propio.puntaje < p.puntaje ? 'perdi' : 'empate';
    }
} actualizar(); }
function jugarReto() { if (!reto)
    return; reto.oficial = !storage.retos().some(r => r.codigo === reto!.codigo); reto.fase = 'jugando'; reto.tickReto = 0; reto.aviso = null; abrir(reto.cartucho, 'RETO', reto.semilla); }
function terminar() { if (!juego || !cartucho)
    return; const scores = juego.puntajes(), best = Math.max(...scores); nuevoRecord = best > storage.record(cartucho); if (nuevoRecord)
    storage.set('maquinitas.v1.best.' + cartucho, String(best)); if (reto && modo === 'RETO') {
    reto.fase = 'resultado';
    reto.puntaje = scores[0];
    reto.codigoResultado = codigo(reto.cartucho, reto.semilla, Math.min(10000000, scores[0]));
    if (reto.oficial) {
        const rs = storage.retos();
        rs.push({ codigo: reto.codigo, puntaje: scores[0] });
        storage.set('maquinitas.v1.retos', JSON.stringify(rs.slice(-200)));
    }
} pantalla = 'resultados'; const ganador = scores.length === 2 ? (scores[0] === scores[1] ? ' EMPATE' : scores[0] > scores[1] ? ' GANA J1' : ' GANA J2') : ''; $('anuncio').textContent = scores.map((s, i) => `J${i + 1} ${s}`).join(' ') + ` RECORD ${storage.record(cartucho)}` + (nuevoRecord ? ' NUEVO RECORD' : '') + ganador; actualizar(); }
function entrada(n: number, b: Boton, on: boolean) { if (n < 1 || n > 2 || !botones.includes(b))
    return; if (on)
    audio.gesto(); if (on && !sostenido[n - 1][b])
    pulsos[n - 1][b] = true; sostenido[n - 1][b] = on; }
function evento(b: Boton) { audio.tono(); if (pantalla === 'arranque') {
    pantalla = 'selector';
    return;
} if (pantalla === 'selector') {
    if (insercion)
        return;
    if (b === 'izquierda')
        seleccion = (seleccion + 2) % 3;
    if (b === 'derecha')
        seleccion = (seleccion + 1) % 3;
    if (b === 'A') {
        cartucho = nombres[seleccion];
        modoSel = 0;
        insercion = 30;
    }
}
else if (pantalla === 'modo') {
    if (b === 'arriba')
        modoSel = (modoSel + 2) % 3;
    if (b === 'abajo')
        modoSel = (modoSel + 1) % 3;
    if (b === 'B')
        menu();
    if (b === 'A' && !(modoSel === 1 && !disponible()))
        abrir(cartucho!, modos[modoSel]);
}
else if (pantalla === 'reto') {
    if (b === 'A')
        jugarReto();
    if (b === 'B')
        menu();
}
else if (pantalla === 'resultados') {
    if (b === 'B')
        menu();
    if (b === 'A') {
        if (reto)
            jugarReto();
        else if (cartucho && modo)
            abrir(cartucho, modo);
    }
}
else if (pantalla === 'juego' && b === 'START' && juego) {
    if (juego.fase === 'pausa')
        juego.fase = pausaAnterior;
    else {
        pausaAnterior = juego.fase;
        juego.fase = 'pausa';
    }
} actualizar(); }
function pasoTick() { tick++; if (insercion > 0 && --insercion === 0)
    pantalla = 'modo'; if (temblor > 0)
    temblor--; const actuales = sostenido.map((v, n) => { const a = vacio(); for (const b of botones)
    a[b] = v[b] || pulsos[n][b]; return a; }); for (let n = 0; n < 2; n++)
    for (const b of botones) {
        if (actuales[n][b] && !anterior[n][b]) {
            if (pantalla !== 'juego' || b === 'START')
                evento(b);
        }
        anterior[n][b] = actuales[n][b];
        pulsos[n][b] = false;
    } if (pantalla === 'arranque' && --arranque <= 0)
    pantalla = 'selector'; if (pantalla === 'juego' && juego) {
    if (juego.fase === 'fin') { terminar(); return; }
    const active = juego.fase !== 'pausa' && juego.fase !== 'preparados';
    const antes = juego.estado() as Record<string, unknown>;
    juego.paso(actuales);
    const despues = juego.estado() as Record<string, unknown>;
    sonidosJuego(antes, despues);
    if (active && tick % 30 === 0) {
        const melodias = [[220, 247, 294, 330, 262, 294, 349, 294, 196, 220, 262, 294, 247, 220, 196, 165, 220, 262, 330, 294, 247, 294, 330, 392, 220, 247, 294, 330, 262, 247, 220, 196], [330, 392, 440, 392, 349, 330, 294, 330, 440, 494, 440, 392, 349, 392, 330, 294, 262, 330, 392, 440, 392, 349, 330, 294, 349, 392, 440, 349, 330, 294, 262, 294], [196, 247, 294, 247, 220, 262, 330, 262, 247, 294, 370, 294, 220, 262, 330, 294, 196, 294, 247, 330, 220, 330, 262, 349, 247, 370, 294, 330, 262, 294, 247, 196]];
        const nota = melodias[seleccion][Math.floor(tick / 30) % 32];
        audio.tono(nota, 'square', .12);
        audio.tono(nota * 1.5, 'square', .09, 'pulso2');
        audio.tono(nota / 2, 'triangle', .15);
        if (tick % 60 === 0)
            audio.tono(0, 'ruido', .04);
    }
    if (reto && modo === 'RETO' && active && reto.fase === 'jugando')
        reto.tickReto++;
    if (juego.fase === 'fin' || (reto && modo === 'RETO' && reto.tickReto >= 3600))
        terminar();
} }
function sonidosJuego(a: Record<string, unknown>, b: Record<string, unknown>) { if (a.fase !== b.fase)
    audio.tono(330, 'triangle', .12); if (cartucho === 'callebravo') {
    const aa = a.jugadores as {
        corazones: number;
        accion: string;
    }[], bb = b.jugadores as {
        corazones: number;
        accion: string;
    }[];
    if (bb.some((j, i) => j.corazones < aa[i].corazones)) {
        audio.tono(100, 'ruido', .12);
        temblor = 8;
    }
    if (Number(b.hitstop) > Number(a.hitstop)) {
        audio.tono(180, 'ruido', .08);
        temblor = 8;
    }
    if (bb.some((j, i) => j.accion !== aa[i].accion && (j.accion === 'puno' || j.accion === 'patada' || j.accion === 'salta')))
        audio.tono(250, 'square', .05);
}
else if (cartucho === 'acropop') {
    if (Number(b.publico) < Number(a.publico))
        audio.tono(180, 'triangle', .12);
    if (JSON.stringify(a.vidas) !== JSON.stringify(b.vidas))
        audio.tono(120, 'ruido', .12);
}
else if (cartucho === 'canicazo' && a.fase !== b.fase)
    audio.tono(220, 'ruido', .06); }
function paso(ms: number) { if (!Number.isFinite(ms) || ms < 0)
    return; acumulado += ms * 60 / 1000; const n = Math.floor(acumulado + 1e-9); acumulado -= n; for (let i = 0; i < n; i++)
    pasoTick(); dibujar(); actualizar(); }
function dibujar() { ctx.imageSmoothingEnabled = false; rect(ctx, 0, 0, 320, 240, 0); if (pantalla === 'juego' && juego) {
    ctx.save();
    if (temblor && !reducir)
        ctx.translate(tick % 2 ? 2 : -2, 0);
    juego.dibujar(ctx);
    ctx.restore();
    texto(ctx, titulos[seleccion], 8, 8, 7, 1);
    texto(ctx, juego.puntajes().map((v, i) => `J${i + 1} ${v}`).join('  '), 8, 18, 7, 1);
    if (juego instanceof CalleBravo) {
        texto(ctx, juego.jugadores.map(j => `J${j.n} VIDA ${j.corazones}`).join('  '), 8, 29, 7, 1);
    } else if (juego instanceof AcroPop) {
        texto(ctx, `OLEADA ${juego.oleada}  CUOTA ${juego.reventados}/${juego.cuota}`, 120, 8, 7, 1);
        texto(ctx, `TURNO J${juego.turno} VIDA ${juego.vidas[juego.turno - 1]}`, 145, 18, 7, 1);
    } else if (juego instanceof Canicazo) {
        texto(ctx, `RONDA ${juego.ronda} J${juego.turno} TIROS ${juego.tiros[juego.turno - 1]}`, 120, 8, 7, 1);
        if (juego.teQuedaste > 0) texto(ctx, 'TE QUEDASTE', 110, 45, 10, 1);
    }
    if (juego.fase === 'preparados')
        texto(ctx, 'PREPARADOS', 110, 110, 7, 2);
    if (juego.fase === 'desplazando')
        texto(ctx, 'SIGUE >', 115, 105, 7, 2);
    if (juego.fase === 'pausa')
        texto(ctx, 'PAUSA', 135, 110, 7, 2);
}
else if (pantalla === 'arranque') {
    texto(ctx, 'LAS MAQUINITAS', 48, 90, 10, 3);
    texto(ctx, 'DEL BARRIO', 80, 120, 7, 3);
}
else if (pantalla === 'selector') {
    texto(ctx, 'ELIGE TU CARTUCHO', 58, 35, 7, 2);
    for (let i = 0; i < 3; i++) {
        rect(ctx, 20 + i * 100, 80, 85, 100, i === seleccion ? 10 : 3);
        rect(ctx, 25 + i * 100, 90, 75, 65, 13);
        texto(ctx, titulos[i], 27 + i * 100, 115, 7, 1);
    }
    texto(ctx, insercion ? 'INSERTANDO' : 'A INSERTAR', 105, 205, 6, 2);
    if (insercion)
        rect(ctx, 20 + seleccion * 100, 80 + (30 - insercion), 85, 100, 10);
}
else if (pantalla === 'modo') {
    texto(ctx, titulos[seleccion], 60, 35, 10, 3);
    modos.forEach((m, i) => texto(ctx, (i === modoSel ? '> ' : '  ') + m, 110, 90 + i * 30, 7, 2));
}
else if (pantalla === 'reto') {
    texto(ctx, 'RETO', 120, 40, 10, 3);
    texto(ctx, reto?.codigo ?? 'CREAR RETO', 40, 90, 7, 2);
    texto(ctx, reto ? 'A PARA JUGAR' : 'USA CREAR RETO', 55, 145, 7, 2);
    if (reto?.aviso)
        texto(ctx, reto.aviso, 35, 175, 6, 1);
}
else {
    texto(ctx, 'RESULTADOS', 80, 40, 10, 3);
    const scores = juego?.puntajes() ?? [0];
    scores.forEach((s, i) => texto(ctx, `J${i + 1} ${s}`, 70, 90 + i * 25, 7, 2));
    if (scores.length === 2)
        texto(ctx, scores[0] === scores[1] ? 'EMPATE' : scores[0] > scores[1] ? 'GANA J1' : 'GANA J2', 100, 145, 10, 2);
    texto(ctx, `RECORD ${cartucho ? storage.record(cartucho) : 0}`, 70, 170, 7, 1);
    if (nuevoRecord)
        texto(ctx, 'NUEVO RECORD', 100, 190, 10, 1);
    if (reto?.codigoResultado)
        texto(ctx, reto.codigoResultado, 15, 210, 7, 1);
} }
function resize() { const marco = $('marco-pantalla'), estilo = getComputedStyle(marco); const w = marco.clientWidth - parseFloat(estilo.paddingLeft) - parseFloat(estilo.paddingRight), h = marco.clientHeight - parseFloat(estilo.paddingTop) - parseFloat(estilo.paddingBottom); const k = Math.max(1, Math.floor(Math.min(w / 320, h / 240))); for (const el of [canvas, $('crt')]) { el.style.width = 320 * k + 'px'; el.style.height = 240 * k + 'px'; } }
window.addEventListener('resize', resize);
resize();
function soltar() { for (const a of [sostenido, pulsos, anterior])
    for (const p of a)
        for (const b of botones)
            p[b] = false; }
function autoPausa() { soltar(); if (pantalla === 'juego' && juego && juego.fase !== 'pausa') {
    pausaAnterior = juego.fase;
    juego.fase = 'pausa';
    dibujar();
} }
window.addEventListener('blur', autoPausa);
document.addEventListener('visibilitychange', () => { if (document.hidden)
    autoPausa(); });
function key(e: KeyboardEvent, on: boolean) { if (e.target instanceof HTMLInputElement)
    return; teclado = true; const k = e.key.toLowerCase(); if (on && k === 'escape') {
    menu();
    return;
} if (on && k === 'm' && !e.repeat) {
    mute();
    return;
} const one: Record<string, Boton> = { w: 'arriba', s: 'abajo', a: 'izquierda', d: 'derecha', f: 'A', g: 'B', enter: 'START' }, two: Record<string, Boton> = { arrowup: 'arriba', arrowdown: 'abajo', arrowleft: 'izquierda', arrowright: 'derecha', k: 'A', l: 'B' }, alias: Record<string, Boton> = { ...two, z: 'A', x: 'B' }; let n = 1, b = one[k]; if (!b) {
    if (modo === '2J') {
        n = 2;
        b = two[k];
    }
    else
        b = alias[k];
} if (b) {
    e.preventDefault();
    if (on)
        audio.gesto();
    entrada(n, b, on);
} }
window.addEventListener('keydown', e => key(e, true));
window.addEventListener('keyup', e => key(e, false));
for (const [id, b] of Object.entries({ arriba: 'arriba', abajo: 'abajo', izquierda: 'izquierda', derecha: 'derecha', a: 'A', b: 'B', start: 'START' })) {
    const el = $('btn-' + id);
    el.addEventListener('pointerdown', e => { e.preventDefault(); el.setPointerCapture(e.pointerId); audio.gesto(); const n = modo === '2J' && cartucho !== 'callebravo' && juego ? ((juego.estado() as {
        turno: number;
    }).turno) : 1; entrada(n, b as Boton, true); });
    const off = () => { entrada(1, b as Boton, false); entrada(2, b as Boton, false); };
    el.addEventListener('pointerup', off);
    el.addEventListener('pointercancel', off);
}
let punteroActivo: number | null = null;
canvas.addEventListener('pointerdown', e => { e.preventDefault(); punteroActivo = e.pointerId; canvas.setPointerCapture(e.pointerId); moverPuntero(e.clientX); });
canvas.addEventListener('pointermove', e => { if (e.pointerId === punteroActivo) moverPuntero(e.clientX); });
function soltarPuntero() { punteroActivo = null; if (juego instanceof AcroPop) juego.puntero = null; }
canvas.addEventListener('pointerup', soltarPuntero);
canvas.addEventListener('pointercancel', soltarPuntero);
canvas.addEventListener('touchstart', e => { e.preventDefault(); if (e.touches.length) moverPuntero(e.touches[0].clientX); }, { passive: false });
canvas.addEventListener('touchmove', e => { e.preventDefault(); if (e.touches.length) moverPuntero(e.touches[0].clientX); }, { passive: false });
canvas.addEventListener('touchend', e => { if (!e.touches.length) soltarPuntero(); });
canvas.addEventListener('touchcancel', soltarPuntero);
function moverPuntero(clientX: number) { if (juego instanceof AcroPop) {
    const r = canvas.getBoundingClientRect();
    juego.puntero = (clientX - r.left) * 320 / r.width;
} }
function mute() { audio.mute = !audio.mute; if (audio.mute)
    audio.silencio(); storage.set('maquinitas.v1.mute', audio.mute ? '1' : '0'); actualizar(); }
$('btn-sonido').addEventListener('click', () => { audio.gesto(); mute(); });
$('btn-menu').addEventListener('click', menu);
$('btn-ayuda').addEventListener('click', () => { $('ayuda').hidden = !$('ayuda').hidden; });
$<HTMLInputElement>('opt-crt').addEventListener('change', e => { crt = (e.target as HTMLInputElement).checked; actualizar(); });
$<HTMLInputElement>('opt-movimiento').addEventListener('change', e => { reducir = (e.target as HTMLInputElement).checked; });
$('btn-crear-reto').addEventListener('click', () => crear(cartucho ?? nombres[seleccion]));
$('btn-cargar-codigo').addEventListener('click', () => cargar($<HTMLInputElement>('input-codigo').value));
$('btn-copiar-enlace').addEventListener('click', async () => { if (!reto?.enlace)
    return; try {
    await navigator.clipboard.writeText(reto.enlace);
}
catch {
    const el = $<HTMLInputElement>('reto-codigo'), v = el.value;
    el.value = reto.enlace;
    el.select();
    document.execCommand('copy');
    el.value = v;
} });
const apiReto = { estado: () => reto ? { ...reto } : { codigo: null, enlace: null, cartucho, semilla: null, fase: 'listo' as const, tickReto: 0, puntaje: 0, oficial: false, codigoResultado: null, comparacion: null, puntajeRival: null, aviso: avisoSinReto }, crear, cargar, jugar: jugarReto };
const api = { estado, paso, abrir, menu, paleta: () => [...paleta], entrada, juego: () => juego, reto: () => pantalla === 'reto' || (modo === 'RETO' && reto && (pantalla === 'juego' || pantalla === 'resultados')) ? apiReto : null };
(window as unknown as {
    __maquinitas: typeof api;
}).__maquinitas = api;
const initial = params.get('reto');
if (initial)
    cargar(initial);
actualizar();
dibujar();
function frame(t: number) { if (!ultimo)
    ultimo = t; const dt = Math.min(250, t - ultimo); ultimo = t; if (!manual)
    paso(dt); requestAnimationFrame(frame); }
requestAnimationFrame(frame);
