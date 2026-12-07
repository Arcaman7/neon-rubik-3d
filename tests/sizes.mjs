import assert from 'node:assert/strict';
import {Cube,DIRS,SIZES,randomMoves} from '../dist/cube.mjs';
let seed=832;const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
function snapshot(c){return JSON.stringify(c.pieces);}
function check(c){
 const N=c.size,E=(N-1)/2;
 assert.equal(c.pieces.length,N**3-(N-2)**3);
 assert.equal(new Set(c.pieces.map(q=>q.p.join(','))).size,c.pieces.length);
 for(const d of DIRS)assert.equal(c.pieces.flatMap(q=>q.normals).filter(n=>n.now.every((x,i)=>x===d[i])).length,N*N);
 for(const q of c.pieces)for(const {now} of q.normals)assert(now.some((v,i)=>v&&q.p[i]===v*E));
}
for(const n of SIZES){
 const edge=(n-1)/2;const c=new Cube(n),init=snapshot(c);check(c);assert(c.solved());
 for(let a=0;a<3;a++)for(let l=-edge;l<=edge;l++)for(const d of [-1,1]){
  const m={a,l,d};assert.equal(c.layer(m).length,Math.abs(l)===edge?n*n:4*n-4);
  c.turn(m);assert(!c.solved());check(c);
  c.turn({...m,d:-d});assert(c.solved());assert.equal(snapshot(c),init);
 }
 for(let trial=0;trial<18;trial++){
  const moves=randomMoves(35,rnd,n);assert(moves.some(m=>Math.abs(m.l)===edge)||n>3);
  assert(moves.every(m=>Math.abs(m.l)<=edge&&Number.isInteger(m.l+edge)));
  for(const m of moves)c.turn(m);
  c.turn({a:2,l:-edge+1,d:-1});
  assert(!c.solved());check(c);for(const move of c.undoPlan()){c.turn(move,false);c.history.pop();}
  assert(c.solved());assert.equal(snapshot(c),init);assert.equal(c.history.length,0);
 }
 for(let l=-edge;l<=edge;l++)c.turn({a:1,l,d:1});assert(c.solved());assert.equal(c.history.length,0);
 console.log('PASS '+n+'×'+n+': '+(6*n*n)+' stickers, '+(6*n)+' moves, rotations, scrambles, and inverses.');
}
