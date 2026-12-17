import { clamp, dt, num, pair, type Controls, type Fx, type Game, type Pix, type Player } from './core';

const colors = ['rojo','azul','amarillo'] as const;
type Color = typeof colors[number];
type Globe = { id:number; x:number; y:number; color:Color; pesado:boolean; impactos:number;
  base:number; age:number; hold:number; contact:boolean };
const baseY = 216;
const pixels = {rojo:9,azul:15,amarillo:11};

export class Acro implements Game {
  done = false;
  scores = pair();
  private lives: [number,number];
  private streak = pair();
  private chain = [{color:null as Color|null,cuenta:0},{color:null as Color|null,cuenta:0}];
  private extra = pair();
  private player: Player = 1;
  private wave = 1;
  private pops = 0;
  private crowd = 10;
  private net = 160;
  private flyer = {x:160,y:baseY,vx:0,vy:0,enLona:true};
  private balloons: Globe[] = [];
  private clouds: {x:number;y:number;contact:boolean}[] = [];
  private serial = 0;
  private spawn = 1.6;
  private cloudSpawn = 0;
  private spawned = 0;
  private waveIntro = 0;
  private frame = 0;
  constructor(private count:number,private random:()=>number,private fx:Fx) { this.lives=[3,count===2?3:0]; }
  private get width() { return this.wave<4?48:this.wave<7?40:32; }
  private get quota() { return 12+4*(this.wave-1); }
  private get interval() { return Math.max(0.6,1.6-0.1*(this.wave-1)); }
  state() {
    return {
      fase:this.done?'fin':this.waveIntro?'oleada':this.flyer.enLona?'esperando':'jugando',
      oleada:this.wave,cuota:this.quota,reventados:this.pops,publico:this.crowd,
      vidas:[...this.lives],turno:this.player,puntaje:[...this.scores],racha:this.streak[this.player-1],
      colorSeguido:{...this.chain[this.player-1]},lona:{x:this.net,ancho:this.width},acrobata:{...this.flyer},
      globos:this.balloons.map(b=>({id:b.id,x:b.x,y:b.y,color:b.color,pesado:b.pesado,impactos:b.impactos})),
      nubes:this.clouds.map(({x,y})=>({x,y}))
    };
  }
  private add(x:number,y:number,color:Color,pesado:boolean,hold=0) {
    this.balloons.push({id:++this.serial,x,y,color,pesado,impactos:0,base:x,age:0,hold,contact:false});
  }
  private park() { this.flyer={x:this.net,y:baseY,vx:0,vy:0,enLona:true}; }
  private launch() {
    this.flyer={x:this.net,y:baseY,vx:0,vy:-420,enLona:false};
    this.fx('salto',this.net,baseY);
  }
  private resetCombo() {
    this.streak[this.player-1]=0;
    this.chain[this.player-1]={color:null,cuenta:0};
  }
  private lose(x:number,y:number) {
    this.lives[this.player-1]--;
    this.fx('danio',x,y);
    this.resetCombo();
    const other=this.player===1?2:1;
    if (this.lives[other-1]>0) this.player=other;
    this.done=this.lives.every(v=>v===0);
    this.park();
  }
  private score(n:number) {
    const i=this.player-1;
    this.scores[i]+=n;
    while (this.extra[i]<2 && this.scores[i]>=[5000,15000][this.extra[i]]) {
      this.extra[i]++;
      this.lives[i]=Math.min(5,this.lives[i]+1);
      this.fx('premio',this.flyer.x,this.flyer.y-10);
    }
  }
  private waveStart(n:number,intro:number) {
    this.wave=n; this.waveIntro=intro; this.pops=0; this.crowd=10;
    this.balloons=[]; this.clouds=[]; this.spawn=this.interval; this.cloudSpawn=0; this.spawned=0;
    this.resetCombo(); this.park();
  }
  fixture(name:string,...a:unknown[]) {
    if (name==='lanzarCentro') { this.waveIntro=0; this.launch(); }
    if (name==='globo') {
      const x=num(a[0],this.net),y=num(a[1],100);
      const color=colors.find(c=>c===a[2])??'rojo';
      this.add(x,y,color,a[3]===true,60);
      this.waveIntro=0;
      this.flyer={x,y:y+15,vx:0,vy:-180,enLona:false};
    }
    if (name==='escape') this.add(40,25,'azul',false);
    if (name==='cuota') this.pops=clamp(this.quota-Math.floor(num(a[0],1)),0,this.quota);
    if (name==='oleada') this.waveStart(Math.max(1,Math.floor(num(a[0],1))),0);
    if (name==='puntaje') this.scores[this.player-1]=Math.max(0,Math.floor(num(a[0])));
  }
  tick(input:Controls) {
    if (this.done) return;
    this.frame++;
    if (this.waveIntro && --this.waveIntro) return;
    const dir=Number(input.down(this.player,'derecha'))-Number(input.down(this.player,'izquierda'));
    this.net=clamp(this.net+(input.touch!==null?clamp(input.touch-this.net,-600*dt,600*dt):dir*280*dt),
      8+this.width/2,312-this.width/2);
    const a=this.flyer;
    if (a.enLona) {
      a.x=this.net;
      if (input.press(this.player,'A')) this.launch();
    } else {
      const py=a.y;
      a.x+=a.vx*dt; a.y+=a.vy*dt; a.vy+=520*dt;
      if (a.x<=14 || a.x>=306) { a.x=clamp(a.x,14,306); a.vx=Math.abs(a.vx)*(a.x===14?1:-1); this.fx('rebote',a.x,a.y); }
      if (a.y<=30) { a.y=30; a.vy=Math.abs(a.vy)*0.6; this.fx('rebote',a.x,a.y); }
      if (a.vy>0 && py<=baseY && a.y>=baseY && Math.abs(a.x-this.net)<=this.width/2) {
        const off=clamp((a.x-this.net)/(this.width/2),-1,1);
        a.y=baseY; a.vy=-(420+5*Math.min(this.wave-1,4));
        a.vx=clamp(.35*a.vx+170*off,-220,220);
        if (Math.abs(off)<.08 && Math.abs(a.vx)<8) a.vx=this.random()<.5?-20:20;
        this.resetCombo(); this.fx('rebote',a.x,baseY);
      } else if (a.y>=240) this.lose(a.x,232);
    }
    if (this.done) return;
    this.spawn-=dt;
    if (this.spawn<=1e-9) {
      this.spawn+=this.interval;
      this.add(24+272*this.random(),244,colors[Math.floor(this.random()*3)],this.wave>=3 && ++this.spawned%6===0);
    }
    if (this.wave>=5) {
      this.cloudSpawn-=dt;
      if (this.cloudSpawn<=0) { this.cloudSpawn+=9; this.clouds.push({x:-12,y:60+80*this.random(),contact:false}); }
      for (const c of this.clouds) {
        c.x+=40*dt;
        const contact=!this.flyer.enLona && Math.abs(c.x-this.flyer.x)<18 && Math.abs(c.y-(this.flyer.y-6))<10;
        if (contact && !c.contact) {
          this.flyer.vy=120;
          this.fx('escape',c.x,c.y);
        }
        c.contact=contact;
      }
      this.clouds=this.clouds.filter(c=>c.x<332);
    }
    const f=this.flyer;
    for (const b of this.balloons) {
      if (b.hold) b.hold--;
      else {
        b.age+=dt;
        b.x=b.base+6*Math.sin(Math.PI*b.age);
        b.y-=Math.min(45,18+3*(this.wave-1))*dt;
      }
      if (b.y+6<30) {
        this.fx('escape',b.x,34);
        if (--this.crowd===0) { this.crowd=10; this.lose(b.x,34); }
        if (this.done) return;
        continue;
      }
      const touch=f===this.flyer && !f.enLona && Math.abs(b.x-f.x)<=10 && Math.abs(b.y-(f.y-7))<=11;
      if (touch && !b.contact) {
        b.impactos++;
        this.fx('pop',b.x,b.y);
        if (b.impactos===(b.pesado?2:1)) {
          const i=this.player-1;
          this.streak[i]=Math.min(8,this.streak[i]+1);
          const chain=this.chain[i];
          if (chain.color!==b.color) { chain.color=b.color; chain.cuenta=0; }
          chain.cuenta++;
          const combo=chain.cuenta%3===0;
          this.score((b.pesado?30:10)*this.streak[i]+(combo?50:0));
          if (combo) this.fx('premio',b.x,b.y-6);
          if (++this.pops>=this.quota) {
            this.score(100*this.lives[i]);
            this.fx('avance',160,113);
            this.waveStart(this.wave+1,36);
            return;
          }
        }
      }
      b.contact=touch;
    }
    this.balloons=this.balloons.filter(b=>b.y+6>=30 && b.impactos<(b.pesado?2:1));
  }
  draw(p:Pix) {
    p.box(0,0,320,240,1);
    p.box(0,99,320,141,2); p.box(0,152,320,88,3);
    for(let i=0;i<38;i++) p.box((i*67+21)%318,32+(i*29)%96,i%8===0?2:1,1,i%6===0?15:4);
    p.disc(261,62,20,6); p.disc(267,57,18,1);
    for(let i=0;i<9;i++){
      const x=i*41-8,h=(i*27)%43+12;
      p.box(x,167-h,34,h+18,1);
      for(let j=0;j<4;j++) p.box(x+5+j%2*13,174-h+Math.floor(j/2)*9,4,3,j%2?4:5);
    }
    for(let i=0;i<7;i++){
      const x=i*54-14;
      p.box(x,187,44,42,2);
      for(let j=0;j<8;j++) p.box(x+j*5,187-Math.floor(Math.min(j,7-j)*2.7),5,8,j%2?8:10);
      p.box(x+9,201,25,13,0);
      p.box(x+9,210,25,3,5);
    }
    for(let i=0;i<32;i++) {
      const x=i*10,y=229+(i*13)%7;
      p.box(x,y-6,5,5,i%2?4:5); p.box(x-1,y-1,8,12,0);
    }
    for(const c of this.clouds){
      p.box(c.x-12,c.y-3,24,6,4); p.box(c.x-7,c.y-6,13,9,4); p.box(c.x-7,c.y-5,8,2,7);
    }
    for(const b of this.balloons){
      const c=pixels[b.color];
      p.box(b.x-3,b.y-6,6,12,c); p.box(b.x-5,b.y-4,10,7,c);
      p.box(b.x-3,b.y-4,2,4,7);
      p.box(b.x,b.y+5,1,7,b.pesado?11:5);
      if(b.pesado) p.box(b.x-2,b.y+2,5,2,b.impactos?0:7);
    }
    const net=this.net, a=this.flyer;
    p.box(net-this.width/2,baseY,this.width,3,11);
    p.box(net-this.width/2+2,baseY+3,this.width-4,2,10);
    for(const side of [-1,1]){
      const x=net+side*(this.width/2-3);
      p.box(x-4,218,8,22,0); p.box(x-3,220,6,8,15); p.box(x-2,216,4,4,6);
    }
    if(!this.done) {
      const pose=Math.floor(this.frame/7)%2;
      const x=a.x,y=a.y;
      p.box(x-4,y-23,8,4,9); p.box(x-5,y-19,10,6,6); p.box(x-6,y-13,12,8,9);
      p.box(x-8,y-15+pose*2,3,6,6); p.box(x+5,y-15-pose*2,3,6,6);
      p.box(x-5,y-6,3,6-pose,15); p.box(x+2,y-6,3,5+pose,15);
      p.box(x+1,y-18,2,1,9);
    }
    p.box(0,0,320,29,0); p.box(0,28,320,1,4);
    p.text(`J1 ${this.scores[0]} / V${this.lives[0]}`,8,6,this.player===1?11:5);
    if(this.count===2) p.text(`J2 ${this.scores[1]} / V${this.lives[1]}`,8,16,this.player===2?15:5);
    p.center(`OLEADA ${this.wave}`,160,5,7);
    p.center(`${this.pops}/${this.quota}  X${this.streak[this.player-1]}`,160,16,15);
    p.text('PUBLICO',251,6,7);
    for(let i=0;i<10;i++) p.box(251+i*6,16,4,5,i<this.crowd?13:3);
    if(this.waveIntro || a.enLona) {
      p.box(99,108,122,26,0); p.frame(99,108,122,26,4);
      p.center(this.waveIntro?`OLEADA ${this.wave}`:`J${this.player} / A LANZA`,160,116,11,2);
    }
  }
}
