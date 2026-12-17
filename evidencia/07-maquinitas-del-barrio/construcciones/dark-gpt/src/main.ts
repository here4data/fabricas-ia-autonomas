import { Acro } from './acro';
import { Audio } from './audio';
import { Calle } from './calle';
import { Canicas } from './canicas';
import { clamp, ids, names, palette, Pix, rnd, type Button, type Cart, type Controls,
  type Cue, type Game, type Mode, type Player } from './core';
import { accents, boot, menuBase, modeMenu, selector } from './menus';
import { challengeCode, readCode, Save } from './reto';

function get<T extends HTMLElement=HTMLElement>(selector:string){
  const el=document.querySelector<T>(selector);
  if(!el) throw new Error(`Falta un elemento de la consola: ${selector}`);
  return el;
}
const test=<T extends HTMLElement=HTMLElement>(id:string)=>get<T>(`[data-testid="${id}"]`);
const canvas=test<HTMLCanvasElement>('pantalla');
const ctx=canvas.getContext('2d',{alpha:false});
if(!ctx) throw new Error('La pantalla necesita un contexto 2D.');
ctx.imageSmoothingEnabled=false;
const pixels=new Pix(ctx);
const frame=test('marco-pantalla');
const crtLayer=test('crt');
const crtOpt=test<HTMLInputElement>('opt-crt');
const motionOpt=test<HTMLInputElement>('opt-movimiento');
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const coarse=matchMedia('(pointer: coarse)');
const storageNotice=test('aviso-almacenamiento');
const keyboardNotice=test('aviso-2j-teclado');
const announcement=test('anuncio');
const soundButton=test('btn-sonido');
const stuntPanel=get('#reto-panel');
const challengeField=test<HTMLInputElement>('reto-codigo');
const resultField=get<HTMLInputElement>('#codigo-resultado');
const copyButton=test<HTMLButtonElement>('btn-copiar-enlace');
const challengeNotice=test('reto-estado');
const codeInput=test<HTMLInputElement>('input-codigo');
const slotName=get('#slot-name');
const slotIndex=get('#slot-index');
const cassette=get('#cassette');
const url=new URLSearchParams(location.search);
const manual=url.get('manual')==='1';
const rawSeed=url.get('seed');
const explicitSeed=rawSeed!==null && /^[+-]?\d+$/.test(rawSeed)?Number(rawSeed)>>>0:null;
const newSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
const isWeb=location.protocol==='http:'||location.protocol==='https:';
const modes:Mode[]=['1J','2J','RETO'];
type Screen='arranque'|'selector'|'modo'|'juego'|'resultados'|'reto';
type Notice='CODIGO INVALIDO'|'ESE RESULTADO ES DE OTRO RETO'|'JUEGA EL RETO PRIMERO'|'COMPARTE EL CODIGO';
type Challenge={
  codigo:string; enlace:string|null; cartucho:Cart; semilla:number; fase:'listo'|'jugando'|'resultado';
  tickReto:number; puntaje:number; oficial:boolean; codigoResultado:string|null;
  comparacion:'gane'|'perdi'|'empate'|null; puntajeRival:number|null; aviso:Notice|null;
};
let screen:Screen='arranque', selection=0, modeIndex=0, selectedCart:Cart|null=null, mode:Mode|null=null;
let challenge:Challenge|null=null, bareNotice:Notice|null=null, copyNotice='';
let game:Game|null=null, gameSeed=0, gameTicks=0, prep=0, paused=false, insert=0, bootTicks=0, ticks=0, shake=0;
let accumulator=0, keyboard=false, touchX:number|null=null, lastTouch:number|null=null, dragId:number|null=null;
let results:string[]=[];
let dirty=true;
let bootSound=false;
let lastTime=performance.now();
const effects:{kind:Cue;x:number;y:number;age:number}[]=[];
const save=new Save(()=>{ storageNotice.hidden=false; });
const sound=new Audio();
sound.muted=save.mute;
motionOpt.checked=motion.matches;
crtOpt.checked=true;

const held=new Map<string,Set<string>>();
const taps=new Set<string>();
const pressed=new Set<string>();
const keyFor=(p:Player,b:Button)=>`${p}:${b}`;
function input(p:Player,b:Button,down:boolean,source:string){
  const key=keyFor(p,b);
  const sources=held.get(key)??new Set<string>();
  if(down && !sources.has(source)){
    if(!sources.size){ taps.add(key); pressed.add(key); }
    sources.add(source); held.set(key,sources);
  } else if(!down) {
    sources.delete(source);
    if(!sources.size) held.delete(key);
  }
}
function clear(){
  held.clear(); taps.clear(); pressed.clear(); touchX=null; lastTouch=null; dragId=null;
}
const controls:Controls={
  down:(p,b)=>held.has(keyFor(p,b))||taps.has(keyFor(p,b)),
  press:(p,b)=>pressed.has(keyFor(p,b)),
  get touch(){ return touchX??lastTouch; }
};
const blocked=()=>selection===0 && coarse.matches && !keyboard;
const available=()=>blocked()?['1J','RETO']:modes.slice();
function fx(cue:Cue,x?:number,y?:number){
  sound.effect(cue);
  if(x!==undefined && y!==undefined){
    effects.push({kind:cue,x,y,age:0});
    if(cue==='fuerte') shake=9;
  }
}
function sync(){
  dirty=true;
  const id=ids[selection];
  slotName.textContent=names[selection];
  slotIndex.textContent=`0${selection+1}`;
  cassette.style.backgroundColor=palette[[8,12,2][selection]];
  if(insert) cassette.style.transform=`translateY(${-Math.round(insert/30*15)}px)`;
  else cassette.style.transform='';
  keyboardNotice.hidden=screen!=='modo'||!blocked();
  soundButton.setAttribute('aria-pressed',String(save.mute));
  soundButton.title=save.mute?'Activar sonido':'Silenciar sonido';
  crtLayer.hidden=!crtOpt.checked;
  const onReto=screen==='reto'||(screen==='resultados'&& mode==='RETO');
  stuntPanel.hidden=!onReto;
  get('#reto-compartir').hidden=!challenge;
  challengeField.value=challenge?.codigo??'';
  copyButton.hidden=!challenge?.enlace;
  get('#reto-resultado').hidden=!challenge?.codigoResultado;
  resultField.value=challenge?.codigoResultado??'';
  test<HTMLButtonElement>('btn-crear-reto').disabled=screen==='juego';
  const compare=challenge?.comparacion;
  const verdict=compare==='gane'?'GANASTE':compare==='perdi'?'PERDISTE':'EMPATE';
  const own=challenge?save.official(challenge.codigo):undefined;
  challengeNotice.textContent=compare?`${verdict} · TU PUNTAJE: ${own} · RIVAL: ${challenge?.puntajeRival}`:
    challenge?.aviso??bareNotice??copyNotice;
  frame.dataset.cartucho=id;
}
function menu(){
  screen='selector'; selectedCart=null; mode=null; game=null; challenge=null; bareNotice=null; copyNotice='';
  insert=0; modeIndex=0; prep=0; paused=false; gameTicks=0; shake=0; effects.length=0;
  clear(); sound.silence();
  codeInput.value=''; announcement.textContent=''; sync();
}
function open(cart:Cart,chosen:Mode='1J'){
  const i=ids.indexOf(cart);
  if(i<0 || !modes.includes(chosen)) return;
  selection=i; selectedCart=cart; insert=0;
  if(chosen==='2J'&&blocked()){
    screen='modo'; modeIndex=0; mode=null; game=null; challenge=null; clear(); sync(); return;
  }
  if(chosen==='RETO'){ retoMenu(cart); return; }
  challenge=null;
  start(cart,chosen,explicitSeed??newSeed());
}
function start(cart:Cart,chosen:Mode,seed:number){
  const rand=rnd(seed);
  const count=chosen==='2J'?2:1;
  game=cart==='callebravo'?new Calle(count,rand,fx):cart==='acropop'?new Acro(count,rand,fx):new Canicas(count,rand,fx);
  selection=ids.indexOf(cart); selectedCart=cart; mode=chosen; gameSeed=seed; gameTicks=0;
  prep=84; paused=false; screen='juego'; shake=0; effects.length=0;
  clear(); announcement.textContent=''; sync();
}
function retoMenu(cart:Cart){
  selectedCart=cart; selection=ids.indexOf(cart); mode='RETO';
  screen='reto'; game=null; challenge=null; paused=false; prep=0;
  bareNotice=null; copyNotice=''; clear(); codeInput.value=''; sync();
}
function showChallenge(cart:Cart,seed:number){
  retoMenu(cart);
  const code=challengeCode(cart,seed);
  challenge={
    codigo:code,enlace:isWeb?`${location.origin}${location.pathname}?reto=${code}`:null,
    cartucho:cart,semilla:seed,fase:'listo',tickReto:0,puntaje:0,
    oficial:save.official(code)===undefined,codigoResultado:null,comparacion:null,
    puntajeRival:null,aviso:isWeb?null:'COMPARTE EL CODIGO'
  };
  sync();
}
function create(cart:Cart){
  if(ids.includes(cart)) { showChallenge(cart,newSeed()); fx('avance'); }
}
function load(text:string){
  if(screen==='juego') return;
  copyNotice='';
  const read=readCode(text);
  if(!read){
    if(!challenge && screen!=='reto') retoMenu(selectedCart??ids[selection]);
    if(challenge){ challenge.aviso='CODIGO INVALIDO'; challenge.comparacion=null; challenge.puntajeRival=null; }
    else bareNotice='CODIGO INVALIDO';
    sync(); return;
  }
  if(read.score===null){ showChallenge(read.cart,read.seed); fx('elegir'); return; }
  if(!challenge) showChallenge(read.cart,read.seed);
  if(!challenge) return;
  challenge.comparacion=null; challenge.puntajeRival=null;
  if(read.code!==challenge.codigo) challenge.aviso='ESE RESULTADO ES DE OTRO RETO';
  else {
    const own=save.official(challenge.codigo);
    if(own===undefined) challenge.aviso='JUEGA EL RETO PRIMERO';
    else {
      challenge.aviso=null; challenge.puntajeRival=read.score;
      challenge.comparacion=own===read.score?'empate':own>read.score?'gane':'perdi';
      fx('elegir');
    }
  }
  sync();
}
function playChallenge(){
  if(!challenge || (screen!=='reto' && screen!=='resultados')) return;
  challenge.fase='jugando'; challenge.tickReto=0; challenge.puntaje=0; challenge.codigoResultado=null;
  challenge.oficial=save.official(challenge.codigo)===undefined;
  challenge.comparacion=null; challenge.puntajeRival=null; challenge.aviso=isWeb?null:'COMPARTE EL CODIGO';
  start(challenge.cartucho,'RETO',challenge.semilla);
}
function finish(){
  if(!game || !selectedCart) return;
  const [p1,p2]=game.scores;
  const newBest=save.best(selectedCart,Math.max(p1,p2));
  results=mode==='2J'?[`PUNTAJE J1: ${p1}`,`PUNTAJE J2: ${p2}`,p1===p2?'EMPATE':p1>p2?'GANA J1':'GANA J2']:
    [`PUNTAJE: ${p1}`];
  results.push(`RÉCORD: ${save.records[selectedCart]}`);
  if(newBest) results.push('NUEVO RECORD');
  if(challenge){
    challenge.fase='resultado'; challenge.puntaje=clamp(p1,0,10000000);
    challenge.codigoResultado=challengeCode(challenge.cartucho,challenge.semilla,challenge.puntaje);
    if(challenge.oficial) save.finish(challenge.codigo,challenge.puntaje);
    results.push(challenge.oficial?'OFICIAL':'PRACTICA',challenge.codigoResultado);
  }
  game.done=true; screen='resultados'; paused=false; shake=0; clear();
  announcement.textContent=results.join(' · ');
  fx('fin'); sync();
}
function pause(value:boolean){
  if(screen!=='juego'||paused===value) return;
  paused=value; clear(); shake=0; sound.silence(); dirty=true;
}
function toggleSound(){
  save.toggle(); sound.muted=save.mute;
  if(save.mute) sound.silence();
  else { sound.unlock(); fx('elegir'); }
  sync();
}
function activate(){
  sound.unlock();
  if(screen==='arranque'&&!bootSound&&!save.mute){ bootSound=true; fx('encender'); }
}
const any=(b:Button)=>controls.press(1,b)||controls.press(2,b);
function tick(){
  ticks++;
  if(screen==='arranque'){
    if(++bootTicks>=90 || pressed.size){ menu(); }
    return;
  }
  if(screen==='selector'){
    if(insert){
      if(--insert===0){ screen='modo'; selectedCart=ids[selection]; modeIndex=0; clear(); }
      else if(any('B')){ menu(); return; }
      sync();
    } else if(any('izquierda')||any('derecha')){
      selection=(selection+(any('derecha')?1:2))%3; fx('elegir'); sync();
    } else if(any('A')||any('START')){
      insert=30; fx('insertar'); sync();
    }
    return;
  }
  if(screen==='modo'){
    if(any('B')){ menu(); return; }
    if(any('arriba')||any('abajo')){
      const delta=any('abajo')?1:2;
      do { modeIndex=(modeIndex+delta)%3; } while(modeIndex===1&&blocked());
      fx('elegir');
    } else if(any('A')||any('START')) open(ids[selection],modes[modeIndex]);
    return;
  }
  if(screen==='reto'){
    if(any('B')) menu();
    else if(any('A')||any('START')) {
      if(challenge) playChallenge(); else create(ids[selection]);
    }
    return;
  }
  if(screen==='resultados'){
    if(any('B')) menu();
    else if(any('A')||any('START')){
      if(challenge) playChallenge();
      else if(selectedCart&&mode) start(selectedCart,mode,explicitSeed??gameSeed);
    }
    return;
  }
  if(!game) return;
  if(any('START')){ pause(!paused); return; }
  if(paused) return;
  if(prep>0){
    if(--prep===0) fx('inicio');
    return;
  }
  gameTicks++;
  if(shake) shake--;
  for(let i=effects.length-1;i>=0;i--) if(++effects[i].age>=24) effects.splice(i,1);
  sound.music(selection,gameTicks);
  game.tick(controls);
  if(challenge){
    challenge.tickReto++; challenge.puntaje=game.scores[0];
  }
  if(game.done||challenge?.tickReto===3600) finish();
}
function advance(ms:number){
  if(!Number.isFinite(ms)||ms<=0) return;
  accumulator+=ms*60/1000;
  const count=Math.floor(accumulator+1e-9);
  accumulator-=count;
  for(let i=0;i<count;i++){
    tick(); taps.clear(); pressed.clear(); lastTouch=null;
  }
  if(count) dirty=true;
}
function boxMessage(head:string,sub:string){
  pixels.box(59,96,202,49,0); pixels.frame(59,96,202,49,accent());
  pixels.center(head,160,105,7,3);
  pixels.center(sub,160,129,accent());
}
const accent=()=>accents[selection];
function render(){
  if(!dirty) return;
  dirty=false;
  const p=pixels;
  if(screen==='arranque') boot(p,bootTicks);
  else if(screen==='selector') selector(p,selection,insert);
  else if(screen==='modo') modeMenu(p,selection,modeIndex,blocked(),save.records[ids[selection]]);
  else if(screen==='juego'&&game){
    p.box(0,0,320,240,0);
    const off=shake&&!motionOpt.checked?(shake%2?2:-2):0;
    p.offset(off,0,()=>{
      game?.draw(p);
      for(const e of effects){
        const spread=3+e.age/2;
        const c=e.kind==='danio'||e.kind==='fuerte'?9:e.kind==='escape'?15:11;
        for(let i=0;i<6;i++){
          const a=i*Math.PI/3;
          p.box(e.x+Math.cos(a)*spread,e.y+Math.sin(a)*spread,2,e.age<9?2:1,c);
        }
      }
    });
    if(challenge){
      p.box(114,228,92,10,0); p.frame(114,228,92,10,4);
      p.center(`${challenge.oficial?'RETO':'PRACTICA'} ${Math.ceil((3600-challenge.tickReto)/60)} S`,160,231,11);
    }
    if(prep) boxMessage('PREPARADOS',`${names[selection]} / ${mode}`);
    if(paused) boxMessage('PAUSA','START PARA SEGUIR');
  } else if(screen==='resultados'){
    menuBase(p);
    p.center(names[selection],160,24,accent());
    p.center('RESULTADOS',160,39,7,3);
    results.filter(s=>s!==challenge?.codigoResultado).forEach((s,i)=>p.center(s,160,75+i*20,s==='NUEVO RECORD'?11:7,2));
    if(challenge?.codigoResultado) p.center(challenge.codigoResultado,160,177,accent(),2);
    p.center('A  REPETIR    B  CARTUCHOS',160,217,7);
  } else if(screen==='reto'){
    menuBase(p);
    p.center('60 SEGUNDOS / SIN RED',160,27,accent());
    p.center('RETO DE BARRIO',160,46,7,3);
    p.center(names[selection],160,73,7,2);
    p.box(40,96,240,54,2); p.frame(40,96,240,54,accent());
    p.center(challenge?challenge.codigo:'CREAR RETO',160,110,accent(),2);
    p.center(challenge?(challenge.oficial?'PRIMER INTENTO OFICIAL':'PRACTICA'):'O CARGA UN CODIGO',160,133,7);
    if(challengeNotice.textContent) p.center(challengeNotice.textContent.replaceAll('·','/'),160,171,11);
    p.center(challenge?'A PARA JUGAR':'A PARA CREAR RETO',160,198,7,2);
    p.center('B  CARTUCHOS',160,217,5);
  }
}
function resize(){
  const scale=Math.max(1,Math.floor(Math.min(frame.clientWidth/320,frame.clientHeight/240)));
  canvas.style.width=`${320*scale}px`; canvas.style.height=`${240*scale}px`;
}
new ResizeObserver(resize).observe(frame);
resize();

const keymap1:Partial<Record<string,Button>>={KeyW:'arriba',KeyA:'izquierda',KeyS:'abajo',KeyD:'derecha',KeyF:'A',KeyG:'B'};
const keymap2:Partial<Record<string,Button>>={ArrowUp:'arriba',ArrowLeft:'izquierda',ArrowDown:'abajo',ArrowRight:'derecha',KeyK:'A',KeyL:'B'};
const aliases:Partial<Record<string,Button>>={ArrowUp:'arriba',ArrowLeft:'izquierda',ArrowDown:'abajo',ArrowRight:'derecha',KeyZ:'A',KeyX:'B'};
const downKeys=new Map<string,[Player,Button]>();
window.addEventListener('keydown',e=>{
  if(!keyboard){ keyboard=true; sync(); }
  if(e.code==='Escape'){ e.preventDefault(); activate(); menu(); return; }
  if((e.target instanceof HTMLInputElement && e.target.type==='text') || e.target instanceof HTMLTextAreaElement) return;
  if(e.altKey||e.ctrlKey||e.metaKey) return;
  activate();
  if(e.code==='KeyM'){ if(!e.repeat){ toggleSound(); if(screen==='arranque') menu(); } return; }
  if(e.code==='Enter' && e.target instanceof HTMLButtonElement && screen!=='juego') return;
  let key:Button|undefined=keymap1[e.code], player:Player=1;
  if(e.code==='Enter') key='START';
  else if(!key && mode==='2J'){ key=keymap2[e.code]; player=2; }
  else if(!key) key=aliases[e.code];
  if(key) {
    e.preventDefault();
    if(!e.repeat){ downKeys.set(e.code,[player,key]); input(player,key,true,e.code); }
  } else if(screen==='arranque' && !['Tab','ShiftLeft','ShiftRight'].includes(e.code)) menu();
});
window.addEventListener('keyup',e=>{
  const key=downKeys.get(e.code);
  if(key){ input(...key,false,e.code); downKeys.delete(e.code); }
});
function focusLost(){ clear(); downKeys.clear(); pause(true); render(); }
window.addEventListener('blur',focusLost);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden) focusLost();
  lastTime=performance.now();
});
const hardware:{[id:string]:Button}={arriba:'arriba',abajo:'abajo',izquierda:'izquierda',derecha:'derecha',a:'A',b:'B',start:'START'};
function hardwareInput(b:Button,down:boolean,id:string){
  const p:Player=screen==='juego'&&mode==='2J'&&selectedCart!=='callebravo'&&game?
    ((game.state() as {turno?:Player}).turno??1):1;
  if(down) {
    activate(); input(p,b,true,id);
  } else { input(1,b,false,id); input(2,b,false,id); }
}
for(const [id,button] of Object.entries(hardware)){
  const el=test<HTMLButtonElement>(`btn-${id}`);
  el.addEventListener('pointerdown',e=>{
    if(e.button!==0) return;
    el.setPointerCapture(e.pointerId);
    hardwareInput(button,true,`puntero-${id}-${e.pointerId}`);
  });
  for(const en of ['pointerup','pointercancel','lostpointercapture'] as const){
    el.addEventListener(en,e=>hardwareInput(button,false,`puntero-${id}-${e.pointerId}`));
  }
  el.addEventListener('click',e=>{
    if(e.detail===0){
      hardwareInput(button,true,`click-${id}`); hardwareInput(button,false,`click-${id}`);
    }
  });
}
test('btn-menu').addEventListener('click',()=>{ activate(); menu(); });
soundButton.addEventListener('click',()=>{ toggleSound(); if(screen==='arranque') menu(); });
test('btn-ayuda').addEventListener('click',()=>{
  const help=test('ayuda'),btn=test('btn-ayuda');
  help.hidden=!help.hidden; btn.setAttribute('aria-expanded',String(!help.hidden));
});
crtOpt.addEventListener('change',sync);
motionOpt.addEventListener('change',()=>{ if(motionOpt.checked) shake=0; sync(); });
motion.addEventListener('change',e=>{ motionOpt.checked=e.matches; if(e.matches) shake=0; sync(); });
coarse.addEventListener('change',()=>{
  if(modeIndex===1&&blocked()) modeIndex=0;
  sync();
});
function drag(e:PointerEvent){
  const bounds=canvas.getBoundingClientRect();
  touchX=clamp((e.clientX-bounds.left)/bounds.width*320,0,320);
  lastTouch=touchX;
}
canvas.addEventListener('pointerdown',e=>{
  if(screen!=='juego'||selectedCart!=='acropop'||paused||dragId!==null) return;
  activate(); dragId=e.pointerId; canvas.setPointerCapture(e.pointerId); drag(e);
});
canvas.addEventListener('pointermove',e=>{ if(e.pointerId===dragId) drag(e); });
for(const en of ['pointerup','pointercancel','lostpointercapture'] as const){
  canvas.addEventListener(en,e=>{ if(e.pointerId===dragId){ touchX=null; dragId=null; } });
}
test('btn-crear-reto').addEventListener('click',()=>{ activate(); create(ids[selection]); });
get('#cargar-reto').addEventListener('submit',e=>{ e.preventDefault(); activate(); load(codeInput.value); });
copyButton.addEventListener('click',async()=>{
  const link=challenge?.enlace;
  if(!link) return;
  let copied=false;
  try { await navigator.clipboard.writeText(link); copied=true; }
  catch {
    const temp=document.createElement('input');
    temp.readOnly=true; temp.value=link; temp.setAttribute('aria-label','Enlace del reto');
    copyButton.after(temp); temp.select();
    try { copied=document.execCommand('copy'); } catch { copied=false; }
    if(copied){ temp.remove(); copyButton.focus(); }
    else {
      temp.addEventListener('blur',()=>temp.remove(),{once:true});
      temp.focus(); temp.select();
    }
  }
  if(challenge?.enlace===link){
    challenge.aviso=null; challenge.comparacion=null;
    copyNotice=copied?'ENLACE COPIADO':'COPIA EL ENLACE SELECCIONADO'; sync();
  }
});
const retoApi={
  estado:()=>challenge?{...challenge}:{
    codigo:null,enlace:null,cartucho:selectedCart,semilla:null,fase:'listo',tickReto:0,puntaje:0,
    oficial:true,codigoResultado:null,comparacion:null,puntajeRival:null,aviso:bareNotice
  },
  crear:create,cargar:load,jugar:playChallenge
};
const api={
  estado:()=>({
    pantalla:screen,cartucho:selectedCart,seleccion:selection,modo:mode,modosDisponibles:available(),
    records:{...save.records},almacenamiento:save.backing,mute:save.mute,reducirMovimiento:motionOpt.checked,
    crt:crtOpt.checked,simulaciones:screen==='juego'&&game?1:0,voces:sound.count,tick:ticks
  }),
  paso:(ms:number)=>{ advance(ms); render(); },
  abrir:open,menu,paleta:()=>[...palette],
  entrada:(p:Player,b:Button,on:boolean)=>{ if(p===1||p===2) input(p,b,on,'api'); },
  juego:()=>{
    const instance=game;
    if(!instance) return null;
    return {
      estado:()=>({...instance.state(),...(paused?{fase:'pausa'}:prep?{fase:'preparados'}:{})}),
      fixture:(name:string,...args:unknown[])=>{ if(game===instance&&screen==='juego'){ instance.fixture(name,...args); dirty=true; } }
    };
  },
  reto:()=>screen==='reto'||mode==='RETO'?retoApi:null
};
declare global { interface Window { __maquinitas:typeof api } }
window.__maquinitas=api;
const initialChallenge=url.get('reto');
if(initialChallenge!==null){
  retoMenu(ids[0]);
  const code=readCode(initialChallenge);
  if(code&&code.score===null) showChallenge(code.cart,code.seed);
  else { bareNotice='CODIGO INVALIDO'; sync(); }
} else sync();
render();
function loop(now:number){
  if(!manual&&!document.hidden) advance(Math.min(250,Math.max(0,now-lastTime)));
  lastTime=now;
  render();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
