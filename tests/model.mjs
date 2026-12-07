import assert from 'node:assert/strict';
import {Cube,AUTO_MS,randomMoves} from '../dist/cube.mjs';
assert.equal(AUTO_MS,500);
const snap=c=>JSON.stringify(c.pieces);
let seed=3551;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
for(let axis=0;axis<3;axis++)for(let layer=-1;layer<=1;layer++)for(const d of [-1,1]){
 const c=new Cube(),base=snap(c),m={a:axis,l:layer,d};
 assert.equal(c.pieces.length,26);
 assert.equal(c.pieces.reduce((a,p)=>a+p.normals.length,0),54);
 assert.equal(c.layer(m).length,layer===0?8:9);
 c.turn(m);assert(!c.solved());c.turn({...m,d:-d});assert.equal(snap(c),base);
 for(let i=0;i<4;i++)c.turn(m);
 assert.equal(snap(c),base);assert.equal(c.history.length,0);
}
for(let n=0;n<100;n++){
 const c=new Cube(),base=snap(c),scr=randomMoves(22,rand);assert.equal(scr.length,22);
 for(const m of scr)c.turn(m);
 assert(!c.solved());
 for(let i=0;i<10;i++)c.turn({a:i%3,l:i%3-1,d:i%2?1:-1});
 const solution=c.undoPlan();
 for(const m of solution){c.turn(m,false);c.history.pop();}
 assert(c.solved());assert.equal(snap(c),base);assert.equal(c.history.length,0);
}
console.log('54 stickers; 18 directional layer moves; 100 scramble + manual-play + solve cycles.');
