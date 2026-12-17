import { clamp, dt, num, pair, type Controls, type Fx, type Game, type Pix, type Player } from './core';

type Ball = {x:number;y:number;vx:number;vy:number;r:number};
type Marble = Ball & {id:number;dorada:boolean};
type Cap = Pick<Ball,'x'|'y'|'r'>;
const circle = {x:160,y:120,r:80};
const outside = (b:Ball) => (b.x-circle.x)**2+(b.y-circle.y)**2>circle.r**2;
const ball = (x:number,y:number,r:number): Ball => ({x,y,r,vx:0,vy:0});

export class Canicas implements Game {
  done=false;
  scores=pair();
  private shots=pair();
  private round=1;
  private player:Player=1;
  private strength=0;
  private charge=0;
  private angle=-90;
  private shooter=ball(160,222,5);
  private marbles:Marble[]=[];
  private caps:Cap[]=[];
  private phase:'apuntando'|'cargando'|'rodando'|'ronda'='apuntando';
  private intro=0;
  private notice='';
  private noticeTicks=0;
  private contactSound=0;
  constructor(private count:number,private random:()=>number,private fx:Fx){ this.start(1,0); }
  state(){
    return {
      fase:this.done?'fin':this.phase,ronda:this.round,turno:this.player,tiros:[...this.shots],
      puntaje:[...this.scores],fuerza:this.strength,angulo:this.angle,tirita:{...this.shooter},
      canicas:this.marbles.map(b=>({...b,fuera:outside(b)})),tapitas:this.caps.map(c=>({...c})),circulo:{...circle}
    };
  }
  private resetAim(){
    this.shooter=ball(160,222,5); this.strength=0; this.charge=0; this.angle=-90;
  }
  private start(n:number,intro:number){
    this.round=n; this.intro=intro; this.phase=intro?'ronda':'apuntando'; this.resetAim();
    const total=Math.min(14,6+2*(n-1));
    const shots=Math.ceil(.75*total)+2;
    this.shots=[shots,this.count===2?shots:0];
    this.marbles=[];
    this.caps=[{x:160,y:117,r:6},{x:117,y:142,r:6},{x:203,y:143,r:6}]
      .slice(0,clamp(1+Math.floor((n-4)/2),0,3));
    for(let id=1;id<=total;id++){
      let x:number,y:number;
      do {
        const a=this.random()*Math.PI*2,r=Math.sqrt(this.random())*75;
        x=160+Math.cos(a)*r; y=120+Math.sin(a)*r;
      } while(this.marbles.some(m=>(m.x-x)**2+(m.y-y)**2<100) ||
        this.caps.some(c=>(c.x-x)**2+(c.y-y)**2<144));
      this.marbles.push({...ball(x,y,4),id,dorada:n>=3 && id===total});
    }
  }
  private shoot(){
    if(this.done || this.shots[this.player-1]<=0 || this.phase==='rodando') return;
    const radians=this.angle*Math.PI/180;
    const speed=60+300*this.strength;
    this.shooter.vx=Math.cos(radians)*speed; this.shooter.vy=Math.sin(radians)*speed;
    this.shots[this.player-1]--;
    this.phase='rodando'; this.noticeTicks=0;
    this.fx('tiro',this.shooter.x,this.shooter.y);
  }
  fixture(name:string,...a:unknown[]){
    if(name==='tirar' && this.phase!=='rodando') {
      this.intro=0; this.shooter=ball(clamp(num(a[0],160),20,300),222,5);
      this.angle=clamp(num(a[1],-90),-160,-20); this.strength=clamp(num(a[2]),0,1);
      this.shoot();
    }
    if(name==='canicas' && Array.isArray(a[0])){
      this.marbles=a[0].flatMap((xy:unknown,i:number)=>Array.isArray(xy)?
        [{...ball(num(xy[0],160),num(xy[1],120),4),id:i+1,dorada:false}]:[]);
    }
    if(name==='ronda') this.start(Math.max(1,Math.floor(num(a[0],1))),0);
  }
  tick(input:Controls){
    if(this.done) return;
    if(this.noticeTicks) this.noticeTicks--;
    if(this.contactSound) this.contactSound--;
    if(this.phase==='ronda'){
      if(--this.intro===0) this.phase='apuntando';
      return;
    }
    if(this.phase==='rodando'){
      this.roll();
      return;
    }
    const move=Number(input.down(this.player,'derecha'))-Number(input.down(this.player,'izquierda'));
    const turn=Number(input.down(this.player,'abajo'))-Number(input.down(this.player,'arriba'));
    this.shooter.x=clamp(this.shooter.x+move*80*dt,20,300);
    this.angle=clamp(this.angle+turn*90*dt,-160,-20);
    if(this.phase==='apuntando' && input.press(this.player,'A')){
      this.charge=0; this.phase='cargando'; this.fx('elegir');
    }
    if(this.phase==='cargando'){
      if(input.down(this.player,'A')){
        this.charge=(this.charge+1)%120;
        this.strength=1-Math.abs(this.charge/60-1);
      } else this.shoot();
    }
  }
  private roll(){
    const bodies=[this.shooter,...this.marbles];
    for(let sub=0;sub<4;sub++){
      for(const b of bodies){
        const speed=Math.hypot(b.vx,b.vy);
        if(speed>0){
          const scale=Math.max(0,speed-120*dt/4)/speed;
          b.x+=b.vx*dt/4; b.y+=b.vy*dt/4;
          b.vx*=scale; b.vy*=scale;
        }
        if(b.x<8+b.r || b.x>312-b.r){
          b.x=clamp(b.x,8+b.r,312-b.r); b.vx=Math.abs(b.vx)*.7*(b.x===8+b.r?1:-1);
          if(Math.abs(b.vx)>15) this.collision(b.x,b.y);
        }
        if(b.y<24+b.r || b.y>232-b.r){
          b.y=clamp(b.y,24+b.r,232-b.r); b.vy=Math.abs(b.vy)*.7*(b.y===24+b.r?1:-1);
          if(Math.abs(b.vy)>15) this.collision(b.x,b.y);
        }
      }
      for(let i=0;i<bodies.length;i++){
        for(let j=i+1;j<bodies.length;j++) this.impact(bodies[i],bodies[j],i===0?2/3:1,1);
        for(const c of this.caps) this.impact(bodies[i],{...c,vx:0,vy:0},i===0?2/3:1,0);
      }
    }
    if(bodies.every(b=>Math.hypot(b.vx,b.vy)<2)) this.settle();
  }
  private collision(x:number,y:number){
    if(!this.contactSound){ this.contactSound=3; this.fx('choque',x,y); }
  }
  private impact(a:Ball,b:Ball,ia:number,ib:number){
    const dx=b.x-a.x,dy=b.y-a.y,d2=dx*dx+dy*dy, min=a.r+b.r;
    if(d2>=min*min) return;
    const d=Math.sqrt(d2),nx=d?dx/d:1,ny=d?dy/d:0;
    const correction=(min-d)/(ia+ib);
    a.x-=nx*correction*ia; a.y-=ny*correction*ia;
    b.x+=nx*correction*ib; b.y+=ny*correction*ib;
    const rel=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;
    if(rel<=0) return;
    const j=2*rel/(ia+ib);
    a.vx-=j*ia*nx; a.vy-=j*ia*ny; b.vx+=j*ib*nx; b.vy+=j*ib*ny;
    if(rel>12) this.collision((a.x+b.x)/2,(a.y+b.y)/2);
  }
  private settle(){
    const i=this.player-1, other=this.player===1?2:1;
    const removed=this.marbles.filter(outside).sort((a,b)=>a.id-b.id);
    removed.forEach((m,j)=>{
      this.scores[i]+=(m.dorada?300:100)*(j+1);
      this.fx('premio',m.x,m.y);
    });
    this.marbles=this.marbles.filter(m=>!outside(m));
    for(const m of this.marbles) m.vx=m.vy=0;
    if(!outside(this.shooter)){
      this.notice='TE QUEDASTE'; this.noticeTicks=75;
      this.scores[i]=Math.max(0,this.scores[i]-50);
      this.fx('escape',this.shooter.x,this.shooter.y);
    } else if(removed.length){
      this.notice=removed.length>1?`MULTI X${removed.length}`:'FUERA!';
      this.noticeTicks=60;
    }
    if(!this.marbles.length){
      this.scores[0]+=50*this.shots[0]; this.scores[1]+=50*this.shots[1];
      if(this.count===2) this.player=other;
      this.start(this.round+1,40);
      this.fx('avance',160,113);
    } else if(this.shots.every(n=>!n)){
      this.shooter.vx=this.shooter.vy=0; this.done=true;
    } else {
      if(this.shots[other-1]) this.player=other;
      this.resetAim(); this.phase='apuntando';
    }
  }
  draw(p:Pix){
    p.box(0,0,320,240,4);
    for(let i=0;i<185;i++){
      const x=(i*47+5)%317,y=25+(i*61+3)%210;
      p.box(x,y,i%3+1,1,i%4?5:3);
    }
    for(let y=31;y<240;y+=39) {
      p.box(0,y,320,2,3);
      for(let x=(y%5)*16;x<320;x+=80) p.box(x,y,2,39,3);
    }
    p.frame(7,23,306,210,2);
    p.frame(8,24,304,208,5);
    p.ring(160,120,80,7); p.ring(160,120,79,6);
    for(let x=20;x<303;x+=8) p.box(x,222,5,1,7);
    p.box(157,120,7,1,6); p.box(160,117,1,7,6);
    for(const cap of this.caps){
      p.disc(cap.x+1,cap.y+2,6,3); p.disc(cap.x,cap.y,6,8);
      p.ring(cap.x,cap.y,5,9); p.box(cap.x-3,cap.y-1,6,2,6);
    }
    const glint=(b:Ball)=>Math.floor((b.x+b.y)/3)%4-2;
    for(const m of this.marbles){
      p.disc(m.x+1,m.y+2,4,3); p.disc(m.x,m.y,4,m.dorada?11:[13,9,15,10][m.id%4]);
      p.box(m.x+glint(m),m.y-2,2,2,7);
    }
    const s=this.shooter;
    p.disc(s.x+1,s.y+2,5,3); p.disc(s.x,s.y,5,this.player===1?2:12); p.box(s.x+glint(s),s.y-2,3,2,7);
    if(this.phase==='apuntando'||this.phase==='cargando'){
      const rad=this.angle*Math.PI/180;
      for(let d=8;d<=24;d+=4) p.box(s.x+Math.cos(rad)*d,s.y+Math.sin(rad)*d,2,2,d===24?11:7);
    }
    p.box(0,0,320,23,0); p.box(0,22,320,1,5);
    p.text(`J1 ${this.scores[0]} / T${this.shots[0]}`,8,6,this.player===1?11:5);
    if(this.count===2) p.text(`J2 ${this.scores[1]} / T${this.shots[1]}`,8,14,this.player===2?15:5);
    p.center(`RONDA ${this.round}`,160,5,7); p.center(`TURNO J${this.player}`,160,14,15);
    p.text('FUERZA',250,5,7); p.frame(249,13,62,6,4); p.box(251,15,58*this.strength,2,11);
    if(this.noticeTicks || this.phase==='ronda'){
      const s=this.noticeTicks?this.notice:`RONDA ${this.round}`;
      p.box(106,103,108,24,0); p.frame(106,103,108,24,6); p.center(s,160,111,11,2);
    }
  }
}
