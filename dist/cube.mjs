export const DIRS=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
export const AUTO_MS=500;
export const SIZES=[3,5,10];
export function rotate(v,a,d) {
  const b=(a+1)%3,c=(a+2)%3,out=[...v];
  out[b]=-d*v[c]||0;out[c]=d*v[b]||0;return out;
}
export class Cube {
  constructor(size=3){
    if(!SIZES.includes(size))throw new RangeError('Invalid cube size');
    this.size=size;
    const edge=(size-1)/2;
    this.pieces=[];
    for(let x=-edge;x<=edge;x++)for(let y=-edge;y<=edge;y++)for(let z=-edge;z<=edge;z++){
      const p=[x,y,z]; if(!p.some(v=>Math.abs(v)===edge))continue;
      this.pieces.push({p,normals:DIRS.filter(n=>n.some((v,i)=>v&&p[i]===v*edge)).map(n=>({home:n,now:n}))});
    }
    this.history=[];
  }
  layer(move){return this.pieces.filter(q=>q.p[move.a]===move.l)}
  turn(m,remember=true){
    for(const q of this.layer(m)){q.p=rotate(q.p,m.a,m.d);for(const n of q.normals)n.now=rotate(n.now,m.a,m.d)}
    if(remember){this.history.push({...m});if(this.solved())this.history.length=0}
  }
  solved(){
    const colors=Array(6).fill(null), counts=Array(6).fill(0);
    for(const q of this.pieces)for(const {now,home} of q.normals){
      const a=now[0]?0:now[1]?1:2, f=2*a+(now[a]<0?1:0);
      if(colors[f]&&colors[f]!==home)return false;
      colors[f]=home;counts[f]++;
    }
    return new Set(colors).size===6&&counts.every(n=>n===this.size*this.size);
  }
  undoPlan(){return this.history.slice().reverse().map(m=>({...m,d:-m.d}))}
}
export function randomMoves(n=22,rng=Math.random,size=3){
  const edge=(size-1)/2;let out=[],a=-1;
  for(let i=0;i<n;i++){
    a=a<0?Math.floor(rng()*3):(a+1+Math.floor(rng()*2))%3;
    const l=size===3?(rng()<.5?-1:1):Math.floor(rng()*size)-edge;
    out.push({a,l,d:rng()<.5?-1:1});
  }
  return out;
}
