import {useEffect,useRef,useState} from 'react';
import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import type {BenchPart,BenchWire} from './sandboxEngine';
import './bench-model.css';

type PartModel={id:string;kind:string;x:number;y:number;value:number;closed:boolean};
type Props={
  parts:BenchPart[];
  wires:BenchWire[];
  terminals:string[];
  powered:boolean;
  activeTerminal?:string|null;
  selected?:string|null;
  currents?:Record<string,number>;
  onSelect:(partId:string)=>void;
  onTerminal:(terminalId:string)=>void;
};

const colour:Record<string,number>={battery:0xbed47f,'ac-source':0x9aa8d1,resistor:0xc99770,lamp:0xa99b68,switch:0xe1e5d9,motor:0x5183ac,transformer:0x606b86,mcb:0xe2e4da};
const partName:Record<string,string>={battery:'DC source','ac-source':'AC source',resistor:'Resistor',lamp:'Lamp',switch:'Switch',motor:'Motor',transformer:'Transformer',mcb:'MCB'};
const modelScale=1.22;

export default function BenchModel3D({parts,wires,terminals,powered,activeTerminal,selected,currents,onSelect,onTerminal}:Props){
  const host=useRef<HTMLDivElement>(null);
  const cameraPosition=useRef<THREE.Vector3|null>(null);
  const callbacks=useRef({onSelect,onTerminal});
  callbacks.current={onSelect,onTerminal};
  const [unavailable,setUnavailable]=useState(false);
  const [hover,setHover]=useState('');

  useEffect(()=>{
    const target=host.current;
    if(!target)return;
    let renderer:THREE.WebGLRenderer;
    try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});}
    catch{setUnavailable(true);return;}
    setUnavailable(false);
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    const canvas=renderer.domElement;
    canvas.setAttribute('aria-label','3D build bench. Drag to orbit. Select a terminal to wire it.');
    target.appendChild(canvas);
    const scene=new THREE.Scene();
    scene.background=new THREE.Color(0xe8efe1);
    const camera=new THREE.PerspectiveCamera(36,1,.1,100);
    camera.position.copy(cameraPosition.current||new THREE.Vector3(8.5,12.7,12.1));
    const orbit=new OrbitControls(camera,canvas);
    orbit.enableDamping=true;
    orbit.minDistance=8;
    orbit.maxDistance=29;
    orbit.maxPolarAngle=Math.PI*.48;
    orbit.target.set(0,0,0);
    orbit.update();
    const light=new THREE.DirectionalLight(0xfff0d4,3.45);
    light.position.set(-6,12,4);
    light.castShadow=true;
    light.shadow.mapSize.set(1024,1024);
    Object.assign(light.shadow.camera,{left:-10,right:10,top:10,bottom:-10,near:1,far:26});
    light.shadow.normalBias=.025;
    scene.add(light,new THREE.HemisphereLight(0xf2ffed,0xa2b8bb,2.4));
    const back=new THREE.DirectionalLight(0xc9deff,.8);
    back.position.set(3,9,-4);
    scene.add(back);
    const hitTargets:THREE.Object3D[]=[];
    const locations=new Map<string,THREE.Vector3>();
    const animated:THREE.Object3D[]=[];
    const materials=new Map<string,THREE.MeshStandardMaterial>();

    function material(hex:number,metalness=.1,roughness=.6,emissive=0){
      const key=[hex,metalness,roughness,emissive].join('-');
      let out=materials.get(key);
      if(!out){out=new THREE.MeshStandardMaterial({color:hex,metalness,roughness,emissive,emissiveIntensity:emissive?.28:0});materials.set(key,out);}
      return out;
    }
    function mesh(geometry:THREE.BufferGeometry,mat:THREE.Material,parent:THREE.Object3D,x:number,y:number,z:number){
      const model=new THREE.Mesh(geometry,mat);
      model.position.set(x,y,z);model.castShadow=true;model.receiveShadow=true;parent.add(model);
      return model;
    }
    function block(parent:THREE.Object3D,x:number,y:number,z:number,w:number,h:number,d:number,hex:number){
      return mesh(new THREE.BoxGeometry(w,h,d),material(hex),parent,x,y,z);
    }
    function cylinder(parent:THREE.Object3D,x:number,y:number,z:number,r:number,h:number,hex:number,horizontal=false){
      const piece=mesh(new THREE.CylinderGeometry(r,r,h,24),material(hex,.3,.46),parent,x,y,z);
      if(horizontal)piece.rotation.z=Math.PI/2;
      return piece;
    }
    function badge(text:string,x:number,y:number,z:number,small=false){
      const image=document.createElement('canvas');
      image.width=192;image.height=48;
      const context=image.getContext('2d');
      if(!context)return;
      context.font=small?'700 28px monospace':'700 25px sans-serif';
      context.textAlign='center';context.textBaseline='middle';
      context.fillStyle='#f9f8ef';context.fillRect(0,0,192,48);
      context.fillStyle='#244236';context.fillText(text.slice(0,20),96,25);
      const texture=new THREE.CanvasTexture(image);texture.colorSpace=THREE.SRGBColorSpace;
      const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,depthWrite:false}));
      sprite.position.set(x,y,z);sprite.scale.set(small?.49:1.35,small?.135:.29,1);
      scene.add(sprite);
    }
    block(scene,0,-.25,0,13.6,.45,8.4,0x31574d);
    block(scene,0,-.018,0,13.7,.055,8.45,0x547c6a);
    const grid=new THREE.GridHelper(13.45,39,0x88a394,0x709484);
    grid.position.y=.014;grid.scale.z=.61;scene.add(grid);
    for(const x of [-6.35,6.35])for(const z of [-3.8,3.8])cylinder(scene,x,.034,z,.116,.07,0xb9c9b4);

    function drawDevice(part:PartModel,group:THREE.Group,active:boolean){
      const base=colour[part.kind]||0x91a9a0;
      const body=block(group,0,.13,0,1.32,.19,.81,part.id===selected?0xd9ec9f:0x314f46);
      body.userData.part=part.id;
      hitTargets.push(body);
      function select(piece:THREE.Object3D){piece.userData.part=part.id;hitTargets.push(piece);}
      if(part.kind==='lamp'){
        select(cylinder(group,0,.25,0,.31,.16,0x9c8d64));
        const glass=mesh(new THREE.SphereGeometry(.27,28,18),material(active?0xffce6d:0xb7cbb8,.08,.33,active?0xeda327:0),group,0,.56,0);
        glass.scale.y=1.23;select(glass);
        if(active){const glow=new THREE.PointLight(0xfbb954,1.1,2.2);glow.position.set(0,.65,0);group.add(glow);}
      }else if(part.kind==='motor'){
        select(cylinder(group,-.08,.50,0,.30,.92,base,true));
        for(let i=0;i<5;i++)cylinder(group,-.41+i*.15,.50,0,.32,.045,0x315776,true);
        cylinder(group,.39,.5,0,.25,.08,0x9fbed0,true);
        cylinder(group,.57,.5,0,.087,.32,0xc4d7d5,true);
        const rotor=new THREE.Group();
        rotor.position.set(.75,.5,0);group.add(rotor);
        block(rotor,0,0,0,.08,.38,.09,0xbed4ba);
        block(rotor,0,0,0,.08,.09,.38,0x527888);
        if(active)animated.push(rotor);
      }else if(part.kind==='transformer'){
        select(block(group,0,.48,-.08,.85,.58,.55,base));
        block(group,0,.79,.03,.86,.08,.77,0x8b9da1);
        for(const x of [-.24,.24])for(let i=0;i<8;i++)cylinder(group,x,.35+i*.043,.24,.15,.033,0xcd9158);
        block(group,0,.50,.22,.18,.40,.43,0x243a38);
      }else if(part.kind==='battery'||part.kind==='ac-source'){
        select(block(group,0,.40,0,1.02,.43,.66,base));
        block(group,0,.625,0,1.02,.028,.65,part.kind==='battery'?0xe2eab8:0xb8c8e4);
        block(group,-.25,.64,0,.17,.03,.16,0xb85846);
        block(group,.25,.64,0,.17,.03,.16,0x47738a);
      }else if(part.kind==='resistor'){
        select(cylinder(group,0,.35,0,.16,.89,base,true));
        for(const [x,color] of [[-.26,0x6c3e2a],[-.11,0x272c35],[.12,0xbd6344],[.29,0xceba70]])cylinder(group,x,.35,0,.165,.045,color,true);
      }else{
        select(block(group,0,.43,0,.86,.46,.63,base));
        const lever=block(group,0,.71,part.closed?-.09:.09,.25,.16,.30,part.kind==='mcb'?0x454c62:0x2b4f42);
        lever.rotation.x=part.closed?-.22:.22;
        select(lever);
        block(group,.27,.671,.17,.10,.05,.08,part.closed?0x78b45b:0xd49056);
      }
    }

    for(const part of parts){
      const group=new THREE.Group();
      group.position.set((part.x/800-.5)*12.0,0,(part.y/500-.5)*7.3);
      group.scale.setScalar(modelScale);
      scene.add(group);
      drawDevice(part,group,powered&&Math.abs(currents?.[part.id]||0)>.000001);
      badge(`${part.id} · ${partName[part.kind]||part.kind}`,group.position.x,.13,group.position.z+.79);
      const ids=terminals.filter(id=>id.startsWith(part.id+':'));
      ids.forEach((id,index)=>{
        const side=ids.length<=2?index===0?-1:1:index<2?-1:1;
        const z=ids.length<=2?0:(index%2===0?-.27:.27);
        const x=side*.72;
        const isSelected=id===activeTerminal;
        const post=cylinder(group,x,.24,z,.115,.29,isSelected?0xedba67:0xbecda2);
        cylinder(group,x,.397,z,.138,.054,isSelected?0xe9c464:0xf5f1d5);
        const target=mesh(new THREE.SphereGeometry(.22,12,10),new THREE.MeshBasicMaterial({visible:false}),group,x,.38,z);
        target.castShadow=false;target.receiveShadow=false;target.userData.terminal=id;
        post.userData.terminal=id;
        hitTargets.push(target,post);
        locations.set(id,new THREE.Vector3(group.position.x+x*modelScale,.39*modelScale,group.position.z+z*modelScale));
        badge(id.split(':')[1],group.position.x+x*modelScale,.55,group.position.z+z*modelScale+.16,true);
      });
    }
    wires.forEach((wire,i)=>{
      const a=locations.get(wire.from),b=locations.get(wire.to);
      if(!a||!b)return;
      const middle=a.clone().lerp(b,.50);
      middle.y=.70+(i%4)*.075;
      const curve=new THREE.CatmullRomCurve3([a,a.clone().lerp(middle,.5).add(new THREE.Vector3(0,.13,0)),middle,b.clone().lerp(middle,.5).add(new THREE.Vector3(0,.13,0)),b]);
      const hex=[0xef8c61,0x83b9db,0xcab463,0xb5a5d8][i%4];
      mesh(new THREE.TubeGeometry(curve,32,.044,7,false),material(hex,.22,.52),scene,0,0,0);
    });

    const ray=new THREE.Raycaster(),pointer=new THREE.Vector2();
    function hit(event:PointerEvent){
      const box=canvas.getBoundingClientRect();
      pointer.set((event.clientX-box.left)/box.width*2-1,1-(event.clientY-box.top)/box.height*2);
      ray.setFromCamera(pointer,camera);
      const found=ray.intersectObjects(hitTargets,false);
      return (found.find(item=>item.object.userData.terminal)||found[0])?.object.userData;
    }
    let down={x:0,y:0};
    function pointerDown(event:PointerEvent){down={x:event.clientX,y:event.clientY};}
    function pointerMove(event:PointerEvent){
      const selected=hit(event);
      canvas.style.cursor=selected?'pointer':'grab';
      setHover(selected?.terminal||selected?.part||'');
    }
    function pointerUp(event:PointerEvent){
      if(Math.hypot(event.clientX-down.x,event.clientY-down.y)>5)return;
      const picked=hit(event);
      if(picked?.terminal)callbacks.current.onTerminal(picked.terminal);
      else if(picked?.part)callbacks.current.onSelect(picked.part);
    }
    canvas.addEventListener('pointerdown',pointerDown);
    canvas.addEventListener('pointermove',pointerMove);
    canvas.addEventListener('pointerup',pointerUp);
    let fitScale=1;
    const resize=new ResizeObserver(()=>{
      const w=target.clientWidth,h=target.clientHeight;
      if(!w||!h)return;
      const ratio=w/h;
      const nextScale=Math.max(1,1.34/ratio);
      camera.position.multiplyScalar(nextScale/fitScale);
      fitScale=nextScale;
      camera.aspect=ratio;
      camera.updateProjectionMatrix();
      renderer.setSize(w,h);
    });
    resize.observe(target);
    let visible=true;
    const intersection=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;});
    intersection.observe(target);
    let frame=0,last=performance.now()-40;
    const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
    function render(time:number){
      frame=requestAnimationFrame(render);
      if(!visible||time-last<30)return;
      const delta=Math.min(.06,(time-last)/1000);
      last=time;
      orbit.update();
      if(!reduce)animated.forEach(object=>{object.rotation.x+=delta*7;});
      renderer.render(scene,camera);
    }
    frame=requestAnimationFrame(render);
    return ()=>{
      cameraPosition.current=camera.position.clone().divideScalar(fitScale);cancelAnimationFrame(frame);resize.disconnect();intersection.disconnect();orbit.dispose();
      canvas.removeEventListener('pointerdown',pointerDown);canvas.removeEventListener('pointermove',pointerMove);canvas.removeEventListener('pointerup',pointerUp);
      const reusable=new Set<THREE.Material>(materials.values());
      scene.traverse(object=>{
        if(object instanceof THREE.Mesh){
          object.geometry.dispose();
          const objects=Array.isArray(object.material)?object.material:[object.material];
          objects.forEach(surface=>{if(!reusable.has(surface))surface.dispose();});
        }
        if(object instanceof THREE.LineSegments){object.geometry.dispose();(object.material as THREE.Material).dispose();}
        if(object instanceof THREE.Sprite){object.material.map?.dispose();object.material.dispose();}
      });
      materials.forEach(mat=>mat.dispose());renderer.dispose();canvas.remove();
    };
  },[parts,wires,terminals,powered,selected,activeTerminal,currents]);

  return <div className="bench-model">
    <div className={unavailable?'bench-model-stage webgl-unavailable':'bench-model-stage'} ref={host}/>
    {unavailable?<p role="status">3D rendering is unavailable on this device. Choose Layout to keep editing.</p>:<p>{hover?`Selected area: ${hover}`:'Drag to orbit. Select two terminals to wire.'}</p>}
  </div>;
}

