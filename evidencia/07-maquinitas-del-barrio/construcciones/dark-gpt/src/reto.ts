import { ids, type Cart } from './core';

const alphabet='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const letters=['B','A','C'];
function encode(n:number,len:number) {
  let s='';
  for(let i=0;i<len;i++){ s=alphabet[n%31]+s; n=Math.floor(n/31); }
  return s;
}
const decode=(s:string)=>[...s].reduce((n,c)=>n*31+alphabet.indexOf(c),0);
const check=(s:string)=>encode([...s].reduce((n,c,i)=>n+(i+1)*alphabet.indexOf(c),0)%961,2);
export const challengeCode=(cart:Cart,seed:number,score?:number)=>{
  const payload=letters[ids.indexOf(cart)]+encode(seed,7)+(score===undefined?'':encode(score,5));
  return `${score===undefined?'MQ':'MQR'}-${payload}-${check(payload)}`;
};
export function readCode(s:string){
  const raw=s.replace(/[\s-]/g,'');
  if (!/^[a-zA-Z0-9]+$/.test(raw)) return null;
  const flat=raw.toUpperCase();
  const result=flat.length===18 && flat.startsWith('MQR');
  if(!result && (flat.length!==12 || !flat.startsWith('MQ'))) return null;
  const payload=flat.slice(result?3:2,-2);
  if([...payload].some(c=>!alphabet.includes(c)) || check(payload)!==flat.slice(-2)) return null;
  const cart=ids[letters.indexOf(payload[0])];
  const seed=decode(payload.slice(1,8)), score=result?decode(payload.slice(8)):null;
  if(!cart || seed>4294967295 || (score!==null && score>10000000)) return null;
  return {cart,seed,score,code:challengeCode(cart,seed)};
}

type Official={codigo:string;puntaje:number};
export class Save {
  backing:'local'|'memoria'='local';
  records:Record<Cart,number>={callebravo:0,acropop:0,canicazo:0};
  mute=false;
  private officials: Official[]=[];
  constructor(private notify:()=>void){
    this.mute=this.get('mute')==='1';
    for(const id of ids){
      const value=this.get(`best.${id}`);
      if(value && /^\d+$/.test(value) && Number.isSafeInteger(Number(value))) this.records[id]=Number(value);
    }
    const raw=this.get('retos');
    if(raw){
      try {
        const data:unknown=JSON.parse(raw);
        if(Array.isArray(data)){
          for(const item of data){
            if(!item || typeof item.codigo!=='string' || typeof item.puntaje!=='number' ||
              !Number.isInteger(item.puntaje) || item.puntaje<0 || item.puntaje>10000000) continue;
            const code=readCode(item.codigo);
            if(code && code.score===null && !this.officials.some(o=>o.codigo===code.code))
              this.officials.push({codigo:code.code,puntaje:item.puntaje});
          }
          this.officials=this.officials.slice(-200);
        }
      } catch (e) {
        if(!(e instanceof SyntaxError)) throw e;
      }
    }
  }
  private fail(){ this.backing='memoria'; this.notify(); }
  private get(key:string){
    try { return localStorage.getItem(`maquinitas.v1.${key}`); }
    catch { this.fail(); return null; }
  }
  private write(key:string,value:string){
    if(this.backing==='memoria') return;
    try { localStorage.setItem(`maquinitas.v1.${key}`,value); }
    catch { this.fail(); }
  }
  toggle(){
    this.mute=!this.mute;
    this.write('mute',this.mute?'1':'0');
  }
  best(cart:Cart,score:number) {
    if(score<=this.records[cart]) return false;
    this.records[cart]=score; this.write(`best.${cart}`,String(score)); return true;
  }
  official(code:string){ return this.officials.find(o=>o.codigo===code)?.puntaje; }
  finish(code:string,score:number){
    if(this.official(code)!==undefined) return;
    this.officials.push({codigo:code,puntaje:score});
    if(this.officials.length>200) this.officials.shift();
    this.write('retos',JSON.stringify(this.officials));
  }
}
