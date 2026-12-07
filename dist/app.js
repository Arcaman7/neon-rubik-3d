import * as T from './vendor/three.js';
import {RoundedBoxGeometry} from './vendor/RoundedBoxGeometry.js';
import {Cube,DIRS,SIZES,AUTO_MS,randomMoves} from './cube.mjs';

const $=s=>document.querySelector(s), view=$('#view'), controls=[...document.querySelectorAll('.direction')], sizeButtons=[...document.querySelectorAll('.size')];
let cube=null, size=3, scale=1;const games=new Map();
let renderer, software=false;
try {renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});}
catch {software=true;renderer=canvasRenderer();}
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.7));renderer.setClearColor(0,0);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.27;view.append(renderer.domElement);
const canvas=renderer.domElement,scene=new T.Scene(),camera=new T.PerspectiveCamera(33,1,.1,80);
canvas.setAttribute('aria-label','Интерактивный кубик Рубика 3 на 3');canvas.setAttribute('role','img');
const V=(a)=>new T.Vector3(...a), Z=V([0,0,1]), SP=1.036;
let theta=.50,phi=1.10,zoom=9.6,changed=true;
function positionCam(){
  camera.position.setFromSphericalCoords(zoom,phi,theta);camera.lookAt(0,0,0);camera.updateMatrixWorld();changed=true;
}
function resize(){const w=view.clientWidth,h=view.clientHeight;if(!w||!h)return;camera.aspect=w/h;camera.fov=T.MathUtils.radToDeg(2*Math.atan(Math.tan(T.MathUtils.degToRad(16.5))/Math.min(1,camera.aspect/.92)));camera.updateProjectionMatrix();renderer.setSize(w,h);changed=true;}
new ResizeObserver(resize).observe(view);resize();positionCam();
function envMap(){
  const cn=document.createElement('canvas');cn.width=512;cn.height=256;const c=cn.getContext('2d');
  const g=c.createLinearGradient(0,0,0,256);
  g.addColorStop(0,'#616d84');g.addColorStop(.4,'#213044');g.addColorStop(.67,'#101929');g.addColorStop(1,'#080914');c.fillStyle=g;c.fillRect(0,0,512,256);
  for(const [x,y,w,h,co] of [[35,48,128,29,'#f1f8ff'],[295,55,95,28,'#b3d8ff'],[200,130,26,75,'#9b95ff'],[421,112,64,9,'#73deff'],[102,174,87,9,'#4e8daf'],[382,85,12,65,'#d4f7ff']]){
    c.fillStyle=co;c.shadowColor=co;c.shadowBlur=16;c.fillRect(x,y,w,h);
  }
  const t=new T.CanvasTexture(cn);t.colorSpace=T.SRGBColorSpace;t.mapping=T.EquirectangularReflectionMapping;
  const pm=new T.PMREMGenerator(renderer);const rt=pm.fromEquirectangular(t);scene.environment=rt.texture;pm.dispose();t.dispose();
}
if(!software)envMap();
function lamp(color,intensity,x,y,z){const d=new T.DirectionalLight(color,intensity);d.position.set(x,y,z);scene.add(d);}
lamp(0xe4efff,2.4,4,7,5);lamp(0x75baff,1.15,-3,2,4);lamp(0x8dafff,1.6,2,3,-4);lamp(0xdac6ff,.7,-3,-1,-2);scene.add(new T.HemisphereLight(0xc5ddff,0x354257,1.4));

const root=new T.Group();scene.add(root);
const GRID=26;
const grid=new T.GridHelper(GRID,52,0x2d5871,0x2d4b5a);grid.position.y=-1.85;grid.material.transparent=true;grid.material.opacity=.13;grid.material.depthWrite=false;scene.add(grid);
const rings=[1.93,2.06,2.38];
for(let i=0;i<rings.length;i++){
  const pts=[], r=rings[i];for(let j=0;j<128;j++){const a=j*Math.PI/64;pts.push(new T.Vector3(Math.cos(a)*r,-1.84,Math.sin(a)*r));}
  const ln=new T.LineLoop(new T.BufferGeometry().setFromPoints(pts),new T.LineBasicMaterial({color:i===1?0x73cbe8:0x4ab6db,transparent:true,opacity:i===1?.26:.15,depthWrite:false}));scene.add(ln);
}
const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=128;
const sc=shadowCanvas.getContext('2d'),sg=sc.createRadialGradient(64,64,4,64,64,64);
sg.addColorStop(0,'rgba(0,0,0,.60)');sg.addColorStop(.5,'rgba(0,0,0,.30)');sg.addColorStop(1,'rgba(0,0,0,0)');sc.fillStyle=sg;sc.fillRect(0,0,128,128);
const shadow=new T.Mesh(new T.PlaneGeometry(6.6,6.6),new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=-1.82;scene.add(shadow);

function brushed(){
  const cn=document.createElement('canvas');cn.width=256;cn.height=256;const cx=cn.getContext('2d'), im=cx.createImageData(256,256);let seed=18403;const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let y=0;y<256;y++){const row=rnd()*35;
    for(let x=0;x<256;x++){const i=4*(y*256+x),v=Math.min(255,168+row+rnd()*14+Math.cos(x*.055+y*.06)*9);im.data[i]=im.data[i+1]=im.data[i+2]=v;im.data[i+3]=255;}
  }
  cx.putImageData(im,0,0);const map=new T.CanvasTexture(cn);map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return map;
}
const brush=brushed();
const bodyGeo=new RoundedBoxGeometry(.963,.963,.963,3,.079),rimGeo=new RoundedBoxGeometry(.821,.821,.045,3,.020), plateGeo=new RoundedBoxGeometry(.751,.751,.036,3,.016);
const coreMat=new T.MeshPhysicalMaterial({color:0x344653,metalness:.83,roughness:.29,clearcoat:.32,clearcoatRoughness:.35,envMapIntensity:1.55});
const colors=[0xf73816,0xdf2459,0xc3e1ff,0xeab429,0x0caa76,0x265de4];
const neonColors=[0xff5726,0xff347e,0xbce9ff,0xffd641,0x20ffbd,0x4f83ff];
const brightCores=[0xffc7a2,0xffa4c6,0xe5f9ff,0xfff0a6,0xa0ffe4,0xb4ccff];
function glowMap(){
  const cn=document.createElement('canvas');cn.width=cn.height=128;
  const x=cn.getContext('2d');x.strokeStyle='#fff';x.lineWidth=2;
  for(const [blur,alpha] of [[11,.55],[5,.32],[2,.45]]){
    x.save();x.globalAlpha=alpha;x.shadowColor='#fff';x.shadowBlur=blur;
    x.beginPath();x.roundRect(15,15,98,98,14);x.stroke();x.restore();
  }
  return new T.CanvasTexture(cn);
}
const sharedGlow=software?null:glowMap();
const glowGeo=software?null:new T.PlaneGeometry(1.055,1.055);
const halos=software?[]:neonColors.map(color=>new T.MeshBasicMaterial({map:sharedGlow,color,transparent:true,opacity:.8,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));

const paletteNames=['Оранжевый','Красный','Белый','Жёлтый','Зелёный','Синий'];

const hitMeshes=[], batches=[];
const rMats=neonColors.map((c,i)=>new T.MeshStandardMaterial({color:brightCores[i],emissive:c,emissiveIntensity:1.04,metalness:.21,roughness:.27}));
const pMats=colors.map(c=>new T.MeshPhysicalMaterial({color:c,map:brush,metalness:.59,roughness:.33,clearcoat:.70,clearcoatRoughness:.20,envMapIntensity:1.43,emissive:c,emissiveIntensity:.12}));
const outlineGeo=new T.EdgesGeometry(new T.BoxGeometry(.993,.993,.993));
const ghostMat=new T.LineBasicMaterial({color:0x86dfff,transparent:true,opacity:.38,depthWrite:false});
const activeMat=new T.LineBasicMaterial({color:0xcaeeff,transparent:true,opacity:.9,depthWrite:false});
const overlayGeo=new T.EdgesGeometry(new T.BoxGeometry(.789,.789,.045));
const selectMark=new T.LineSegments(overlayGeo,activeMat);selectMark.visible=false;
function buildBoard(){
  selectMark.removeFromParent();root.clear();hitMeshes.length=0;
  for(const b of batches){scene.remove(b.instance);b.instance.dispose();}
  batches.length=0;
  const useBatches=!software&&size>=5, cache=new Map();
  function use(mesh){
    if(!useBatches)return mesh;
    mesh.visible=false;
    let batch=cache.get(mesh.material);
    if(!batch){batch={mesh,list:[]};cache.set(mesh.material,batch);}
    batch.list.push(mesh);return mesh;
  }
  for(const q of cube.pieces){
    q.group=new T.Group();q.group.position.copy(V(q.p).multiplyScalar(SP*scale));q.group.scale.setScalar(scale);if(q.pose)q.group.quaternion.copy(q.pose);root.add(q.group);
    const body=use(new T.Mesh(bodyGeo,coreMat));q.group.add(body);hitMeshes.push(body);
    q.guide=new T.LineSegments(outlineGeo,ghostMat);q.guide.visible=false;q.guide.renderOrder=2;q.group.add(q.guide);
    for(const n of q.normals){
      const idx=DIRS.indexOf(n.home);const flat=new T.Group();flat.quaternion.setFromUnitVectors(Z,V(n.home));flat.position.copy(V(n.home).multiplyScalar(.468));q.group.add(flat);
      const rim=use(new T.Mesh(rimGeo,rMats[idx]));rim.position.z=.024;flat.add(rim);
      if(!software){const aura=use(new T.Mesh(glowGeo,halos[idx]));aura.position.z=.044;aura.renderOrder=1;flat.add(aura);}
      const plate=use(new T.Mesh(plateGeo,pMats[idx]));plate.position.z=.050;plate.userData={q,n,idx,flat};flat.add(plate);hitMeshes.push(plate);
    }
  }
  for(const {mesh,list} of cache.values()){
    const instance=new T.InstancedMesh(mesh.geometry,mesh.material,list.length);instance.instanceMatrix.setUsage(T.DynamicDrawUsage);
    instance.frustumCulled=false;instance.renderOrder=mesh.renderOrder;
    scene.add(instance);batches.push({instance,list});
  }
}
function syncBatches(){
  if(!batches.length)return;
  root.updateMatrixWorld(true);
  for(const {instance,list} of batches){
    list.forEach((mesh,i)=>instance.setMatrixAt(i,mesh.matrixWorld));
    instance.instanceMatrix.needsUpdate=true;
  }
}
function setMode(n){
  if(mode!=='idle'||gesture||!SIZES.includes(n)||cube?.size===n)return;
  if(cube)games.get(size).turnCount=turnCount;
  selected=null;hoverMove=null;
  size=n;scale=3/n;
  if(!games.has(n))games.set(n,{cube:new Cube(n),turnCount:0});
  ({cube,turnCount}=games.get(n));
  canvas.setAttribute('aria-label','Интерактивный кубик Рубика '+n+' на '+n);
  buildBoard();highlight();updateUI();
}
let selected=null,hoverMove=null,mode='idle',anim=null,turnCount=0,orbitMode=false,gesture=null;
let moveQueue=[];
const plural=(n)=>n%100>=11&&n%100<=14?'ходов':n%10===1?'ход':n%10>=2&&n%10<=4?'хода':'ходов';
function updateUI(){
  const full=cube.solved(), busy=mode!=='idle';
  const display=mode==='solve'?['Собираю: '+(moveQueue.length+(anim?1:0))+' осталось','busy']:
    mode==='scramble'?['Перемешиваю…','busy']:full?['Собран','solved']:['Не собран','play'];
  const status=$('#status');
  if(status.lastElementChild.textContent!==display[0])status.lastElementChild.textContent=display[0];
  status.dataset.state=display[1];
  controls.forEach(b=>b.disabled=busy||!selected||orbitMode);
  for(const b of sizeButtons){b.disabled=busy||!!gesture;b.setAttribute('aria-pressed',String(Number(b.dataset.size)===size));}
  $('#scramble').disabled=busy;$('#solve').disabled=busy||full||!cube.history.length;
  $('#selection').textContent=selected?paletteNames[selected.idx]+' квадрат':'Квадрат не выбран';
  $('#counter').textContent=turnCount+' '+plural(turnCount);
  $('#gesture').textContent=orbitMode?'Потяни, чтобы осмотреть':selected?'Голубым показаны слои поворота':'Выбери цветной квадрат';
  $('#orbit').setAttribute('aria-pressed',String(orbitMode));
  view.dataset.orbit=String(orbitMode||gesture?.kind==='orbit');
}
function axisVectors(){
  if(!selected)return [];
  const n=selected.n.now,xyz=selected.q.p;const origin=V(xyz).multiplyScalar(SP*scale).addScaledVector(V(n),.52*scale),o=origin.clone().project(camera);
  return [0,1,2].filter(a=>n[a]===0).map(a=>{
    const unit=new T.Vector3().setComponent(a,1);
    const f=origin.clone().addScaledVector(unit,.65*scale).project(camera);
    let dx=(f.x-o.x)*view.clientWidth,dy=-(f.y-o.y)*view.clientHeight;
    const L=Math.hypot(dx,dy)||1;return {axis:a,dx:dx/L,dy:dy/L};
  });
}
function directionMove(dx,dy,byButton=false){
  if(!selected)return null;
  let t=axisVectors();
  if(byButton) {
    t.sort((a,b)=>(Math.abs(b.dx)-Math.abs(b.dy))-(Math.abs(a.dx)-Math.abs(a.dy)));
    t=Math.abs(dx)>Math.abs(dy)?[t[0]]:[t[1]];
  }
  let best=null,mag=-1;
  for(const i of t){const dot=i.dx*dx+i.dy*dy;if(Math.abs(dot)>mag){mag=Math.abs(dot);best={...i,dir:Math.sign(dot)||1}}}
  if(!best)return null;
  const n=V(selected.n.now), tangent=new T.Vector3().setComponent(best.axis,best.dir);
  const ax=new T.Vector3().crossVectors(n,tangent);
  const a=[0,1,2].find(i=>Math.abs(ax.getComponent(i))>.5);
  return {a,l:selected.q.p[a],d:Math.sign(ax.getComponent(a))};
}
const same=(m,o)=>!!m&&!!o&&m.a===o.a&&m.l===o.l&&m.d===o.d;
function highlight(move=null){
  hoverMove=move;const alt=selected&&[0,1,2].filter(a=>selected.n.now[a]===0);
  for(const q of cube.pieces){
    q.guide.visible=!!(selected&&(move?q.p[move.a]===move.l:alt.some(a=>q.p[a]===selected.q.p[a])));
    q.guide.material=move?activeMat:ghostMat;
  }
  selectMark.visible=!!selected;
  if(selected){selected.flat.add(selectMark);selectMark.position.z=.056;}else selectMark.removeFromParent();
  changed=true;
}
function clearSelect(){selected=null;highlight();updateUI();}
const axis=new T.Vector3();
function startMove(m,ms,now){
  const g=new T.Group();root.add(g);const pieces=cube.layer(m);
  for(const q of pieces)g.attach(q.group);
  anim={m,ms,start:now,pieces,g};changed=true;
}
function endMove(){
  const {m,pieces,g}=anim;
  g.setRotationFromAxisAngle(axis.set(0,0,0).setComponent(m.a,1),m.d*Math.PI/2);
  g.updateMatrixWorld(true);
  for(const q of pieces) root.attach(q.group);
  root.remove(g);
  cube.turn(m,mode!=='solve');
  for(const q of pieces){q.group.position.copy(V(q.p).multiplyScalar(SP*scale));q.group.quaternion.normalize();if(!q.pose)q.pose=new T.Quaternion();q.pose.copy(q.group.quaternion);}
  if(mode==='solve')cube.history.pop();
  if(mode==='manual')turnCount++;
  const next=anim.start+anim.ms;anim=null;
  if(moveQueue.length) startMove(moveQueue.shift(),mode==='solve'?AUTO_MS:91,next);
  else mode='idle';
  updateUI();
}
function frame(now){
  if(anim){
    const t=Math.max(0,Math.min((now-anim.start)/anim.ms,1));
    const s=t*t*(3-2*t);
    anim.g.setRotationFromAxisAngle(axis.set(0,0,0).setComponent(anim.m.a,1),anim.m.d*s*Math.PI/2);
    changed=true;
    if(t>=1)endMove();
  }
  if(changed){syncBatches();renderer.render(scene,camera);changed=false;}
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
function begin(kind,moves){
  if(mode!=='idle'||!moves.length)return;
  clearSelect();moveQueue=moves.slice(1);mode=kind;startMove(moves[0],kind==='solve'?AUTO_MS:kind==='scramble'?91:250,performance.now());updateUI();
}
$('#scramble').onclick=()=>{if(mode!=='idle')return;turnCount=0;begin('scramble',randomMoves({3:22,5:27,10:34}[size],Math.random,size));};
for(const b of sizeButtons)b.onclick=()=>setMode(Number(b.dataset.size));
$('#solve').onclick=()=>begin('solve',cube.undoPlan());
$('#camera').onclick=()=>{theta=.50;phi=1.10;zoom=9.6;positionCam();highlight();};
$('#orbit').onclick=()=>{orbitMode=!orbitMode;clearSelect();};
const dirs={left:[-1,0],right:[1,0],up:[0,-1],down:[0,1]};
for(const b of controls){
  const act=()=>directionMove(...dirs[b.dataset.dir],true);
  b.addEventListener('pointerenter',()=>{if(!b.disabled)highlight(act())});
  b.addEventListener('pointerleave',()=>highlight());
  b.addEventListener('focus',()=>{if(!b.disabled)highlight(act())});
  b.addEventListener('blur',()=>highlight());
  b.onclick=()=>{const m=act();if(m)begin('manual',[m]);};
}
document.addEventListener('keydown',e=>{
  if(!selected||mode!=='idle'||orbitMode||!/^Arrow/.test(e.key))return;
  const d=dirs[e.key.slice(5).toLowerCase()];if(d){e.preventDefault();const m=directionMove(...d,true);if(m)begin('manual',[m]);}
});
const ray=new T.Raycaster();
function pick(x,y){
  const r=canvas.getBoundingClientRect();camera.updateMatrixWorld();scene.updateMatrixWorld(true);
  ray.setFromCamera(new T.Vector2((x-r.left)/r.width*2-1,-((y-r.top)/r.height)*2+1),camera);
  const hit=ray.intersectObjects(hitMeshes,false)[0]?.object.userData;return hit?.q?hit:null;
}
view.addEventListener('pointerdown',e=>{
  if(gesture||e.button>1)return;
  e.preventDefault();
  const hit=e.button===1||orbitMode||mode!=='idle'?null:pick(e.clientX,e.clientY);
  gesture={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,kind:hit?'slice':'orbit',move:null,button:e.button};
  view.setPointerCapture(e.pointerId);
  if(hit){selected=hit;highlight();}else if(e.button===0&&!orbitMode&&mode==='idle'){selected=null;highlight();}
  updateUI();
});
view.addEventListener('pointermove',e=>{
  if(!gesture||gesture.id!==e.pointerId)return;
  const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
  if(gesture.kind==='orbit'){
    theta+=(gesture.lastX-e.clientX)*.009;phi=T.MathUtils.clamp(phi+(gesture.lastY-e.clientY)*.008,.06,Math.PI-.06);positionCam();
  }else if(Math.hypot(dx,dy)>=9){
    const m=directionMove(dx,dy);if(!same(m,gesture.move)){gesture.move=m;highlight(m);}
  }else if(gesture.move){gesture.move=null;highlight();}
  gesture.lastX=e.clientX;gesture.lastY=e.clientY;
});
function finishPointer(e,cancel=false){
  if(gesture?.id!==e.pointerId)return;
  const {kind,move,x,y}=gesture;gesture=null;
  if(view.hasPointerCapture(e.pointerId))view.releasePointerCapture(e.pointerId);
  if(!cancel&&kind==='slice'&&Math.hypot(e.clientX-x,e.clientY-y)>=13){const m=move||directionMove(e.clientX-x,e.clientY-y);if(m){begin('manual',[m]);return;}}
  highlight();updateUI();
}
view.addEventListener('pointerup',e=>finishPointer(e));view.addEventListener('pointercancel',e=>finishPointer(e,true));view.addEventListener('lostpointercapture',e=>finishPointer(e,true));
view.addEventListener('auxclick',e=>{if(e.button===1)e.preventDefault()});
view.addEventListener('wheel',e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(e.deltaY*.0008),5.7,14);positionCam();highlight();},{passive:false});
canvas.addEventListener('webglcontextrestored',()=>{changed=true;});
setMode(3);
function canvasRenderer(){
  // Project the same cubies and animations without requiring a GPU context.
  const cv=document.createElement('canvas'),ctx=cv.getContext('2d',{alpha:true});let w=0,h=0,px=1;
  const cset=['#e74b17','#db2856','#90b1d6','#e2aa21','#0da981','#2d60e1'];
  const emissive=['#ff552c','#ff397c','#c3ebff','#ffd546','#2cffc7','#648aff'];
  const hot=['#ffc0a0','#ff99be','#effbff','#fff2ad','#a4ffe8','#bccaff'];
  function point(v,camera){const p=v.clone().project(camera);return [(p.x+1)*w/2,(1-p.y)*h/2,p.z];}
  function polygon(poly,r=.16){
    ctx.beginPath();
    for(let i=0;i<poly.length;i++){
      const a=poly[(i+poly.length-1)%poly.length],b=poly[i],c=poly[(i+1)%poly.length];
      const x=b[0]+(a[0]-b[0])*r,y=b[1]+(a[1]-b[1])*r;
      if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);
      ctx.quadraticCurveTo(b[0],b[1],b[0]+(c[0]-b[0])*r,b[1]+(c[1]-b[1])*r);
    }
    ctx.closePath();
  }
  function line(a,b){ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();}
  function render(scene,camera){
    ctx.setTransform(px,0,0,px,0,0);ctx.clearRect(0,0,w,h);scene.updateMatrixWorld(true);
    function P(x,y,z){return point(new T.Vector3(x,y,z),camera)}
    if(phi<1.53){
      ctx.lineWidth=1;ctx.strokeStyle='rgba(87,158,195,.08)';
      for(let i=-6;i<=6;i++){line(P(i,-1.85,-6),P(i,-1.85,6));line(P(-6,-1.85,i),P(6,-1.85,i));}
      for(const r of [1.93,2.06,2.38]){
        ctx.beginPath();for(let i=0;i<=72;i++){const a=i*Math.PI/36;const p=P(Math.cos(a)*r,-1.84,Math.sin(a)*r);if(i)ctx.lineTo(...p.slice(0,2));else ctx.moveTo(...p.slice(0,2));}
        ctx.strokeStyle=r===2.06?'rgba(130,220,250,.43)':'rgba(98,198,231,.18)';ctx.save();ctx.shadowBlur=12;ctx.shadowColor='#57d6ff';ctx.stroke();ctx.restore();
      }
    }
    const faces=[];
    for(const q of cube.pieces){
      const o=new T.Vector3().setFromMatrixPosition(q.group.matrixWorld);
      const quat=q.group.quaternion.clone();if(anim&&q.group.parent===anim.g)quat.premultiply(anim.g.quaternion);
      for(const dr of DIRS){
        const n=q.normals.find(n=>n.home===dr);
        if(size>=5&&!n&&(!anim||Math.abs(q.p[anim.m.a]-anim.m.l)>1))continue;
        const normal=V(dr).applyQuaternion(quat), center=o.clone().addScaledVector(normal,.479*scale);
        if(normal.dot(camera.position.clone().sub(center))<=.012)continue;
        const i=dr.findIndex(Boolean),basis=new T.Vector3().setComponent((i+1)%3,1).applyQuaternion(quat),b2=new T.Vector3().setComponent((i+2)%3,1).applyQuaternion(quat);
        const proj=(s,z)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>point(o.clone().addScaledVector(normal,z*scale).addScaledVector(basis,s*x*scale).addScaledVector(b2,s*y*scale),camera));
        faces.push({d:center.distanceToSquared(camera.position),body:proj(.480,.480),rim:n&&proj(.415,.513),plate:n&&proj(.372,.538),n,dr,q,light:normal.dot(new T.Vector3(.43,.81,.39))});
      }
    }
    faces.sort((a,b)=>b.d-a.d);
    for(const f of faces){
      const {body,rim,plate,n,dr,q,light}=f, lo=Math.min(...body.map(p=>p[1])), hi=Math.max(...body.map(p=>p[1]));if(hi-lo<.08)continue;
      let m=ctx.createLinearGradient(0,lo,0,hi);
      m.addColorStop(0,light>.4?'#637b8c':'#3e5a70');m.addColorStop(.21,'#303f4b');m.addColorStop(.48,'#182430');m.addColorStop(.72,'#111923');m.addColorStop(1,'#405266');
      polygon(body);ctx.fillStyle=m;ctx.fill();ctx.strokeStyle=q.guide.visible?(hoverMove?'#bceeff':'#5eabc4'):'#0b141b';ctx.lineWidth=q.guide.visible?1.45:.85;ctx.stroke();
      if(!plate)continue;
      const k=DIRS.indexOf(dr),color=cset[k],edge=emissive[k],mark=selected?.q===q&&selected.n===n;
      const scale=Math.max(...rim.map(p=>p[0]))-Math.min(...rim.map(p=>p[0]));
      polygon(rim);ctx.save();
      ctx.strokeStyle=edge;ctx.lineWidth=Math.max(1.35,Math.min(3.2,scale*.039));ctx.shadowColor=edge;ctx.shadowBlur=(size===10?5:12)+Math.min(size===10?5:15,scale*.14);ctx.stroke();
      ctx.shadowBlur=size===10?3:7;ctx.stroke();ctx.restore();
      ctx.fillStyle=edge;ctx.fill();
      ctx.strokeStyle=hot[k];ctx.lineWidth=Math.max(.85,Math.min(2.15,scale*.026));ctx.stroke();
      const pLo=Math.min(...plate.map(p=>p[1])),pHi=Math.max(...plate.map(p=>p[1]));
      if(pHi-pLo<.04)continue;
      const shade=ctx.createLinearGradient(0,pLo,0,pHi);
      shade.addColorStop(0,light>.27?'#f4fcffb1':'#cde9ff9d');shade.addColorStop(.12,'#ffffff57');shade.addColorStop(.40,'#e1f4ff1b');shade.addColorStop(.50,'#05204139');shade.addColorStop(.72,'#03102075');shade.addColorStop(.94,'#08182b48');shade.addColorStop(1,'#e5f8ff66');
      polygon(plate);ctx.fillStyle=color;ctx.fill();ctx.fillStyle=shade;ctx.fill();
      ctx.save();ctx.clip();ctx.lineWidth=.55;
      const x0=Math.min(...plate.map(p=>p[0])),x1=Math.max(...plate.map(p=>p[0]));
      for(let j=0,y=pLo;y<pHi+5;y+=size===10?3.5:2.8,j++){ctx.strokeStyle=j%3===0?'#ffffff35':'#05162923';line([x0,y],[x1,y-6]);}
      ctx.restore();
      if(mark){polygon(rim);ctx.strokeStyle='#c1f8ff';ctx.lineWidth=2.6;ctx.shadowColor='#9ceeff';ctx.shadowBlur=7;ctx.stroke();ctx.shadowBlur=0;}
    }
  }
  return {domElement:cv,setPixelRatio(v){px=Math.min(v,1.6)},setClearColor(){},setSize(x,y){w=x;h=y;cv.width=Math.round(x*px);cv.height=Math.round(y*px);cv.style.width=x+'px';cv.style.height=y+'px';},capabilities:{getMaxAnisotropy:()=>1},render};
}
