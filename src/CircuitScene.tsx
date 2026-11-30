import {useEffect,useRef,useState} from 'react';
import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import type {CircuitMode,LabAction} from './types';
import type {Wire} from './network';
import './scene.css';
import {sceneTerminals} from './sceneLayout';
import {defaultWires,isControlMode} from './wiring';

type Props={mode?:CircuitMode;power:boolean;running:boolean;secondaryRunning?:boolean;secondaryIndicator?:boolean;lowLevelRequest?:boolean;highLevelReached?:boolean;direction?:string;stage?:string;onAction?:(a:LabAction)=>void;wires?:Wire[];lampStates?:boolean[];hero?:boolean;sourceVoltage?:number;lampResistance?:number;editable?:boolean;selectedTerminal?:string|null;selectedTarget?:string|null;selectedWire?:number|null;onTerminal?:(id:string)=>void;onWire?:(id:number)=>void;onMoveWire?:(wireId:number,endpoint:'from'|'to',terminalId:string)=>void};
const C={red:0xe65454,blue:0x478ef0,amber:0xffba49,purple:0x8c6aeb,teal:0x29bba4,ink:0x26334e};
export default function CircuitScene({mode='dol',power,running,secondaryRunning=false,secondaryIndicator=false,lowLevelRequest=false,highLevelReached=false,direction='forward',stage='',onAction,wires,lampStates,hero=false,sourceVoltage=12,lampResistance=60,editable=false,selectedTerminal,selectedTarget,selectedWire,onTerminal,onWire,onMoveWire}:Props){
 const host=useRef<HTMLDivElement>(null);const terminalCallback=useRef(onTerminal);terminalCallback.current=onTerminal;const wireCallback=useRef(onWire);wireCallback.current=onWire;const moveCallback=useRef(onMoveWire);moveCallback.current=onMoveWire;const [hover,setHover]=useState('');const callback=useRef(onAction);callback.current=onAction;const cameraSaved=useRef<THREE.Vector3|null>(null);const [failed,setFailed]=useState(false);
 useEffect(()=>{
  const el=host.current;if(!el)return;let renderer:THREE.WebGLRenderer;
  try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:true})}catch{setFailed(true);return;}
  setFailed(false);renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.setClearColor(0xebeef9,0);el.appendChild(renderer.domElement);
  const scene=new THREE.Scene();const camera=new THREE.PerspectiveCamera(36,1,.1,100);camera.position.copy(cameraSaved.current??(hero?new THREE.Vector3(7.5,10,12.5):new THREE.Vector3(6.5,8.7,10.8)));
  const controls=new OrbitControls(camera,renderer.domElement);controls.target.set(0,0,0);controls.enableDamping=true;controls.enablePan=false;controls.minDistance=9;controls.maxDistance=23;controls.minPolarAngle=.25;controls.maxPolarAngle=1.32;controls.update();
  scene.add(new THREE.HemisphereLight(0xffffff,0x9eabc9,2.6));const light=new THREE.DirectionalLight(0xfff8ec,4);light.position.set(-4,10,5);light.castShadow=true;light.shadow.mapSize.set(1024,1024);light.shadow.camera.left=-9;light.shadow.camera.right=9;light.shadow.camera.top=8;light.shadow.camera.bottom=-8;light.shadow.bias=-.001;scene.add(light);
  const fill=new THREE.DirectionalLight(0xb1c8ff,2);fill.position.set(6,4,-4);scene.add(fill);
  const selectable:THREE.Object3D[]=[];const rotors:THREE.Group[]=[];const tubes:THREE.Mesh[]=[];const resources:THREE.Texture[]=[];
  const mat=(color:number,metalness=.1,roughness=.45)=>new THREE.MeshStandardMaterial({color,metalness,roughness});
  function mesh(geometry:THREE.BufferGeometry,material:THREE.Material,x:number,y:number,z:number,parent:THREE.Object3D=scene){const m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
  function box(x:number,y:number,z:number,w:number,h:number,d:number,color:number,parent:THREE.Object3D=scene){return mesh(new THREE.BoxGeometry(w,h,d),mat(color),x,y,z,parent)}
  function cylinder(x:number,y:number,z:number,r:number,h:number,color:number,parent:THREE.Object3D=scene){return mesh(new THREE.CylinderGeometry(r,r,h,32),mat(color,.25),x,y,z,parent)}
  function label(text:string,x:number,z:number,width=1.7,color='#d7e1fa',y=.15){const canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;const ctx=canvas.getContext('2d')!;ctx.clearRect(0,0,512,96);ctx.font='600 33px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(text,256,48);const texture=new THREE.CanvasTexture(canvas);resources.push(texture);const plane=new THREE.Mesh(new THREE.PlaneGeometry(width,width*96/512),new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}));plane.rotation.x=-Math.PI/2;plane.position.set(x,y,z);scene.add(plane);}
  function terminal(x:number,z:number,color:number){cylinder(x,.22,z,.15,.18,0x879d90);cylinder(x,.33,z,.108,.08,color);box(x,.375,z,.1,.014,.016,0x625b4e);}
  function wire(points:number[][],color:number){const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));const tube=mesh(new THREE.TubeGeometry(curve,48,.055,8,false),mat(color,.25,.28),0,0,0);tubes.push(tube);return tube;}
  function action(object:THREE.Object3D,a:LabAction){object.userData.action=a;selectable.push(object)}
  // A raised training board, feet, metal fasteners and engraved rails.
  box(0,-.19,0,9.5,.38,6.4,0x27473f);box(0,.015,0,9.32,.06,6.22,0x3c6154);
  for(const x of [-4.35,4.35])for(const z of [-2.8,2.8]){cylinder(x,.075,z,.10,.04,0xb7c6b8);box(x,.1,z,.12,.015,.025,0x5f7466);box(x,-.49,z,.43,.3,.43,0x182237);}
  for(let x=-4;x<=4;x+=.5)for(let z=-2.5;z<=2.5;z+=.5)cylinder(x,.052,z,.016,.008,0x789687);
  
  function supply(x:number,z:number){box(x,.47,z,1.5,.78,1.7,0xe9edf6);box(x,.89,z,1.27,.08,1.45,C.blue);box(x,.95,z-.25,.91,.08,.5,0x172d46);label(`${sourceVoltage} V DC`,x,z-.25,.85,'#99f5d7',1.002);const btn=cylinder(x,1,z+.4,.18,.18,power?C.teal:C.red);action(btn,'power');label(power?'SUPPLY ON':'SUPPLY OFF',x,z+1.2,1.9);}
  function lamp(x:number,z:number,index:number,on:boolean){box(x,.25,z,1.45,.35,1.5,0xebedf7);cylinder(x,.49,z,.43,.18,0x9ca9bb);for(let i=0;i<3;i++)cylinder(x,.61+i*.09,z,.24,.07,0xc3ccd8);const bulb=mesh(new THREE.SphereGeometry(.4,32,24),new THREE.MeshPhysicalMaterial({color:on?0xffcf58:0xdbe5f9,metalness:.03,roughness:.15,transparent:true,opacity:on?.94:.55,emissive:on?0xff9d16:0x000000,emissiveIntensity:on?1.1:0}),x,1.05,z);bulb.scale.y=1.15;if(on){const glow=new THREE.PointLight(0xffc35b,1.6,3);glow.position.set(x,1.3,z);scene.add(glow)}label(`L${index} / ${lampResistance} OHM`,x,z+1.04,1.7);}
  const motor=isControlMode(mode);
  supply(-3.15,0);
  if(motor){
   // Physical pushbuttons, contactor body, coil window and screw terminals.
   box(-.75,.35,1.65,2,.5,.8,0xd5dfef);const start=cylinder(-1.25,.75,1.65,.27,.35,C.teal);const stop=cylinder(-.25,.75,1.65,.27,.35,C.red);action(start,mode==='tank'?'switch-a':'start');action(stop,'stop');label(mode==='jog'?'JOG':mode==='tank'?'LOW LEVEL':'START',-1.25,2.38,1);label('STOP',-.25,2.38,1);
   box(-.6,.62,-.6,1.6,1.1,1.7,0xe8edf7);box(-.6,1.2,-.6,1.4,.12,1.5,C.purple);box(-.6,1.29,-.6,.72,.09,.65,running?C.teal:0x26334e);label('K1 / CONTACTOR',-.6,-2.1,2);label(running?'ENGAGED':'RELEASED',-.6,-.6,1,'#ffffff',1.35);
   const motorBody=new THREE.Group();motorBody.position.set(2.75,.62,-.05);scene.add(motorBody);box(0,-.3,0,1.7,.2,1.9,0x162c46,motorBody);const body=cylinder(0,.3,0,.72,1.55,C.blue,motorBody);body.rotation.x=Math.PI/2;for(let i=0;i<7;i++){const fin=cylinder(0,.3,-.64+i*.2,.78,.07,0x6da8fa,motorBody);fin.rotation.x=Math.PI/2;}const face=cylinder(0,.3,1,.60,.15,0xc2d5eb,motorBody);face.rotation.x=Math.PI/2;const rotor=new THREE.Group();rotor.position.set(0,.3,1.12);motorBody.add(rotor);for(let i=0;i<4;i++){const blade=box(0,.24,0,.13,.5,.08,0x2b4568,rotor);blade.rotation.z=i*Math.PI/2;blade.position.set(Math.sin(i*Math.PI/2)*.24,Math.cos(i*Math.PI/2)*.24,0);}rotors.push(rotor);
   if(mode==='sequence'){
    motorBody.scale.setScalar(.53);motorBody.position.set(1.85,.4,1.55);label('M1 / LEAD',1.85,2.55,1.3);
    const second=motorBody.clone(true);second.position.x=3.45;scene.add(second);const secondRotor=second.children.find(c=>c.type==='Group') as THREE.Group|undefined;if(secondRotor){secondRotor.userData.secondary=true;rotors.push(secondRotor);}label('M2 / FOLLOWER',3.45,2.55,1.5);
    box(3.2,.55,-.65,1.2,.9,1.5,0xe8edf7);box(3.2,1.04,-.65,1.05,.09,1.3,C.teal);label('K2 / CONTACTOR',3.2,-.65,1.1,secondaryRunning?'#ffffff':'#173c37',1.1);
    box(2.45,.23,-2.15,2.2,.3,.5,0x183659);label('3 SECOND ON-DELAY',2.45,-2.15,1.9,'#bad7ff',.4);
    cylinder(2.1,.27,2.8,.17,.25,secondaryIndicator?C.teal:C.ink);
   }else if(mode==='tank'){
    motorBody.scale.setScalar(.53);motorBody.position.set(3.15,.4,1.6);label('PUMP',3.15,2.55,1.2);
    mesh(new THREE.CylinderGeometry(.78,.78,1.8,32,1,true),new THREE.MeshPhysicalMaterial({color:0xc7e8f4,transparent:true,opacity:.23,side:THREE.DoubleSide,roughness:.15}),3.1,1,-.75);
    const waterHeight=highLevelReached?1.45:lowLevelRequest?.28:.85;
    mesh(new THREE.CylinderGeometry(.72,.72,waterHeight,32),new THREE.MeshStandardMaterial({color:0x329fdd,transparent:true,opacity:.72}),3.1,.12+waterHeight/2,-.75);
    label('LEVEL TANK',3.1,-2.15,1.6);const low=cylinder(1,.55,1.1,.22,.3,lowLevelRequest?C.teal:C.ink),high=cylinder(1,.55,.1,.22,.3,highLevelReached?C.red:C.ink);action(low,'switch-a');action(high,'switch-b');label('LOW FLOAT',1,1.6,1.3);label('HIGH FLOAT',1,.5,1.3);
   }else{label('M / MOTOR',2.75,1.95,1.8);if(mode==='jog')label('MOMENTARY / NO SEAL-IN',1,2.75,3.5,'#ffcf78');}
   box(1.05,.4,-1.05,.9,.65,.8,C.amber);label(mode==='tank'?'DRY-RUN RELAY':'OVERLOAD',1.05,-.45,1.3);const trip=cylinder(1.05,.8,-1.05,.15,.18,C.red);action(trip,'overload');
   if(mode==='reverse'){box(1,.25,1.7,.8,.35,.6,C.purple);const reverse=cylinder(1,.6,1.7,.16,.2,C.teal);action(reverse,'reverse');label('DIRECTION',1,2.25,1.2);}
   if(mode==='star-delta'){box(2.3,.28,-2,1.9,.4,.55,0x1c293f);label(stage||'STAR / DELTA',2.3,-2,1.7,'#b7d4ff',.52)}
  }else{
   lamp(.2,-1.15,1,lampStates?.[0]??running);
   if(mode==='two-way'){
    box(2.5,.25,1,2,.35,1.5,0xe9edf7);const a=cylinder(2.05,.6,1,.25,.3,C.purple),b=cylinder(2.95,.6,1,.25,.3,C.teal);action(a,'switch-a');action(b,'switch-b');label('S1',2.05,2.04,.8);label('S2',2.95,2.04,.8);
   }else lamp(2.5,1,2,lampStates?.[1]??running);
  }
  const locations=sceneTerminals(mode);
  const activeWires=wires??defaultWires(mode);
  activeWires.forEach((w,i)=>{const p=locations[w.from],q=locations[w.to];if(!p||!q)return;const color=w.id===selectedWire?0xf35dba:w.from==='P'||w.to==='P'?C.red:w.from==='N'||w.to==='N'?C.blue:[C.amber,C.purple,C.teal][i%3];const points=[p,[(p[0]+q[0])/2,.65+(i%3)*.14,(p[2]+q[2])/2-.25],q];wire(points,color);if(editable){const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));const hit=mesh(new THREE.TubeGeometry(curve,32,.14,6,false),new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}),0,0,0);hit.userData.wire=w.id;selectable.push(hit);}
   if(editable&&!power&&w.id===selectedWire&&moveCallback.current){for(const endpoint of ['from','to'] as const){const pos=locations[w[endpoint]];const handle=mesh(new THREE.SphereGeometry(.16,16,12),mat(0xf35dba),pos[0],pos[1]+.2,pos[2]);handle.userData.moveEndpoint=endpoint;handle.userData.wire=w.id;selectable.push(handle);}}
  });
  for(const [id,p] of Object.entries(locations)){
   const start=id===selectedTerminal,end=id===selectedTarget;
   terminal(p[0],p[2],start?0xffcf77:end?0xa1f6bb:id==='P'?C.red:id==='N'?C.blue:C.amber);
   if(start||end)mesh(new THREE.TorusGeometry(.19,.023,8,25),mat(start?0xffce80:0xa2e5a8),p[0],.35,p[2]).rotation.x=-Math.PI/2;
   label(id,p[0],p[2]+.225,.95,start?'#ffe4b0':end?'#bcf6cf':'#f0f4e7',.39);
   if(editable){const target=mesh(new THREE.SphereGeometry(.22,12,8),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false}),p[0],.37,p[2]);target.userData.terminal=id;selectable.push(target);}
  }
  if(selectedTerminal&&selectedTarget&&locations[selectedTerminal]&&locations[selectedTarget]){
    const a=locations[selectedTerminal],b=locations[selectedTarget];
    const preview=new THREE.CatmullRomCurve3([new THREE.Vector3(...a),new THREE.Vector3((a[0]+b[0])/2,.87,(a[2]+b[2])/2),new THREE.Vector3(...b)]);
    for(let i=0;i<=18;i++){
      const point=preview.getPoint(i/18);
      mesh(new THREE.SphereGeometry(.034,8,6),mat(0xa4e0ae),point.x,point.y,point.z);
    }
  }
  let ghost:THREE.Mesh|undefined;
  const ray=new THREE.Raycaster();const pointer=new THREE.Vector2();let down={x:0,y:0};
  let dragging:{wireId:number;endpoint:'from'|'to';anchor:string;origin:string}|null=null;
  function hitsAt(e:PointerEvent){const rect=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);ray.setFromCamera(pointer,camera);return ray.intersectObjects(selectable,false);}
  function clearGhost(){if(ghost){scene.remove(ghost);ghost.geometry.dispose();(ghost.material as THREE.Material).dispose();ghost=undefined;}}
  function pointerdown(e:PointerEvent){down={x:e.clientX,y:e.clientY};const hit=hitsAt(e).find(h=>h.object.userData.moveEndpoint);if(hit&&!power){const data=hit.object.userData;const selected=activeWires.find(w=>w.id===data.wire);if(selected){dragging={wireId:selected.id,endpoint:data.moveEndpoint,anchor:selected[data.moveEndpoint==='from'?'to':'from'],origin:selected[data.moveEndpoint as 'from'|'to']};controls.enabled=false;renderer.domElement.setPointerCapture(e.pointerId);e.stopImmediatePropagation();setHover('Drag to a terminal, then release to review the move.');}}}
  function click(e:PointerEvent){const hits=hitsAt(e);if(dragging){const target=hits.find(h=>h.object.userData.terminal)?.object.userData.terminal;const pending=dragging;dragging=null;controls.enabled=true;clearGhost();if(renderer.domElement.hasPointerCapture(e.pointerId))renderer.domElement.releasePointerCapture(e.pointerId);if(Math.hypot(e.clientX-down.x,e.clientY-down.y)<5){terminalCallback.current?.(pending.origin);return;}if(target&&target!==pending.anchor&&target!==pending.origin)moveCallback.current?.(pending.wireId,pending.endpoint,target);else setHover('Move cancelled. Drop the endpoint on a different terminal.');return;}if(Math.hypot(e.clientX-down.x,e.clientY-down.y)>5)return;const hit=hits.find(h=>h.object.userData.terminal)||hits[0];if(hit){const data=hit.object.userData;if(data.terminal)terminalCallback.current?.(data.terminal);else if(data.wire!==undefined)wireCallback.current?.(data.wire);else if(data.action)callback.current?.(data.action)}}
  function cancelDrag(){dragging=null;controls.enabled=true;clearGhost();setHover('');}
  function move(e:PointerEvent){const hits=hitsAt(e);const hit=hits.find(h=>h.object.userData.moveEndpoint)||hits.find(h=>h.object.userData.terminal)||hits[0];const data=hit?.object.userData;if(!dragging)setHover(data?.moveEndpoint?'Click to select terminal, or drag to move wire':data?.terminal?`Terminal ${data.terminal}`:data?.wire!==undefined?'Select cable to edit or remove':data?.action?`Operate ${data.action}`:'');renderer.domElement.style.cursor=dragging?'crosshair':data?.moveEndpoint?'grab':hit?'pointer':'grab';clearGhost();const anchor=dragging?.anchor??selectedTerminal;if(anchor&&locations[anchor]&&!power&&(dragging||!selectedTarget)){const target=new THREE.Vector3();if(ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),-.4),target)){const terminalHit=hits.find(h=>h.object.userData.terminal);if(terminalHit)target.set(...locations[terminalHit.object.userData.terminal]);const p=locations[anchor];const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(...p),new THREE.Vector3((p[0]+target.x)/2,.9,(p[2]+target.z)/2),target]);ghost=mesh(new THREE.TubeGeometry(curve,32,.045,8,false),mat(0xf35dba),0,0,0);}}}
  renderer.domElement.addEventListener('pointermove',move);
  renderer.domElement.addEventListener('pointerdown',pointerdown,true);renderer.domElement.addEventListener('pointerup',click);renderer.domElement.addEventListener('pointercancel',cancelDrag);
  const resize=new ResizeObserver(()=>{const w=el.clientWidth,h=el.clientHeight;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h)});resize.observe(el);
  function moveCamera(event:Event){
    const command=(event as CustomEvent<string>).detail;
    if(command==='reset view')camera.position.set(6.5,8.7,10.8);
    if(command==='rotate left'||command==='rotate right'){
      camera.position.applyAxisAngle(new THREE.Vector3(0,1,0),command==='rotate left'?Math.PI/6:-Math.PI/6);
    }
    if(command==='zoom in'||command==='zoom out'){
      const scale=command==='zoom in'?.82:1.22;
      camera.position.setLength(THREE.MathUtils.clamp(camera.position.length()*scale,9,23));
    }
    controls.update();
  }
  if(editable)window.addEventListener('prayog-camera',moveCamera);
  let visible=true;
  const intersection=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;});
  intersection.observe(el);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let frame=0;
  const started=performance.now();
  let last=started-33;
  function render(now:number){
    frame=requestAnimationFrame(render);
    if(!visible||now-last<30)return;
    const dt=Math.min((now-last)/1000,.05);
    last=now;
    controls.update();
    if(!reduced)rotors.forEach(r=>{if(r.userData.secondary?secondaryRunning:running)r.rotation.z+=dt*5*(direction==='reverse'?-1:1)});
    const t=(now-started)/1000;
    if(!reduced)tubes.forEach((tube,i)=>{tube.position.y=t<.7?Math.sin(t*22+i*.3)*Math.exp(-t*7)*.11:0;});
    renderer.render(scene,camera);
  }
  frame=requestAnimationFrame(render);
  return()=>{cameraSaved.current=camera.position.clone();cancelAnimationFrame(frame);resize.disconnect();intersection.disconnect();window.removeEventListener('prayog-camera',moveCamera);controls.dispose();renderer.domElement.removeEventListener('pointermove',move);renderer.domElement.removeEventListener('pointerdown',pointerdown,true);renderer.domElement.removeEventListener('pointerup',click);renderer.domElement.removeEventListener('pointercancel',cancelDrag);scene.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();const mats=Array.isArray(o.material)?o.material:[o.material];mats.forEach(m=>m.dispose())}});resources.forEach(t=>t.dispose());renderer.dispose();renderer.domElement.remove();};
 },[mode,power,running,secondaryRunning,secondaryIndicator,lowLevelRequest,highLevelReached,direction,stage,wires,lampStates,hero,sourceVoltage,lampResistance,editable,selectedTerminal,selectedTarget,selectedWire]);
 return <div className={'scene-wrap '+(hero?'hero-scene':'')}><div className="circuit-scene" ref={host} aria-label="Interactive 3D electrical workbench. Drag to orbit, scroll to zoom." role="img"/>{failed&&<p className="scene-fallback">3D rendering is unavailable on this device. Use the schematic view.</p>}<div className="scene-caption"><span>{hover|| (editable?'Select terminals to wire · Select cable to remove · Drag to orbit':'Drag to orbit · Scroll to zoom')}</span><span>3D equipment view</span></div><div className="wire-legend"><span><i style={{background:'#e65454'}}/>Supply</span><span><i style={{background:'#478ef0'}}/>Return</span><span><i style={{background:'#ffba49'}}/>Link</span><span><i style={{background:'#8c6aeb'}}/>Control</span></div></div>
}
