import assert from 'node:assert/strict';
const noop=()=>{}, gradient={addColorStop:noop};
const ctx=new Proxy({}, {get(o,k){return o[k]??(
 k==='createImageData'?((w,h)=>({data:new Uint8ClampedArray(w*h*4)})):
 ['createRadialGradient','createLinearGradient'].includes(k)?(()=>gradient):noop);
 },set(o,k,v){o[k]=v;return true;}});
class Node {
 constructor(){this.listeners={};this.style={};this.dataset={};this.attributes={};this.clientWidth=780;this.clientHeight=640;this.textContent='';}
 append(...n){this.children=(this.children??[]).concat(n);}
 setAttribute(k,v){this.attributes[k]=v;}
 addEventListener(k,f){(this.listeners[k]??=[]).push(f);}
 emit(k,e){for(const f of this.listeners[k]??[])f({preventDefault:noop,...e});}
 getBoundingClientRect(){return {left:0,top:0,width:780,height:640};}
 setPointerCapture(id){this.capture=id;}
 hasPointerCapture(id){return this.capture===id;}
 releasePointerCapture(){this.capture=null;}
 getContext(kind){return kind==='2d'?ctx:null;}
}
const v=new Node(), m=new Map([['#view',v]]), size=[3,5,10].map(n=>Object.assign(new Node(),{dataset:{size:String(n)}}));
const dirs=['left','up','down','right'].map(d=>Object.assign(new Node(),{dataset:{dir:d}}));
const element=k=>{if(!m.has(k))m.set(k,new Node());return m.get(k);};
element('#status').lastElementChild=new Node();
globalThis.document=Object.assign(new Node(),{createElement:()=>new Node(),createElementNS:()=>new Node(),querySelector:element,querySelectorAll:s=>s==='.direction'?dirs:size});
globalThis.window={devicePixelRatio:1};
globalThis.ResizeObserver=class{observe(){}};
let raf;
globalThis.requestAnimationFrame=f=>{raf=f;};
await import('../dist/app.js');
const status=()=>element('#status').lastElementChild.textContent;
const tick=(steps,dt=100)=>{const now=performance.now();for(let i=1;i<=steps;i++)raf(now+i*dt);};
for(const [i,n] of [3,5,10].entries()){
 size[i].onclick();assert.equal(size[i].attributes['aria-pressed'],'true');assert.equal(v.children[0].attributes['aria-label'].slice(-(''+n+' на '+n).length),n+' на '+n);
 tick(1);
 assert.equal(status(),'Собран');
 for(const [x,y] of [[322,374],[320,350],[300,360],[350,340],[335,385],[390,310],[430,410]]){
  v.emit('pointerdown',{button:0,pointerId:1,clientX:x,clientY:y});
  v.emit('pointerup',{button:0,pointerId:1,clientX:x,clientY:y});
  if(element('#selection').textContent!=='Квадрат не выбран')break;
 }
 assert.notEqual(element('#selection').textContent,'Квадрат не выбран');assert(dirs.every(d=>!d.disabled));
 dirs[3].onclick();tick(4);assert.equal(status(),'Не собран');assert.equal(element('#counter').textContent,'1 ход');
}
size[0].onclick();assert.equal(status(),'Не собран');assert.equal(element('#counter').textContent,'1 ход');
for(const [i,n] of [3,5,10].entries()){
 size[i].onclick();
 assert.equal(status(),'Не собран');assert.equal(element('#counter').textContent,'1 ход');
 element('#scramble').onclick();assert(size.every(b=>b.disabled));tick(50);
 assert.equal(status(),'Не собран');
 element('#solve').onclick();assert.match(status(),/Собираю:/);tick(50,600);
 assert.equal(status(),'Собран');assert(element('#solve').disabled);
 console.log('PASS '+n+'×'+n+': rendered frames, tile hit, manual move, independent switching, scramble, auto-solve.');
}
