import type {CircuitMode,SimState,LabAction} from './types';
import {useRef,useState,type PointerEvent} from 'react';
import type {Wire} from './network';
import {sceneTerminals} from './sceneLayout';
import {simulateWired} from './wiring';
type Component={a:string;b:string;name:string;kind:'load'|'coil'|'contact'|'protection'|'timer'|'sensor';closed?:boolean;action?:LabAction};
const palette={load:'#b07709',coil:'#7252bb',contact:'#237e88',protection:'#bf5145',timer:'#3269ba',sensor:'#42843b'};
type Point={x:number;y:number};
function controlLayout(mode:CircuitMode){
  const points:Record<string,Point>={P:{x:42,y:92},N:{x:719,y:92}};
  function pair(a:string,b:string,x:number,y:number,width=83){
    points[a]={x,y};points[b]={x:x+width,y};
  }
  pair('STOP1','STOP2',88,92);
  if(mode==='tank'){
    pair('DR1','DR2',211,92);
    pair('HIGH1','HIGH2',330,92);
    pair('LOW1','LOW2',445,92);
    pair('AUX1','AUX2',445,177);
  }else{
    pair('OL1','OL2',211,92);
    pair('START1','START2',337,92);
    if(mode!=='jog')pair('AUX1','AUX2',337,177);
    if(mode==='reverse')pair('DIR1','DIR2',455,92);
  }
  pair('A1','A2',589,92);
  if(mode==='star-delta')pair('T1','T2',589,220);
  if(mode==='sequence'){
    pair('T1','T2',589,177);
    pair('K1RUN1','K1RUN2',337,263);
    pair('SEQ1','SEQ2',455,263);
    pair('K2A1','K2A2',589,263);
    pair('K2X1','K2X2',337,349);
    pair('IND1','IND2',589,349);
  }
  return points;
}
function wirePath(a:Point,b:Point,index:number,orthogonal:boolean){
  if(!orthogonal)return `M${a.x} ${a.y} Q${(a.x+b.x)/2} ${Math.min(a.y,b.y)-25-index%3*13} ${b.x} ${b.y}`;
  if(a.y===b.y||a.x===b.x)return `M${a.x} ${a.y} L${b.x} ${b.y}`;
  const x=b.x>=719?b.x:a.x<=42?a.x:(a.x+b.x)/2;
  return `M${a.x} ${a.y} H${x} V${b.y} H${b.x}`;
}
export default function WiringSchematic({state,wires,selectedTerminal,selectedTarget,selectedWire,onTerminal,onWire,onAction,onMoveWire}:{state:SimState;wires:Wire[];selectedTerminal:string|null;selectedTarget?:string|null;selectedWire:number|null;onTerminal:(id:string)=>void;onWire:(id:number)=>void;onAction:(action:LabAction)=>void;onMoveWire?:(wireId:number,endpoint:'from'|'to',terminalId:string)=>void}){
 const svg=useRef<SVGSVGElement>(null);
 const gesture=useRef<{wireId:number;endpoint:'from'|'to';anchor:string;origin:string;pointer:number;screen:Point}|null>(null);
 const [drag,setDrag]=useState<{anchor:string;cursor:Point}|null>(null);
 const coords=sceneTerminals(state.mode);
 const useLadder=!['series','parallel','two-way'].includes(state.mode);
 const controlPoints=useLadder?controlLayout(state.mode):{};
 const point=(id:string)=>controlPoints[id]||({x:75+(coords[id][0]+2.5)*95,y:65+(coords[id][2]+2.5)*65});
 const result=simulateWired(state,wires);const components:Component[]=[];
 const add=(a:string,b:string,name:string,kind:Component['kind'],closed=true,action?:LabAction)=>components.push({a,b,name,kind,closed,action});
 if(state.mode==='series'||state.mode==='parallel'){add('L1a','L1b','LAMP 1','load');add('L2a','L2b','LAMP 2','load');}
 else if(state.mode==='two-way'){add('L1a','L1b','LAMP 1','load');add('S1C',state.switchA?'S1A':'S1B','S1','contact',true,'switch-a');add('S2C',state.switchB?'S2A':'S2B','S2','contact',true,'switch-b');}
 else {
  add('STOP1','STOP2','STOP','protection',!state.stop,'stop');add('A1','A2','K1 COIL','coil',result.contactor);
  if(state.mode==='tank'){add('DR1','DR2','DRY RUN','protection',!state.overload,'overload');add('LOW1','LOW2','LOW FLOAT','sensor',state.switchA,'switch-a');add('HIGH1','HIGH2','HIGH FLOAT','sensor',!state.switchB,'switch-b');}
  else{add('OL1','OL2','OVERLOAD','protection',!state.overload,'overload');add('START1','START2',state.mode==='jog'?'JOG':'START','contact',state.start,'start');}
  if(state.mode!=='jog')add('AUX1','AUX2','K1 AUX','contact',state.holding&&state.fault!=='holding');
  if(state.mode==='reverse')add('DIR1','DIR2','DIRECTION','contact',true,'reverse');
  if(state.mode==='star-delta'||state.mode==='sequence')add('T1','T2','TIMER','timer',state.mode==='sequence'?!!result.timerPowered:result.contactor);
  if(state.mode==='sequence'){add('SEQ1','SEQ2','DELAY 3s','timer',!!result.timerPowered&&state.elapsed>=3&&result.contactor);add('K1RUN1','K1RUN2','K1 PERMIT','contact',result.contactor);add('K2A1','K2A2','K2 COIL','coil',!!result.secondaryRunning);add('K2X1','K2X2','K2 AUX','contact',!!result.secondaryRunning);add('IND1','IND2','M2 STATUS','load',!!result.secondaryIndicator);}
 }
 const pointerPoint=(clientX:number,clientY:number)=>{const matrix=svg.current?.getScreenCTM();if(!svg.current||!matrix)return {x:0,y:0};const p=svg.current.createSVGPoint();p.x=clientX;p.y=clientY;const result=p.matrixTransform(matrix.inverse());return {x:result.x,y:result.y};};
 const chosen=wires.find(w=>w.id===selectedWire);
 const simple=state.mode==='series'||state.mode==='parallel';
 const legend=Object.entries(palette).filter(([kind])=>components.some(component=>component.kind===kind));
 const legendY=simple?344:452;
 const legendHeight=legend.length>3?67:39;
 const viewTop=simple?85:0;
 const viewBottom=legendY+legendHeight-8;
 function finishDrag(event:PointerEvent<SVGSVGElement>){
   const current=gesture.current;
   if(!current||current.pointer!==event.pointerId)return;
   gesture.current=null;
   setDrag(null);
   if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId);
   if(state.power)return;
   if(Math.hypot(event.clientX-current.screen.x,event.clientY-current.screen.y)<5){
     onTerminal(current.origin);
     return;
   }
   const release=pointerPoint(event.clientX,event.clientY);
   const nearest=Object.keys(coords).map(id=>({id,distance:Math.hypot(point(id).x-release.x,point(id).y-release.y)})).sort((a,b)=>a.distance-b.distance)[0];
   if(nearest&&nearest.distance<25&&nearest.id!==current.anchor&&nearest.id!==current.origin)onMoveWire?.(current.wireId,current.endpoint,nearest.id);
 }
 return <svg ref={svg} viewBox={`0 ${viewTop} 760 ${viewBottom-viewTop}`} className="ws-circuit editable-schematic" aria-label="Editable wiring schematic with component colour legend"
  onPointerMove={event=>{
    const current=gesture.current;
    if(!current||current.pointer!==event.pointerId)return;
    if(Math.hypot(event.clientX-current.screen.x,event.clientY-current.screen.y)>=5)setDrag({anchor:current.anchor,cursor:pointerPoint(event.clientX,event.clientY)});
  }}
  onPointerUp={finishDrag}
  onPointerCancel={()=>{gesture.current=null;setDrag(null);}}
  onLostPointerCapture={()=>{gesture.current=null;setDrag(null);}}>
  <defs><pattern id="wire-dots" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".7" fill="#c2cce3"/></pattern></defs><rect y={viewTop} width="760" height={viewBottom-viewTop} fill="url(#wire-dots)" pointerEvents="none"/>
  {wires.map((w,i)=>{if(!coords[w.from]||!coords[w.to])return null;const a=point(w.from),b=point(w.to),d=wirePath(a,b,i,useLadder);return <g key={w.id} role="button" tabIndex={0} aria-label={`Select wire ${w.from} to ${w.to}`} onClick={()=>!drag&&onWire(w.id)} onKeyDown={e=>(e.key==='Enter'||e.key===' ')&&onWire(w.id)} style={{cursor:'pointer'}}><path d={d} fill="none" stroke="transparent" strokeWidth="18" pointerEvents="stroke"/><path d={d} pointerEvents="none" style={{stroke:w.id===selectedWire?'#d22b82':w.from==='P'||w.to==='P'?'#d14c46':w.to==='N'||w.from==='N'?'#347ac9':'#8093a8',strokeWidth:w.id===selectedWire?5:3,fill:'none'}}/></g>})}
  {components.map(({a,b,name,kind,closed,action})=>{const p=point(a),q=point(b),x=(p.x+q.x)/2,y=(p.y+q.y)/2,color=palette[kind];return <g key={name} role={action?'button':undefined} tabIndex={action?0:undefined} aria-label={`${name}: ${closed?'closed or energised':'open or released'}${action?', activate to operate':''}`} onClick={()=>action&&onAction(action)} onKeyDown={e=>e.key==='Enter'&&action&&onAction(action)} style={{cursor:action?'pointer':'default'}}><path d={`M${p.x} ${p.y}L${q.x} ${q.y}`} stroke={color} strokeWidth="3" strokeDasharray={closed?undefined:'3 5'}/><rect x={x-37} y={y-13} width="74" height="26" rx="4" fill={closed?'#ffffff':'#edf0f5'} stroke={color} strokeWidth="2"/><text x={x} y={y+4} textAnchor="middle" fill={color} style={{fontSize:10,fontWeight:700}}>{name}</text><text x={x} y={y-19} textAnchor="middle" fill={color} style={{fontSize:9}}>{kind==='load'?'RESISTIVE LOAD':kind==='coil'||kind==='timer'?(closed?'ENERGISED':'RELEASED'):(closed?'CLOSED':'OPEN')}</text></g>})}
  {selectedTerminal&&selectedTarget&&<path className="pending-circuit-wire" d={wirePath(point(selectedTerminal),point(selectedTarget),0,useLadder)} fill="none" stroke="#43876c" strokeWidth="4" strokeDasharray="7 5" pointerEvents="none"/>}
  {Object.keys(coords).map(id=>{
    const p=point(id);
    const from=selectedTerminal===id,to=selectedTarget===id;
    const sameRow=Object.keys(coords).filter(other=>other!==id&&Math.abs(point(other).y-p.y)<19).map(other=>Math.abs(point(other).x-p.x));
    const halfWidth=Math.min(24,...sameRow.map(gap=>Math.max(12,(gap-3)/2)));
    const outline=from?'#af6634':to?'#25765b':id==='P'?'#d14c46':id==='N'?'#347ac9':'#3f665c';
    return <g key={id} role="button" tabIndex={0} aria-label={`Terminal ${id}`} aria-pressed={from||to} className="schematic-terminal"
      onClick={()=>onTerminal(id)} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();onTerminal(id);}}}>
      <rect x={p.x-halfWidth} y={p.y-15} width={halfWidth*2} height="43" rx="5" fill="transparent" pointerEvents="all"/>
      <circle cx={p.x} cy={p.y} r="8" fill={from?'#ffd697':to?'#b7dfc6':'#fffef5'} stroke={outline} strokeWidth={from||to?3:2}/>
      <rect x={p.x-halfWidth} y={p.y+10} width={halfWidth*2} height="17" rx="3" fill={from?'#fff0d8':to?'#dcefe2':'#f7faf0'} opacity=".96" pointerEvents="none"/>
      <text x={p.x} y={p.y+22} textAnchor="middle" fill="#243e36" style={{fontSize:11,fontWeight:650}} pointerEvents="none">{id}</text>
    </g>;
  })}
  {chosen&&onMoveWire&&!state.power&&(['from','to'] as const).map(endpoint=>{
    const p=point(chosen[endpoint]);
    return <circle key={endpoint} cx={p.x} cy={p.y} r="12" className="wire-endpoint-handle" fill="#fce1f1" stroke="#ce2984" strokeWidth="3"
      aria-label={`Drag ${endpoint} endpoint of selected wire`} onPointerDown={event=>{
        if(!event.isPrimary||event.button!==0)return;
        event.preventDefault();event.stopPropagation();
        svg.current?.setPointerCapture(event.pointerId);
        gesture.current={wireId:chosen.id,endpoint,anchor:chosen[endpoint==='from'?'to':'from'],origin:chosen[endpoint],pointer:event.pointerId,screen:{x:event.clientX,y:event.clientY}};
      }}/>;
  })}
  {drag&&<path d={wirePath(point(drag.anchor),drag.cursor,0,false)} stroke="#ce2984" strokeWidth="4" strokeDasharray="6 4" fill="none" pointerEvents="none"/>}
  <g transform={`translate(28 ${legendY})`}><rect x="-8" y="-12" width="720" height={legendHeight} rx="7" fill="#f8faff" stroke="#d7dfeb"/>{legend.map(([name,color],i)=><g key={name} transform={`translate(${i%3*235} ${Math.floor(i/3)*28})`}><rect width="12" height="12" rx="3" fill={color}/><text x="20" y="11" fill="#34435f" style={{fontSize:11}}>{name==='protection'?'Protection / stop':name==='sensor'?'Level sensors':name==='contact'?'Switches / auxiliary':name==='coil'?'Contactor coils':name==='timer'?'Timer / delay':'Resistive lamps'}</text></g>)}</g>
 </svg>;
}
