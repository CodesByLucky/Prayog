import {lazy,Suspense,useEffect,useMemo,useRef,useState} from 'react';
import {ArrowRight,Check,Lightbulb,Plus,Power,RotateCcw,Trash2,Undo2,X,Zap,Box,CircuitBoard,Settings2} from 'lucide-react';
import {benchParts,benchVoltage,exampleBench,isSource,partKinds,pinsFor,portOffset,solveBench,starterBench,validateBench,type BenchDocument,type BenchExample,type BenchPart,type PartKind} from './sandboxEngine';
import {normaliseSpoken,type VoiceCommand} from './learning';
import './SandboxBench.css';

const BenchModel3D=lazy(()=>import('./BenchModel3D'));
type Pending={kind:'add';part:PartKind}|{kind:'wire';from:string;to:string}|{kind:'power';value:boolean};
const names:Record<string,PartKind>={source:'battery',battery:'battery','dc source':'battery','ac source':'ac-source',resistor:'resistor',lamp:'lamp',switch:'switch',motor:'motor','dc motor':'motor',transformer:'transformer',mcb:'mcb',breaker:'mcb'};
const label=(kind:PartKind)=>benchParts[kind].label;
const clamp=(value:number,min:number,max:number)=>Math.max(min,Math.min(max,value));
function load(){
  try{const data=JSON.parse(localStorage.getItem('prayog-free-bench')||'null');if(validateBench(data))return data;}
  catch{/* The starter remains available without stored data. */}
  return starterBench();
}
function DeviceIcon({kind}:{kind:PartKind}){
  if(kind==='lamp')return <Lightbulb size={19}/>;
  if(kind==='battery'||kind==='ac-source')return <Zap size={19}/>;
  if(kind==='resistor')return <span>Ω</span>;
  if(kind==='transformer')return <CircuitBoard size={19}/>;
  if(kind==='motor')return <Settings2 size={19}/>;
  return <Power size={19}/>;
}
function DeviceSymbol({part,live}:{part:BenchPart;live:boolean}){
  switch(part.kind){
    case 'battery':return <g className="sb-symbol"><path d="M-12-22V22 M1-13V13 M12-22V22 M23-13V13"/><text x="-24" y="-24">+</text><text x="21" y="-24">−</text></g>;
    case 'ac-source':return <g className="sb-symbol sb-source-symbol"><circle r="23"/><path d="M-16 0Q-8-18 0 0T16 0"/></g>;
    case 'lamp':return <g className={'sb-symbol sb-lamp '+(live?'lit':'')}><circle r="23"/><path d="M-15-15L15 15 M-15 15L15-15"/></g>;
    case 'motor':return <g className={'sb-symbol sb-motor '+(live?'turning':'')}><circle r="23"/><text y="7" textAnchor="middle" fontSize="19">M</text></g>;
    case 'resistor':return <g className="sb-symbol"><rect x="-24" y="-10" width="48" height="20" rx="2"/></g>;
    case 'transformer':return <g className="sb-symbol sb-transformer"><path d="M-47-13H-17c17 0 17 8 0 8 17 0 17 10 0 10 17 0 17 8 0 8h-30M47-13H17c-17 0-17 8 0 8-17 0-17 10 0 10-17 0-17 8 0 8h30M-4-19V19M4-19V19"/></g>;
    case 'mcb':return <g className={'sb-symbol sb-mcb '+(part.tripped?'tripped':'')}><rect x="-25" y="-18" width="50" height="36" rx="4"/><path d={part.closed?'M-19 0H19':'M-19 0L15-10'}/></g>;
    default:return <g className="sb-symbol"><path d={part.closed?'M-23 0H23':'M-23 0L18-20'}/><circle cx="-23" r="3"/><circle cx="23" r="3"/></g>;
  }
}

export default function SandboxBench(){
  const [doc,setDoc]=useState<BenchDocument>(load);
  const [view,setView]=useState<'layout'|'3d'>('layout');
  const [powered,setPowered]=useState(false);
  const [selected,setSelected]=useState<string|null>('B1');
  const [from,setFrom]=useState<string|null>(null);
  const [to,setTo]=useState('');
  const [notice,setNotice]=useState('Choose a component or load an experiment.');
  const [undo,setUndo]=useState<BenchDocument[]>([]);
  const [pending,setPending]=useState<Pending|null>(null);
  const [probeA,setProbeA]=useState('B1:a');
  const [probeB,setProbeB]=useState('B1:b');
  const [reading,setReading]=useState('—');
  const [cursor,setCursor]=useState({x:300,y:200});
  const [dragging,setDragging]=useState<string|null>(null);
  const svg=useRef<SVGSVGElement>(null);
  const drag=useRef<{id:string;dx:number;dy:number;before:BenchDocument;moved:boolean}|null>(null);
  const result=useMemo(()=>solveBench(doc,powered),[doc,powered]);
  const part=doc.parts.find(p=>p.id===selected);
  const ports=useMemo(()=>doc.parts.flatMap(pinsFor),[doc.parts]);
  const symbolUnits=result.mode==='AC'?'V RMS':'V';

  useEffect(()=>{
    try{localStorage.setItem('prayog-free-bench',JSON.stringify(doc));}catch{/* Changes still work for this session. */}
    setReading('—');
  },[doc,powered]);
  useEffect(()=>{
    if(!result.tripped.length)return;
    const names=result.tripped.join(', ');
    setNotice(`${names} tripped. Isolate the source before resetting the breaker.`);
    setDoc(doc=>({...doc,parts:doc.parts.map(part=>result.tripped.includes(part.id)?{...part,closed:false,tripped:true}:part)}));
  },[result.tripped]);

  function commit(next:BenchDocument){
    if(powered){setNotice('Isolate the source before editing the board.');return false;}
    if(!validateBench(next)){setNotice('Check component values and terminal connections.');return false;}
    setUndo(u=>[...u,doc].slice(-25));setDoc(next);setPending(null);return true;
  }
  function add(kind:PartKind,point?:{x:number;y:number}){
    if(powered){setNotice('Isolate before adding components.');return;}
    if(doc.parts.length>=40){setNotice('The board supports up to 40 components.');return;}
    if((kind==='battery'||kind==='ac-source')&&doc.parts.some(isSource)){setNotice('Remove the existing source before adding another.');return;}
    const {prefix,initial}=benchParts[kind];
    let n=1;
    while(doc.parts.some(p=>p.id===prefix+n))n++;
    const device:BenchPart={id:prefix+n,kind,x:point?.x??190+((doc.parts.length*97)%535),y:point?.y??110+((doc.parts.length*51)%278),value:initial,closed:kind==='mcb'};
    if(commit({...doc,parts:[...doc.parts,device]})){setSelected(device.id);setNotice(`${label(kind)} ${device.id} added.`);}
  }
  function checkWire(a:string,b:string){
    if(powered)return 'Isolate the source before wiring.';
    if(!ports.includes(a)||!ports.includes(b)||a===b)return 'Choose two different terminals.';
    if(doc.wires.length>=100)return 'The board is at its wire limit.';
    if(doc.wires.some(w=>(w.from===a&&w.to===b)||(w.from===b&&w.to===a)))return 'Those terminals are already connected.';
    return '';
  }
  function proposeWire(first:string,second:string){
    const problem=checkWire(first,second);
    if(problem){setPending(null);setNotice(problem);return problem;}
    setPending({kind:'wire',from:first,to:second});
    return `Connect ${first} to ${second}? Say confirm.`;
  }
  function terminal(id:string){
    if(powered){setNotice('Isolate the source before wiring.');return;}
    if(!from){setFrom(id);setTo('');setPending(null);setNotice(`${id} selected. Choose the other terminal.`);return;}
    if(from===id){setFrom(null);setTo('');setPending(null);setNotice('Selection cleared.');return;}
    setTo(id);
    const message=proposeWire(from,id);
    setNotice(message);
  }
  function setPower(next:boolean){
    setPowered(next);setPending(null);setFrom(null);setTo('');
    setNotice(next?'Source energised.':'Source isolated.');
  }
  function confirm(){
    if(!pending)return;
    if(pending.kind==='add')add(pending.part);
    else if(pending.kind==='power')setPower(pending.value);
    else{
      const {from,to}=pending,problem=checkWire(from,to);
      if(problem)setNotice(problem);
      else if(commit({...doc,wires:[...doc.wires,{id:crypto.randomUUID(),from,to}]})){
        setNotice(`Connected ${from} → ${to}.`);setFrom(null);setTo('');
      }
    }
    setPending(null);
  }
  function readMeter(){
    if(result.error){setReading('CHECK CIRCUIT');return result.error;}
    const value=benchVoltage(result,probeA,probeB);
    if(value===null){setReading('FLOATING');return 'The probes do not share a measurable reference.';}
    const display=result.mode==='AC'?Math.abs(value):value;
    setReading(display.toFixed(2)+' '+symbolUnits);
    return `The probes read ${display.toFixed(2)} volts${result.mode==='AC'?' RMS':''}.`;
  }
  function interpret(text:string){
    const command=normaliseSpoken(text);
    if(/^(3d|show 3d|three d|show layout|layout)$/.test(command)){setView(/layout/.test(command)?'layout':'3d');return 'View changed.';}
    if(/^(confirm|confirm action)$/.test(command)){if(!pending)return 'There is no change to confirm.';confirm();return 'Change applied.';}
    if(/^(cancel|cancel action)$/.test(command)){setPending(null);setFrom(null);setTo('');return 'Change cancelled.';}
    if(/^(read meter|measure voltage)$/.test(command))return readMeter();
    setPending(null);
    const switching=command.match(/^switch (open|close|toggle)(?: s ?(\d+))?$/);
    if(switching){
      const switches=doc.parts.filter(p=>p.kind==='switch');
      if(!switches.length)return 'There is no switch on the board. Say “add a switch” first.';
      const wanted=switching[2]?switches.find(p=>p.id.toUpperCase()==='S'+switching[2]):switches.length===1?switches[0]:undefined;
      if(!wanted)return `Which switch? Say ${switches.map(p=>p.id).join(' or ')}.`;
      const closed=switching[1]==='toggle'?!wanted.closed:switching[1]==='close';
      if(wanted.closed===closed)return `${wanted.id} is already ${closed?'closed (ON)':'open (OFF)'}.`;
      updateDevice({...wanted,closed});setSelected(wanted.id);
      const message=`${wanted.id} ${closed?'closed. Circuit path complete':'opened. Circuit path broken'}${powered?'':'. The board is isolated, say “power on” to energise'}.`;
      setNotice(message);return message;
    }
    const added=command.match(/^(?:add|place|insert) (?:an? )?(.+)$/);
    if(added&&names[added[1]]){
      const kind=names[added[1]];
      if(powered)return 'Isolate before adding components.';
      if(doc.parts.length>=40)return 'The board is at its component limit.';
      if((kind==='battery'||kind==='ac-source')&&doc.parts.some(isSource))return 'This board supports one source.';
      setPending({kind:'add',part:kind});return `Add ${label(kind)}? Say confirm.`;
    }
    const connection=command.match(/^connect ([ablmqrst]\s*\d+)[:\s]+([ab]|[ps]\s*[12]) (?:to|with) ([ablmqrst]\s*\d+)[:\s]+([ab]|[ps]\s*[12])$/);
    if(connection){
      const port=(name:string,pin:string)=>name.replace(/\s/g,'').toUpperCase()+':'+pin.replace(/\s/g,'');
      return proposeWire(port(connection[1],connection[2]),port(connection[3],connection[4]));
    }
    if(/^(power on|energise|energize|supply on|bijli chalu(?: karo)?)$/.test(command)){setPending({kind:'power',value:true});return 'Energise the board? Say confirm.';}
    if(/^(power off|isolate|supply off|bijli band(?: karo)?)$/.test(command)){setPending({kind:'power',value:false});return 'Isolate the board? Say confirm.';}
    return 'Try “add a motor”, “connect A1 a to T1 p1”, or “power on”.';
  }
  useEffect(()=>{
    function handler(event:Event){
      const {detail}=event as CustomEvent<VoiceCommand>;
      if(detail.handled||!/^(?:add|place|insert|connect|power|energise|energize|supply|isolate|bijli|confirm|cancel|switch (?:open|close|toggle)|read meter|measure voltage|(?:show )?(?:3d|layout)|three d)\b/i.test(detail.text.trim()))return;
      detail.handled=true;detail.reply=interpret(detail.text);
    }
    window.addEventListener('prayog-command',handler);
    return ()=>window.removeEventListener('prayog-command',handler);
  });

  function position(id:string){
    const [partId,pin]=id.split(':');
    const p=doc.parts.find(p=>p.id===partId);
    if(!p)return {x:0,y:0};
    const [dx,dy]=portOffset(p,pin);
    return {x:p.x+dx,y:p.y+dy};
  }
  function boardPoint(clientX:number,clientY:number){
    const canvas=svg.current!;
    const point=canvas.createSVGPoint();point.x=clientX;point.y=clientY;
    const matrix=canvas.getScreenCTM();
    const local=matrix?point.matrixTransform(matrix.inverse()):point;
    return {x:clamp(local.x,58,742),y:clamp(local.y,60,440)};
  }
  function updateDevice(updated:BenchPart){
    setDoc(doc=>({...doc,parts:doc.parts.map(p=>p.id===updated.id?updated:p)}));
  }
  function loadExample(which:BenchExample){
    const next=exampleBench(which);
    if(!commit(next))return;
    setSelected(null);setFrom(null);setTo('');
    const source=next.parts.find(isSource);
    setProbeA(source?source.id+':a':'');setProbeB(source?source.id+':b':'');
    setNotice(which==='blank'?'Add a component to begin.':'Example loaded.');
  }
  function removeComponent(){
    if(!part)return;
    if(commit({...doc,parts:doc.parts.filter(p=>p.id!==part.id),wires:doc.wires.filter(w=>!w.from.startsWith(part.id+':')&&!w.to.startsWith(part.id+':'))})){
      setSelected(null);setFrom(null);setTo('');setNotice(`Removed ${part.id} and its wires.`);
    }
  }
  const trippedParts=doc.parts.filter(p=>p.tripped);
  const indicator=trippedParts.length?trippedParts.map(p=>p.id).join(', ')+' tripped.':null;
  return <section className="sandbox-bench">
    <header className="sb-header"><div><h1>Build bench</h1><p>Place components, connect terminals and test your circuit.</p></div></header>
    <div className="sb-layout">
      <aside className="sb-tray"><strong>Components</strong><p>{view==='layout'?'Drag onto the board or click to add.':'Click a component to add it.'}</p>
        {partKinds.map(kind=><button key={kind} draggable={!powered&&view==='layout'} disabled={powered} onDragStart={e=>e.dataTransfer.setData('application/prayog-part',kind)} onClick={()=>add(kind)}>
          <span className={'sb-part-icon part-'+kind}><DeviceIcon kind={kind}/></span>
          <span>{label(kind)}<small>{benchParts[kind].detail}</small></span><Plus size={15}/>
        </button>)}
        <details className="sb-scope"><summary>Model limits</summary><p>One low-voltage source. AC is steady-state RMS with ideal transformers and resistive loads. The DC motor uses an armature resistance. MCBs use an immediate current threshold, without a time curve.</p></details>
      </aside>

      <section className="sb-board-wrap" aria-label="Build circuit">
        <div className="sb-toolbar">
          <div className="sb-view" aria-label="Build view"><button aria-pressed={view==='layout'} onClick={()=>setView('layout')}><CircuitBoard size={15}/> Layout</button><button aria-pressed={view==='3d'} onClick={()=>setView('3d')}><Box size={15}/> 3D</button></div>
          <div><select aria-label="Load circuit example" value="" disabled={powered} onChange={e=>{if(e.target.value)loadExample(e.target.value as BenchExample)}}>
            <option value="">New experiment</option><option value="blank">Blank board</option><option value="series">Series lamps</option><option value="parallel">Parallel lamps</option><option value="motor">DC motor + MCB</option><option value="transformer">AC transformer</option>
          </select>
          <button aria-label="Undo board edit" disabled={powered||!undo.length} onClick={()=>{setDoc(undo.at(-1)!);setUndo(u=>u.slice(0,-1));setFrom(null);setTo('');setSelected(null);setPending(null);setNotice('Previous board restored.');}}><Undo2 size={16}/></button>
          <button aria-label="Reset freeform board" disabled={powered} onClick={()=>{commit(starterBench());setSelected('B1');setFrom(null);setTo('');setProbeA('B1:a');setProbeB('B1:b');setNotice('Starter board restored.');}}><RotateCcw size={16}/></button>
          <button className={powered?'sb-live':'sb-energise'} onClick={()=>setPower(!powered)}><Power size={15}/>{powered?'Isolate':'Energise'}</button></div>
        </div>
        {pending&&<div className="sb-pending"><span>{pending.kind==='add'?`Add ${label(pending.part)}?`:pending.kind==='wire'?`Connect ${pending.from} → ${pending.to}?`:pending.value?'Energise source?':'Isolate source?'}</span><button onClick={confirm}>Confirm <Check size={15}/></button><button aria-label="Cancel proposed edit" onClick={()=>{setPending(null);setFrom(null);setTo('');}}><X size={16}/></button></div>}
        {view==='3d'?<Suspense fallback={<div className="sb-3d-loading" role="status">Opening 3D view…</div>}><BenchModel3D parts={doc.parts} wires={doc.wires} terminals={ports} powered={powered} selected={selected} activeTerminal={from} currents={result.partCurrents} onSelect={setSelected} onTerminal={terminal}/></Suspense>:
        <svg ref={svg} viewBox="0 0 800 500" className="sb-canvas" aria-label="Freeform circuit canvas"
          onDragOver={event=>event.preventDefault()}
          onDrop={event=>{event.preventDefault();const kind=event.dataTransfer.getData('application/prayog-part') as PartKind;if(partKinds.includes(kind))add(kind,boardPoint(event.clientX,event.clientY));}}
          onPointerMove={event=>{
            const point=boardPoint(event.clientX,event.clientY);if(from)setCursor(point);
            if(drag.current&&!powered){
              const {id,dx,dy}=drag.current;drag.current.moved=true;
              setDoc(board=>({...board,parts:board.parts.map(p=>p.id===id?{...p,x:clamp(point.x-dx,58,742),y:clamp(point.y-dy,60,440)}:p)}));
            }
          }}
          onPointerUp={()=>{if(drag.current?.moved){const previous=drag.current.before;setUndo(u=>[...u,previous].slice(-25));}drag.current=null;setDragging(null);}}
          onPointerCancel={()=>{if(drag.current?.moved)setDoc(drag.current.before);drag.current=null;setDragging(null);}}>
          <defs><pattern id="sb-grid" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".85" fill="#9bb39b"/></pattern></defs>
          <rect width="800" height="500" fill="url(#sb-grid)" opacity=".45"/>
          {doc.wires.map((wire,i)=>{
            const a=position(wire.from),b=position(wire.to),bend=Math.min(70,Math.abs(a.x-b.x)/3+25);
            const d=`M${a.x} ${a.y}C${a.x+bend} ${a.y+25} ${b.x-bend} ${b.y+25} ${b.x} ${b.y}`;
            return <g key={wire.id}><path className="sb-wire-shadow" d={d}/><path className="sb-wire" style={{stroke:['#ca7356','#5791ae','#8a8a4e','#8c79a7'][i%4]}} d={d}/></g>;
          })}
          {from&&<path className="sb-ghost-wire" d={`M${position(from).x} ${position(from).y}Q${cursor.x-30} ${cursor.y+35} ${cursor.x} ${cursor.y}`}/>}
          {doc.parts.map(p=><g key={p.id} transform={`translate(${p.x} ${p.y})`} className={`sb-component ${selected===p.id?'selected':''} ${dragging===p.id?'dragging':''}`} role="button" tabIndex={0} aria-label={`${p.id} ${label(p.kind)}. Select, then arrow keys to move.`}
            onClick={()=>setSelected(p.id)}
            onKeyDown={e=>{
              if(e.key==='Enter'||e.key===' '){e.preventDefault();setSelected(p.id);}
              if(!powered&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){
                e.preventDefault();
                commit({...doc,parts:doc.parts.map(x=>x.id!==p.id?x:{...x,x:clamp(x.x+(e.key==='ArrowRight'?10:e.key==='ArrowLeft'?-10:0),58,742),y:clamp(x.y+(e.key==='ArrowDown'?10:e.key==='ArrowUp'?-10:0),60,440)})});
              }
            }}
            onPointerDown={e=>{setSelected(p.id);if(powered||e.button!==0)return;e.preventDefault();const point=boardPoint(e.clientX,e.clientY);drag.current={id:p.id,dx:point.x-p.x,dy:point.y-p.y,before:doc,moved:false};setDragging(p.id);e.currentTarget.setPointerCapture(e.pointerId);}}>
            <rect className="sb-selection" x="-56" y="-38" width="112" height="92" rx="12"/>
            {p.kind!=='transformer'&&<path className="sb-leads" d="M-42 0H-23 M23 0H42"/>}
            <DeviceSymbol part={p} live={powered&&!result.error&&Math.abs(result.partCurrents[p.id]||0)>1e-6}/>
            <text className="sb-component-label" y="43" textAnchor="middle">{p.id} · {p.kind==='switch'?p.closed?'closed':'open':p.tripped?'tripped':p.value+' '+benchParts[p.kind].unit}</text>
            {benchParts[p.kind].pins.map(pin=>{
              const [x,y]=portOffset(p,pin),id=p.id+':'+pin;
              return <g key={pin} className={`sb-port ${from===id||to===id?'chosen':''}`} role="button" tabIndex={0} aria-label={`Connect terminal ${p.id} ${pin}`}
                onPointerDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();terminal(id);}}
                onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();terminal(id);}}}>
                <circle cx={x} cy={y} r="13" fill="transparent" pointerEvents="all" className="sb-port-hit"/>
                <circle cx={x} cy={y} r="7"/><text x={p.kind==='transformer'?x+(x<0?-13:13):x} y={p.kind==='transformer'?y+4:y+20} textAnchor="middle">{pin}</text>
              </g>;
            })}
          </g>)}
          {!doc.parts.length&&<text x="400" y="250" textAnchor="middle" className="sb-empty">Drop a component here</text>}
        </svg>}
        <div className={`sb-feedback ${result.error||indicator?'error':''}`} role="status">{result.error||[indicator,notice].filter(Boolean).join(' ')}</div>
      </section>

      <aside className="sb-inspector">
        <section><strong>Component</strong>{part?<><h3>{part.id} <span>{label(part.kind)}</span></h3>
          {part.kind!=='switch'&&<ValueField key={part.id+':'+part.value} part={part} disabled={powered} onChange={value=>commit({...doc,parts:doc.parts.map(p=>p.id===part.id?{...p,value}:p)})}/>}
          {(part.kind==='switch'||part.kind==='mcb')&&<button className="sb-switch-toggle" disabled={!!part.tripped&&powered} onClick={()=>{
            if(part.tripped){updateDevice({...part,tripped:false,closed:false});setNotice(`${part.id} reset and open.`);return;}
            updateDevice({...part,closed:!part.closed});setNotice(`${part.id} ${part.closed?'opened':'closed'}.`);
          }}>{part.tripped?'Reset trip':part.closed?`Open ${part.kind==='mcb'?'MCB':'switch'}`:`Close ${part.kind==='mcb'?'MCB':'switch'}`} <Power size={14}/></button>}
          {part.kind==='transformer'&&result.mode!=='AC'&&<p className="sb-device-note">Use an AC source to transfer voltage to the secondary.</p>}
          {part.kind==='motor'&&result.mode==='AC'&&<p className="sb-device-note">This motor responds to DC only.</p>}
          <dl>
            <div><dt>{part.kind==='transformer'?'Primary voltage':'Voltage across'}</dt><dd>{formatPotential(result.partVoltages[part.id],symbolUnits,result.error,result.mode==='AC')}</dd></div>
            {part.kind==='transformer'&&<div><dt>Secondary voltage</dt><dd>{formatPotential(result.secondaryVoltages[part.id],symbolUnits,result.error,result.mode==='AC')}</dd></div>}
            <div><dt>{part.kind==='transformer'?'Primary current':'Branch current'}</dt><dd>{part.kind==='switch'?'Ideal contact':result.error?'—':Math.abs(result.partCurrents[part.id]||0).toFixed(3)+' A'}</dd></div>
          </dl>
          <button className="sb-remove" disabled={powered} onClick={removeComponent}><Trash2 size={14}/>Remove component</button>
        </>:<p>Select a component to see its values.</p>}</section>
        <section className="sb-meter"><strong>Voltmeter</strong><div className="sb-reading" aria-live="polite">{reading}</div>
          <label>Red probe<select aria-label="Red probe terminal" value={ports.includes(probeA)?probeA:''} onChange={e=>{setProbeA(e.target.value);setReading('—');}}><option value="">Select terminal</option>{ports.map(pin=><option key={pin}>{pin}</option>)}</select></label>
          <label>Black probe<select aria-label="Black probe terminal" value={ports.includes(probeB)?probeB:''} onChange={e=>{setProbeB(e.target.value);setReading('—');}}><option value="">Select terminal</option>{ports.map(pin=><option key={pin}>{pin}</option>)}</select></label>
          <button onClick={readMeter} disabled={!ports.includes(probeA)||!ports.includes(probeB)}>Take reading <ArrowRight size={14}/></button>
          <p>Source current: {result.error?'—':result.sourceCurrent.toFixed(3)+' A'+(result.mode==='AC'?' RMS':'')}</p>
        </section>
        <section><strong>Connections</strong>
          <label>From<select aria-label="Wire from terminal" value={from||''} disabled={powered} onChange={e=>{setPending(null);setFrom(e.target.value||null);}}><option value="">Select terminal</option>{ports.map(pin=><option key={pin}>{pin}</option>)}</select></label>
          <label>To<select aria-label="Wire to terminal" value={to} disabled={powered} onChange={e=>{setPending(null);setTo(e.target.value);}}><option value="">Select terminal</option>{ports.map(pin=><option key={pin}>{pin}</option>)}</select></label>
          <button className="sb-connect" disabled={powered||!from||!to||from===to} onClick={()=>setNotice(proposeWire(from!,to))}>Review connection <Plus size={14}/></button>
          <div className="sb-wire-list">{doc.wires.map(w=><div key={w.id}><span>{w.from} → {w.to}</span><button disabled={powered} aria-label={`Remove wire ${w.from} to ${w.to}`} onClick={()=>{if(commit({...doc,wires:doc.wires.filter(x=>x.id!==w.id)}))setNotice('Wire removed.');}}><X size={15}/></button></div>)}</div>
        </section>
      </aside>
    </div>
  </section>;
}
function formatPotential(value:number|null|undefined,unit:string,error:string|undefined,absolute:boolean){
  if(error)return '—';
  if(value==null)return 'Floating';
  return (absolute?Math.abs(value):value).toFixed(2)+' '+unit;
}
function ValueField({part,disabled,onChange}:{part:BenchPart;disabled:boolean;onChange:(value:number)=>void}){
  const spec=benchParts[part.kind];
  const fieldLabel=part.kind==='transformer'?'Turns ratio (Np / Ns)':part.kind==='mcb'?'Trip current (A)':isSource(part)?'Source voltage ('+spec.unit+')':part.kind==='motor'?'Armature resistance (Ω)':'Resistance (Ω)';
  return <label>{fieldLabel}<input aria-label="Component value" type="number" step="any" min={spec.min} max={spec.max} defaultValue={part.value} disabled={disabled}
    onKeyDown={event=>{if(event.key==='Enter')event.currentTarget.blur();}}
    onBlur={event=>{
      const value=Number(event.currentTarget.value);
      if(!Number.isFinite(value)||value<spec.min||value>spec.max){event.currentTarget.value=String(part.value);return;}
      if(value!==part.value)onChange(value);
    }}/></label>;
}

