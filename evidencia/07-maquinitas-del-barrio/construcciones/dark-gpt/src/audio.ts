import type { Cue } from './core';

const motifs=[
  { beat:8, root:43, chords:[0,0,5,3,0,7,5,3], lead:[12,-1,15,17,-1,15,10,-1,12,12,-1,19,17,-1,15,-1] },
  { beat:9, root:45, chords:[0,5,2,7,0,4,5,7], lead:[19,-1,16,-1,14,16,21,-1,19,16,-1,14,12,-1,16,-1] },
  { beat:10,root:41, chords:[0,3,5,0,8,5,3,7], lead:[12,15,-1,14,-1,10,12,-1,7,-1,10,12,-1,15,-1,14] }
];
const effects:Record<Cue,[number,number,number,number]> = {
  encender:[76,84,.26,0],elegir:[66,73,.09,1],insertar:[52,40,.19,2],
  inicio:[63,79,.23,0],salto:[57,74,.12,1],golpe:[44,35,.09,3],fuerte:[50,29,.18,3],
  danio:[60,29,.25,1],premio:[79,96,.2,1],avance:[61,82,.28,0],
  rebote:[49,63,.12,2],pop:[88,51,.12,1],escape:[64,40,.2,1],
  tiro:[38,60,.16,2],choque:[79,60,.065,3],fin:[60,38,.42,0]
};
const hz=(m:number)=>440*2**((m-69)/12);
type Voice={source:AudioScheduledSourceNode; amp:GainNode; oscillator?:OscillatorNode};
export class Audio {
  private ctx:AudioContext|null=null;
  private noise:AudioBuffer|null=null;
  private lanes:(Voice|null)[]=[null,null,null,null];
  muted=false;
  get count(){ return this.lanes.filter(Boolean).length; }
  unlock(){
    if(this.muted) return;
    if(!this.ctx){
      this.ctx=new AudioContext();
      this.noise=this.ctx.createBuffer(1,this.ctx.sampleRate,this.ctx.sampleRate);
      const samples=this.noise.getChannelData(0);
      let noise=0x3ce5;
      for(let i=0;i<samples.length;i++){
        noise=(Math.imul(noise,1664525)+1013904223)|0;
        samples[i]=noise/2147483648;
      }
    }
    if(this.ctx.state==='suspended') void this.ctx.resume().catch(()=>{
      if(this.ctx?.state==='closed') { this.ctx=null; this.noise=null; }
    });
  }
  silence(){
    if(!this.ctx) return;
    const now=this.ctx.currentTime;
    for(const v of this.lanes) if(v){
      v.amp.gain.cancelScheduledValues(now);
      v.amp.gain.setTargetAtTime(0,now,.004);
    }
  }
  effect(cue:Cue){
    const [start,end,dur,lane]=effects[cue];
    this.note(lane,start,dur,lane===3?.045:.038,end,true);
  }
  music(cart:number,tick:number){
    const m=motifs[cart];
    if(tick%m.beat) return;
    const step=(tick/m.beat)%128, i=step%16, root=m.root+m.chords[Math.floor(step/16)];
    const lead=m.lead[i];
    if(lead>=0) this.note(0,root+12+lead+(step>=96 && i%4===0?2:0),.093,.016);
    if(i%4===2) this.note(1,root+19+(i===14?5:0),.105,.009);
    if(i%4===0) this.note(2,root+(i===8?7:0),.17,.028);
    if(i%4===0 || i===7 || i===13) this.note(3,0,.045,.013);
  }
  private note(lane:number,midi:number,dur:number,volume:number,end=midi,priority=false){
    const ctx=this.ctx;
    if(!ctx || this.muted || ctx.state==='closed') return;
    const t=ctx.currentTime;
    const old=this.lanes[lane];
    if(old){
      if(priority){
        old.amp.gain.cancelScheduledValues(t);
        old.amp.gain.setValueAtTime(volume,t);
        old.amp.gain.exponentialRampToValueAtTime(.0001,t+dur);
        if(old.oscillator){
          old.oscillator.frequency.cancelScheduledValues(t);
          old.oscillator.frequency.setValueAtTime(hz(midi),t);
          old.oscillator.frequency.exponentialRampToValueAtTime(hz(end),t+dur);
        }
        old.source.stop(t+dur+.01);
      }
      return;
    }
    const amp=ctx.createGain();
    let source:AudioScheduledSourceNode, oscillator:OscillatorNode|undefined;
    if(lane===3){
      const b=ctx.createBufferSource(); b.buffer=this.noise; b.loop=true; source=b;
    } else {
      oscillator=ctx.createOscillator(); oscillator.type=lane===2?'triangle':'square';
      oscillator.frequency.setValueAtTime(hz(midi),t);
      oscillator.frequency.exponentialRampToValueAtTime(hz(end),t+dur);
      source=oscillator;
    }
    amp.gain.setValueAtTime(.0001,t);
    amp.gain.linearRampToValueAtTime(volume,t+.008);
    amp.gain.exponentialRampToValueAtTime(.0001,t+dur);
    source.connect(amp).connect(ctx.destination);
    this.lanes[lane]={source,amp,oscillator};
    source.onended=()=>{
      this.lanes[lane]=null; source.disconnect(); amp.disconnect();
    };
    source.start(t); source.stop(t+dur+.01);
  }
}
