import { clamp, dt, num, pair, type Controls, type Fx, type Game, type Pix, type Player } from './core';

const stats = {
  maton: [2,38,100,19,0.4],
  rapido: [1,72,150,17,0.28],
  bruto: [5,26,300,24,0.55],
  jefe: [14,46,1000,26,0.6]
} as const;
type Kind = keyof typeof stats;
type Brawler = { n: Player; x: number; y: number; vx: number; vy: number; corazones: number;
  inv: number; death: number; face: number; action: 'quieto'|'camina'|'salta'|'puno'|'patada'|'herido';
  cuadro: number; attack: number; kick: boolean; stun: number };
type Enemy = { id: number; tipo: Kind; x: number; y: number; pv: number; tell: number;
  rest: number; hold: number; push: number; face: number };
const places = ['MERCADO', 'CANCHA', 'AZOTEAS'];
const floor = 204;
const scrollTicks = 60;

export class Calle implements Game {
  done = false;
  scores = pair();
  private players: Brawler[];
  private enemies: Enemy[] = [];
  private treats: { x: number; y: number; vida: number }[] = [];
  private frame = 0;
  private stop = 0;
  private stage = 1;
  private stageKills = 0;
  private kills = 0;
  private nextBoss = 10;
  private scroll = 0;
  private spawn = 2.3;
  private serial = 0;
  constructor(private count: number, private random: () => number, private fx: Fx) {
    this.players = Array.from({ length: count }, (_, i) => ({
      n: i === 0 ? 1 : 2, x: count === 1 ? 160 : 127 + i*66, y: floor, vx: 0, vy: 0,
      corazones: 5, inv: 0, death: 0, face: i === 0 ? 1 : -1, action: 'quieto', cuadro: 0,
      attack: 0, kick: false, stun: 0
    }));
  }
  state() {
    return {
      fase: this.done ? 'fin' : this.scroll ? 'desplazando' : 'jugando',
      tramo: this.stage, bajasTramo: this.stageKills, t: this.frame/60, hitstop: this.stop,
      jugadores: this.players.map(p => ({
        n:p.n, x:p.x, y:p.y, vx:p.vx, vy:p.vy, corazones:p.corazones, puntaje:this.scores[p.n-1],
        invulnerable:p.inv/60, accion:p.action, cuadro:p.cuadro
      })),
      enemigos: this.enemies.map(e => ({ id:e.id,tipo:e.tipo,x:e.x,y:e.y,pv:e.pv,avisando:e.tell>0 })),
      churros: this.treats.map(c => ({...c}))
    };
  }
  private add(tipo: Kind, x: number, y = floor, hold = 0) {
    this.enemies.push({ id:++this.serial, tipo, x, y, pv:stats[tipo][0]+(tipo === 'jefe' ? 2*Math.floor(this.kills/20) : 0),
      tell:0, rest:0, hold, push:0, face:x>160?-1:1 });
  }
  private countKills(n: number) {
    this.kills += n;
    this.stageKills += n;
  }
  private startScroll() {
    if (this.stageKills >= 8 && !this.scroll) {
      this.scroll = scrollTicks;
      this.fx('avance');
    }
  }
  private boss() {
    if (this.kills >= this.nextBoss) {
      this.add('jefe', this.random()<0.5 ? 4 : 316);
      this.nextBoss += 12;
      this.fx('avance',160,113);
    }
  }
  private hurt(p: Brawler) {
    if (!p.corazones || p.inv) return;
    p.corazones--;
    p.inv = 78;
    p.stun = 11;
    p.attack = 0;
    p.action = 'herido';
    p.vx = p.vy = 0;
    if (!p.corazones) p.death = 60;
    this.fx('danio',p.x,p.y-17);
    this.done = this.players.every(j => !j.corazones);
  }
  fixture(name: string, ...args: unknown[]) {
    const p = this.players[0];
    if (name === 'enemigo' && typeof args[0] === 'string' && Object.hasOwn(stats,args[0])) {
      this.add(args[0] as Kind,p.x+num(args[1]),floor+num(args[2]),60);
    } else if (name === 'bajas') {
      this.countKills(Math.max(0,Math.floor(num(args[0]))));
    } else if (name === 'churro') {
      this.treats.push({ x:p.x+num(args[0]), y:floor, vida:8 });
    } else if (name === 'herir') {
      const target = this.players[num(args[0],1)-1];
      if (target) this.hurt(target);
    }
  }
  tick(input: Controls) {
    if (this.done) return;
    this.frame++;
    for (const p of this.players) {
      if (p.inv) p.inv--;
      if (p.death) p.death--;
    }
    const frozen = this.stop > 0;
    if (frozen) this.stop--;
    if (this.scroll) {
      if (--this.scroll === 0) {
        this.stage = this.stage%3+1;
        this.stageKills %= 8;
        this.enemies = this.enemies.filter(e => e.tipo === 'jefe');
        this.treats = [];
        this.spawn = Math.min(this.spawn,0.8);
        for (const p of this.players) {
          p.x = 63 + 32*(p.n-1); p.y = floor; p.vy = p.vx = 0;
          p.face = 1; p.attack = 0; p.action = 'quieto';
        }
      }
      return;
    }
    if (frozen) return;
    const t = this.frame/60;
    this.boss();
    this.startScroll();
    if (this.scroll) return;
    this.spawn -= dt;
    if (this.spawn <= 0 && this.enemies.length < Math.floor(2+Math.min(3,t/25)+this.count-1)) {
      const r = this.random();
      this.add(t>=25 && r<0.23 ? 'bruto' : t>=10 && r<0.56 ? 'rapido' : 'maton',this.random()<0.5 ? 3 : 317);
      this.spawn = Math.max(0.7,2.3-0.02*t);
    }
    for (const p of this.players) {
      if (!p.corazones) continue;
      if (p.stun) p.stun--;
      const move = Number(input.down(p.n,'derecha'))-Number(input.down(p.n,'izquierda'));
      if (!p.attack && !p.stun) {
        if (move) p.face = move;
        if (input.press(p.n,'arriba') && p.y >= floor) {
          p.vy = -250;
          this.fx('salto',p.x,p.y);
        }
        if (input.press(p.n,'A') || input.press(p.n,'B')) {
          p.kick = input.press(p.n,'B');
          p.attack = 1;
          this.fx(p.kick ? 'fuerte' : 'golpe');
        }
      }
      p.vx = (p.stun ? 0 : move)*95;
      p.x = clamp(p.x + p.vx*dt,8,312);
      if (p.y < floor || p.vy < 0) {
        p.y = Math.min(floor,p.y+p.vy*dt);
        p.vy = p.y === floor ? 0 : p.vy+800*dt;
      }
      p.action = p.stun ? 'herido' : p.attack ? (p.kick?'patada':'puno') : p.y<floor?'salta':move?'camina':'quieto';
      p.cuadro = p.attack ? 2 : p.action === 'camina' ? Math.floor(this.frame/7)%2 : 0;
      if (!p.attack) continue;
      if (p.attack === (p.kick ? 10 : 5)) {
        for (const e of this.enemies) {
          const dx = (e.x-p.x)*p.face;
          if (e.pv <= 0 || dx < -3 || dx > (p.kick ? 28 : 20) || Math.abs(e.y-p.y) >= 26) continue;
          e.pv -= p.kick ? 2 : 1;
          e.push = p.face*(p.kick ? 175 : 100);
          e.tell = 0;
          this.stop = 4;
          this.fx(p.kick?'fuerte':'golpe',e.x,e.y-15);
          if (e.pv <= 0) {
            this.scores[p.n-1] += stats[e.tipo][2];
            this.countKills(1);
            this.startScroll();
            if (e.tipo === 'bruto' || e.tipo === 'jefe') this.treats.push({x:e.x,y:e.y,vida:8});
            this.fx('premio',e.x,e.y-24);
          }
        }
      }
      if (p.attack++ >= (p.kick ? 25 : 17)) p.attack = 0;
    }
    this.enemies = this.enemies.filter(e => e.pv>0);
    this.boss();
    this.treats = this.treats.filter(c => {
      const p = this.players.find(p => p.corazones>0 && p.corazones<5 &&
        Math.abs(p.x-c.x)<12 && Math.abs(p.y-c.y)<15);
      if (p) { p.corazones++; this.fx('premio',c.x,c.y-8); return false; }
      c.vida -= dt;
      return c.vida>0;
    });
    if (this.stop || this.scroll) return;
    for (const e of this.enemies) {
      const live = this.players.filter(p => p.corazones>0);
      if (!live.length) break;
      const p = live.reduce((a,b) => Math.abs(a.x-e.x)<=Math.abs(b.x-e.x) ? a : b);
      const dx = p.x-e.x;
      e.face = dx<0?-1:1;
      if (Math.abs(e.push)>3) {
        e.x = clamp(e.x+e.push*dt,4,316);
        e.push *= 0.82;
        continue;
      }
      if (e.hold>0) { e.hold--; continue; }
      const [,speed,,reach,tell] = stats[e.tipo];
      if (e.tell>0) {
        if (--e.tell===0) {
          e.rest = 24;
          if (Math.abs(dx)<=reach && Math.abs(p.y-e.y)<26) this.hurt(p);
          else this.fx('golpe',e.x+e.face*7,e.y-12);
        }
      } else if (e.rest>0) e.rest--;
      else if (Math.abs(dx)>reach) e.x+=e.face*speed*dt;
      else { e.tell=Math.round(tell*60); this.fx('salto',e.x,e.y-23); }
    }
  }
  draw(p: Pix) {
    if (this.scroll) {
      const x = (scrollTicks-this.scroll)*320/scrollTicks;
      p.offset(-x,0,() => this.scene(p,this.stage));
      p.offset(320-x,0,() => this.scene(p,this.stage+1));
      p.box(109,98,102,25,0); p.frame(109,98,102,25,11); p.center('SIGUE >',160,106,11,2);
    } else {
      this.scene(p,this.stage);
      for (const c of this.treats) {
        p.box(c.x-5,c.y-6,10,4,10); p.box(c.x-4,c.y-7,8,1,7);
        p.box(c.x-2,c.y-5,1,2,6); p.box(c.x+2,c.y-5,1,2,6);
      }
      const sprites = [...this.enemies.map(e => ({y:e.y, f:() => {
        this.actor(p,e.x,e.y,e.face,e.tipo==='jefe'?8:e.tipo==='bruto'?4:e.tipo==='rapido'?10:12,
          e.tell?0:Math.floor(this.frame/8)%2,0,e.tipo==='jefe'||e.tipo==='bruto'?5:0);
        if (e.tell && Math.floor(this.frame/6)%2===0) p.text('!',e.x-1,e.y-39,11);
      }})), ...this.players.map(j => ({y:j.y, f:() => {
        if ((!j.corazones&&!j.death) || (j.inv && Math.floor(this.frame/5)%2)) return;
        if (!j.corazones) { p.box(j.x-9,floor-6,18,6,j.n===1?9:15); return; }
        this.actor(p,j.x,j.y,j.face,j.n===1?9:15,j.cuadro,j.attack?(j.kick?2:1):0,0);
        p.text(`J${j.n}`,j.x-3,j.y-38,j.n===1?11:15);
      }}))];
      sprites.sort((a,b)=>a.y-b.y).forEach(s=>s.f());
    }
    p.box(0,0,320,25,0); p.box(0,24,320,1,4);
    for (const j of this.players) {
      const x = j.n===1?9:241;
      p.text(`J${j.n} ${this.scores[j.n-1]}`,x,5,j.n===1?11:15);
      for (let i=0;i<5;i++) {
        const c=i<j.corazones?9:3, xx=x+8*i;
        p.box(xx,14,2,3,c); p.box(xx+3,14,2,3,c);
        p.box(xx+1,16,3,2,c); p.box(xx+2,18,1,1,c);
      }
    }
    p.center(`${this.stage} / ${places[(this.stage-1)%3]}`,160,5,7);
    for (let i=0;i<8;i++) p.box(137+i*6,15,4,3,i<this.stageKills?11:3);
  }
  private actor(p: Pix,x:number,y:number,f:number,c:number,step:number,attack:number,big:number) {
    const top=y-28-big;
    p.box(x-8,y-1,16,3,2);
    p.box(x-5,top,10,4,0); p.box(x-6,top+4,12,7,6);
    p.box(x+f*3,top+6,2,2,0);
    p.box(x-7,top+11,14,11+big,c);
    p.box(x-6+Number(step===1),y-7,5,7,0); p.box(x+1-Number(step===1)*2,y-7,5,7,0);
    p.box(x-f*7-2,top+13,4,7,6);
    if (attack===1) p.box(x+f*11-5,top+12,10,4,6);
    if (attack===2) p.box(x+f*10-6,y-11,12,5,0);
  }
  private scene(p: Pix, stage:number) {
    const theme=(stage-1)%3;
    p.box(0,0,320,240,theme===0?5:theme===1?14:2);
    p.box(0,72,320,130,theme===0?4:theme===1?12:3);
    for (let i=0;i<10;i++) {
      const h=18+(i*23)%58,x=i*36-7;
      p.box(x,99-h,30,h+38,theme===2?4:3);
      p.box(x+5,96-h,8,3,theme===2?11:5);
      p.box(x+17,105-h,6,6,theme===2?5:4);
    }
    if (theme===0) {
      for (let j=0;j<3;j++) {
        const x=12+j*108;
        p.box(x,112,80,75,2); p.box(x+4,150,72,24,5); p.box(x,133,80,10,7);
        for (let i=0;i<8;i++) p.box(x+i*10,129,5,14,j===1?12:8);
        p.text(['FRUTA','GRA','PAN'][j],x+29,117,7);
        for (let i=0;i<8;i++) p.box(x+8+i*8,158+(i%2)*4,6,4,i%2?10:13);
      }
    } else if (theme===1) {
      for(let x=0;x<320;x+=12) p.box(x,113,1,62,13);
      for(let y=113;y<177;y+=10) p.box(0,y,320,1,13);
      p.frame(113,128,94,52,7); p.frame(118,133,84,47,15);
      p.box(0,181,320,2,15); p.box(0,193,320,2,7);
    } else {
      p.disc(261,55,15,11);
      p.box(0,152,320,30,2);
      for(let x=8;x<320;x+=20) p.box(x,149,3,33,4);
      p.box(40,117,23,17,12); p.box(44,134,15,21,0); p.box(32,124,39,2,13);
      p.box(239,110,4,39,0); p.box(227,114,28,2,15); p.box(229,121,24,2,15);
    }
    p.box(0,202,320,38,2); p.box(0,202,320,2,5); p.box(0,222,320,1,3);
    for(let x=0;x<320;x+=32) { p.box(x,213,17,1,4); p.box(x+12,232,19,1,3); }
  }
}
