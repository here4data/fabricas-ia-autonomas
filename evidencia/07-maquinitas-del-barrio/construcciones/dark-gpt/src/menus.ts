import { names, type Pix } from './core';

export const accents=[9,15,11];
const deep=[8,12,10];
const subtitles=['PELEA DE ESQUINA','FERIA NOCTURNA','DUELO DE TIZA'];
export function menuBase(p:Pix){
  p.box(0,0,320,240,0);
  for(let y=12;y<240;y+=12) for(let x=8;x<320;x+=12) p.box(x,y,1,1,2);
  p.frame(6,6,308,228,2);
  for(const x of [6,309]) for(const y of [6,229]) p.box(x,y,5,5,4);
}
export function boot(p:Pix,tick:number){
  menuBase(p);
  p.box(136,49,48,48,2); p.frame(136,49,48,48,8);
  for(let i=0;i<16;i++){
    const w=15-i;
    p.box(159-w,56+i,2*w+2,1,9); p.box(159-w,87-i,2*w+2,1,9);
  }
  p.center('08',160,68,0,2);
  p.center('LAS MAQUINITAS',160,111,7,3);
  p.center('DEL BARRIO',160,132,11,3);
  p.center('CLUB DE LA ESQUINA',160,158,5);
  p.frame(104,185,112,5,3); p.box(106,187,108*Math.min(1,tick/90),1,15);
  p.center('PULSA UN BOTON',160,201,7);
}
function badge(p:Pix,n:number,x:number,y:number) {
  if(n===0){
    p.box(x-13,y+5,26,9,8);
    p.box(x-8,y-8,16,18,6);
    p.box(x-11,y-6,21,5,9);
    p.box(x+2,y-1,3,4,0);
    p.box(x+9,y+1,10,6,9);
  } else if(n===1){
    p.disc(x,y-3,11,15); p.box(x-4,y-11,3,7,7);
    p.box(x,y+6,1,9,7); p.box(x+1,y+11,3,1,7);
  } else {
    p.ring(x,y,15,6); p.disc(x-6,y+4,5,10); p.disc(x+6,y-4,6,11);
    p.box(x+4,y-6,3,2,7); p.disc(x+17,y+9,4,15);
  }
}
export function selector(p:Pix,selected:number,insert:number){
  menuBase(p);
  p.center('ARCHIVO DE CARTUCHOS / 01-03',160,26,15);
  p.center('ELIGE TU JUEGO',160,43,7,3);
  p.box(20,68,280,1,3);
  for(let i=0;i<3;i++){
    const on=selected===i,x=18+96*i,y=85+(on&&insert?Math.round(Math.sin((30-insert)/30*Math.PI)*8):0);
    p.box(x+2,y+7,89,90,0); p.box(x,y,89,90,on?3:2); p.frame(x,y,89,90,on?accents[i]:4);
    p.box(x+8,y+5,73,53,0); p.box(x+8,y+5,73,3,deep[i]);
    p.text(`0${i+1}`,x+12,y+11,on?7:5);
    badge(p,i,x+44,y+35);
    p.center(names[i],x+44,y+65,on?7:6);
    p.center(subtitles[i],x+44,y+76,on?accents[i]:5);
    for(let j=0;j<7;j++) p.box(x+28+j*5,y+89,3,2,on?accents[i]:4);
    if(on){ p.box(x+39,y+98,11,2,accents[i]); p.box(x+42,y+96,5,6,accents[i]); }
  }
  p.center(insert?'INSERTANDO...':'< >  ELEGIR    A  INSERTAR',160,208,7);
}
export function modeMenu(p:Pix,selected:number,focused:number,blocked:boolean,best:number){
  menuBase(p);
  p.center(`CARTUCHO 0${selected+1}`,160,21,accents[selected]);
  p.center(names[selected],160,37,7,3);
  p.center('MODO DE JUEGO',160,60,5);
  ['1J / SOLITARIO','2J / DOS JUGADORES','RETO / 60 SEGUNDOS'].forEach((s,i)=>{
    const y=75+31*i,on=i===focused,off=i===1&&blocked;
    p.box(63,y,194,26,on?deep[selected]:2); p.frame(63,y,194,26,on?accents[selected]:3);
    if(on) p.text('>',71,y+9,7);
    p.center(s,160,y+8,off?5:7,2);
  });
  if(blocked) p.center('2J SIMULTANEO: USA TECLADO',160,174,11);
  p.center(`RECORD ${best}`,160,190,accents[selected]);
  p.center('A  CONFIRMAR    B  VOLVER',160,214,7);
}
