import {useEffect, useMemo, useRef, useState} from 'react';
import {ArrowRight, Check, ChevronsUpDown, Gauge, MessageCircle, Play, Power, RotateCcw, Square, Trash2, Undo2, Waypoints, X, ZoomIn, ZoomOut} from 'lucide-react';
import type {CircuitMode, LabAction, Lesson, SimState} from './types';
import {initialState, applyAction, parseCommand} from './engine';
import {resolveVoice, spokenTerminal, type VoicePreview, type MeterMode} from './voice';
import CircuitScene from './CircuitScene';
import WiringSchematic from './WiringSchematic';
import {defaultWires,terminalIds,simulateWired,normaliseLatch,conductorContinuity,readWires} from './wiring';
import type {Wire} from './network';
import './workshop.css';
import './editor.css';
import {getTeachingLesson} from './curriculum';
import {LessonReading,PracticalGuide} from './LessonContent';
import ClassroomTutor from './ClassroomTutor';
import {readLearning,saveLearning,learningPercent,normaliseSpoken,type LessonPhase,type VoiceCommand} from './learning';
import {supportedModes,isControlMode} from './wiring';

const modes = supportedModes;
type Log = {text:string; at:string};

export default function Workshop({lesson,initialPhase,onComplete,onSetup,completed}:{lesson:Lesson;initialPhase?:LessonPhase;onComplete:()=>void;onSetup:()=>void;completed:boolean}) {
  const mode = modes.includes(lesson.id as CircuitMode) ? lesson.id as CircuitMode : 'dol';
  const content=useMemo(()=>getTeachingLesson(lesson),[lesson]);
  const [learning,setLearning]=useState(()=>{
    const saved=readLearning(lesson.id);
    return initialPhase?{...saved,phase:initialPhase}:saved;
  });
  const phase=learning.phase;
  const percent=completed?100:learningPercent(learning,content.practical.length);
  function setPhase(phase:LessonPhase){if(phase!=='practice')clearEdit();setLearning(r=>({...r,phase}));}
  useEffect(()=>{saveLearning(lesson.id,learning)},[lesson.id,learning]);
  const [view,setView]=useState<'3d'|'schematic'>('3d');
  const [diagramZoom,setDiagramZoom]=useState(false);
  const [state,setState] = useState<SimState>(()=>initialState(mode));
  const [wires,setWires]=useState<Wire[]>(()=>readWires(mode,lesson.id));
  const [probeFrom,setProbeFrom]=useState('P');const [probeTo,setProbeTo]=useState(defaultWires(mode)[0].to);
  const [selectedWire,setSelectedWire]=useState<number|null>(null);
  const [wireMove,setWireMove]=useState<Wire|null>(null);
  const [removePlanned,setRemovePlanned]=useState(false);
  const [tool,setTool]=useState<'wires'|'meter'|'faults'|null>(null);
  const selectedCable=wires.find(wire=>wire.id===selectedWire);
  const result = useMemo(()=>simulateWired(state,wires),[state,wires]);
  const [undo,setUndo] = useState<{state:SimState;wires:Wire[]}[]>([]);
  const [log,setLog] = useState<Log[]>([]);
  const [preview,setPreview] = useState<VoicePreview|null>(null);
  const lastNotice=useRef('');
  const [notice,setNotice] = useState('Inspect the circuit, then choose your first action.');
  const [prediction,setPrediction] = useState('');
  const [predictionSaved,setPredictionSaved] = useState(false);
  const [meter,setMeter] = useState<MeterMode>(()=>isControlMode(mode)?'continuity':'voltage');
  const [reading,setReading] = useState('—');
  const [answer,setAnswer] = useState<number|null>(null);
  const [submitted,setSubmitted] = useState(false);
  const [hint,setHint] = useState(0);
  const [wiringPlan,setWiringPlan]=useState<'clear'|'restore'|null>(null);
  const [wireFrom,setWireFrom] = useState<string|null>(null);
  const [wireTo,setWireTo] = useState<string|null>(null);
  const [mystery,setMystery]=useState<SimState['fault']|null>(null);
  const [revealed,setRevealed]=useState(false);
  const [diagnosis,setDiagnosis]=useState('');
  const [diagnosisFeedback,setDiagnosisFeedback]=useState('');
  const skipLogSave=useRef(true);
  const tutorPanel=useRef<HTMLElement>(null);
  const circuit = lesson.kind !== 'procedure';
  const isMotor = isControlMode(mode);
  const circuitStatus=mystery&&!revealed
    ? (isMotor?`K1 ${result.contactor?'energised':'released'}. Motor ${result.running?'running':'stopped'}.`:`Supply ${state.power?'on':'isolated'}. Total current ${result.current.toFixed(2)} A.`)
    : `${result.stage}. ${result.message}`;

  useEffect(()=>{
    setState(initialState(mode));setWires(readWires(mode,lesson.id));setSelectedWire(null); setUndo([]); skipLogSave.current=true;
    try {const saved=JSON.parse(localStorage.getItem('prayog-attempt-'+lesson.id)||'[]');setLog(Array.isArray(saved)?saved.filter((x:Log)=>typeof x.text==='string'&&typeof x.at==='string'):[]);}catch{setLog([]);}
    clearEdit();
    notify('Inspect the circuit, then choose your first action.'); setPrediction(''); setPredictionSaved(false);
    setReading('—'); setAnswer(null); setSubmitted(false);setHint(0);
    setWireFrom(null);setWireTo(null);setMystery(null);setRevealed(false);setDiagnosis('');setDiagnosisFeedback('');
  },[lesson.id,mode]);
  useEffect(()=>{try{localStorage.setItem('prayog-wiring-'+lesson.id,JSON.stringify(wires));}catch{/* Keep editing available without storage. */}},[wires,lesson.id]);
  useEffect(()=>{if(skipLogSave.current){skipLogSave.current=false;return;}try{localStorage.setItem('prayog-attempt-'+lesson.id,JSON.stringify(log));}catch{/* Practice remains usable if browser storage is unavailable. */}},[log,lesson.id]);
  useEffect(()=>()=>{if('speechSynthesis' in window)window.speechSynthesis.cancel();},[lesson.id]);
  useEffect(()=>{
    if(!['star-delta','sequence'].includes(mode)||!result.contactor||(mode==='sequence'&&!result.timerPowered))return;
    const timer=window.setInterval(()=>setState(s=>s.elapsed>=6?s:{...s,elapsed:Math.round((s.elapsed+.1)*10)/10}),100);
    return ()=>window.clearInterval(timer);
  },[mode,result.contactor,result.timerPowered]);
  function notify(text:string){lastNotice.current=text;setNotice(text);}
  function clearEdit(){
    setWireFrom(null);setWireTo(null);setSelectedWire(null);setWireMove(null);
    setRemovePlanned(false);setPreview(null);setWiringPlan(null);
  }
  function record(text:string){setLog(l=>[{text,at:new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})},...l].slice(0,30));}
  function act(action:LabAction){
    clearEdit();
    if(action==='fault'&&mystery&&!revealed){notify('Finish or reveal this investigation before changing the fault.');return;}
    if(action==='reset'){setMystery(null);setRevealed(false);setDiagnosis('');setDiagnosisFeedback('');setWireFrom(null);setWireTo(null);setUndo([]);setState(initialState(mode));setWires(defaultWires(mode));setSelectedWire(null);setReading('—');notify('Circuit reset. Supply isolated.');record('Reset circuit and ended the previous investigation.');return;}
    if(action==='measure'){measure();return;}
    if(action==='reverse'&&result.contactor){notify('Stop the motor before changing direction.');return;}
    let next=applyAction(state,action);
    if(action==='start')next={...next,holding:state.holding};
    next=normaliseLatch(next,wires);
    if(JSON.stringify(next)===JSON.stringify(state)){
      const message=action==='connect'?'Isolate the supply before changing the conductor.':action==='reverse'?'Stop and isolate the circuit before changing direction.':'No state change. Check the current device state.';
      notify(message);record(message);return;
    }
    setUndo(u=>[...u,{state,wires}].slice(-30));setState(next);setReading('—');
    const nextResult=simulateWired(next,wires);
    const text=mystery&&!revealed?(next.power?(isMotor?`Contactor ${nextResult.contactor?'energised':'released'}. Motor ${nextResult.running?'running':'stopped'}.`:`Supply on. Total current: ${nextResult.current.toFixed(2)} A.`):'Supply isolated.'):nextResult.message;
    notify(text);record(`${action.replaceAll('-',' ')} · ${text}`);
  }
  function measure(selected:MeterMode=meter){
    if(selected==='continuity'&&state.power){notify('Isolate the supply before using continuity mode.');setReading('ISOLATE');return;}
    if(isMotor&&selected!=='continuity'){setReading('N/A');notify('Electrical readings are not modelled for this control-logic exercise. Inspect contact states instead.');return;}
    let value='';
    if(selected==='continuity'){
      const closed=conductorContinuity(state,wires,probeFrom,probeTo);
      value=closed?'CLOSED':'OPEN';
    }else if(selected==='current')value=`${result.current.toFixed(2)} A`;
    else value=`${(isMotor?(result.contactor?state.voltage:0):result.lampVoltage).toFixed(1)} V`;
    setReading(value);record(`Measured ${selected}: ${value}`);notify(`Measurement recorded: ${value}. What does this tell you?`);
  }
  function review(text:string){
    clearEdit();
    const command=normaliseSpoken(text);
    const direct=command.match(/^(connect|join|wire|remove|disconnect|jodo) (?:wire )?(.+?) (?:to|se) (.+)$/i);
    const hinglish=command.match(/^(.+?) (?:ko|को) (.+?) (?:se|से) (?:jodo|जोड़ो)$/i);
    const connection=direct?.slice(1)??(hinglish?['connect',hinglish[1],hinglish[2]]:null);
    if(connection){
      const [operation,from,to]=connection;
      const ids=terminalIds(mode),a=spokenTerminal(from,ids),b=spokenTerminal(to,ids);
      if(!a||!b){notify('I could not match both terminals. Say their labels, for example “connect P to L one A”.');return;}
      if(state.power){notify('Isolate the supply before editing wires.');return;}
      if(a===b){notify('Choose two different terminals.');return;}
      if(operation==='remove'||operation==='disconnect'){
        const wire=wires.find(w=>w.from===a&&w.to===b||w.from===b&&w.to===a);
        if(wire){selectWire(wire.id);setRemovePlanned(true);notify(`Remove the wire between ${a} and ${b}? Say confirm.`);}
        else notify('There is no wire between those terminals.');
      }else{
        setWireFrom(a);setWireTo(b);
        notify(`Connect ${a} to ${b}? Say confirm.`);
      }
      return;
    }
    const probes=command.match(/^measure continuity(?: from)? (.+?) to (.+)$/);
    if(probes){
      const ids=terminalIds(mode);
      const from=spokenTerminal(probes[1],ids),to=spokenTerminal(probes[2],ids);
      if(!from||!to||from===to){notify('Choose two different labelled terminals.');return;}
      setProbeFrom(from);setProbeTo(to);
    }
    const floats=mode==='tank'?normaliseSpoken(text).match(/^(low|high) float(?: (request|full|clear|on|off))?$/):null;
    if(floats){
      const low=floats[1]==='low', current=low?state.switchA:state.switchB;
      const desired=floats[2]?/request|full|on/.test(floats[2]):!current;
      if(desired===current){notify('The float is already in that position.');return;}
      const message=`Set the ${floats[1]} float to ${desired?(low?'request':'full'):'clear'}? Say confirm.`;
      setPreview({action:low?'switch-a':'switch-b',message});notify(message);return;
    }
    const parsed=(command==='measure continuity'||probes)
      ? {action:'measure' as const,meter:'continuity' as const,message:'Check conductor continuity between the selected probes? Isolate the supply first.'}
      : resolveVoice(text,state);
    setPreview(parsed);notify(parsed.action?parsed.message+' Say confirm to continue.':parsed.message);
  }
  function confirm(){if(preview?.action==='measure'){const selected=preview.meter??meter;setTool('meter');setMeter(selected);measure(selected);}else if(preview?.action){if(preview.desiredPower!==undefined&&preview.desiredPower===state.power){notify('The supply already has the requested state.');}else if(preview.desiredStart!==undefined&&preview.desiredStart===state.start){notify('Start already has the requested state.');}else act(preview.action);}setPreview(null);}
  function terminal(id:string){
    if(state.power){notify('Isolate the supply before editing wires.');return;}
    if(!terminalIds(mode).includes(id))return;
    setSelectedWire(null);setWireMove(null);setRemovePlanned(false);setPreview(null);
    if(!wireFrom){setWireFrom(id);setWireTo(null);notify(`Selected ${id}. Choose the other terminal.`);return;}
    if(wireFrom===id){setWireFrom(null);setWireTo(null);notify('Terminal selection cleared.');return;}
    if(wires.some(wire=>(wire.from===wireFrom&&wire.to===id)||(wire.from===id&&wire.to===wireFrom))){
      setWireTo(null);notify(`${wireFrom} and ${id} are already connected. Choose another terminal.`);return;
    }
    setWireTo(id);notify(`Confirm ${wireFrom} to ${id} to add the wire.`);
  }
  function editWires(next:Wire[],description:string){
    if(state.power){notify('Isolate the supply before editing wires.');return;}
    setUndo(u=>[...u,{state,wires}].slice(-30));setWires(next);setState(s=>({...s,holding:false,start:false,elapsed:0}));clearEdit();setReading('—');notify(description);record(description);
    try{localStorage.setItem('prayog-wiring-'+lesson.id,JSON.stringify(next));}catch{/* Editing remains usable without storage. */}
  }
  function applyWire(){
    if(!wireFrom||!wireTo)return;
    if(wires.some(w=>w.from===wireFrom&&w.to===wireTo||w.from===wireTo&&w.to===wireFrom)){notify('Those terminals are already connected.');setWireFrom(null);setWireTo(null);return;}
    const id=Math.max(0,...wires.map(wire=>wire.id))+1;
    editWires([...wires,{id,from:wireFrom,to:wireTo}],`Connected ${wireFrom} to ${wireTo}.`);
  }
  function selectWire(id:number){
    if(state.power){notify('Isolate the supply before editing wires.');return;}
    clearEdit();setSelectedWire(id);notify('Drag a pink endpoint, or use the wire inspector.');
  }
  function proposeMove(id:number,endpoint:'from'|'to',terminalId:string){
    if(state.power){notify('Isolate the supply before editing wires.');return;}
    const original=wires.find(w=>w.id===id);
    if(!original||!terminalIds(mode).includes(terminalId))return;
    const draft=wireMove?.id===id?wireMove:original;
    const moved={...draft,[endpoint]:terminalId};
    if(moved.from===moved.to){notify('Choose two different terminals.');return;}
    if(wires.some(w=>w.id!==id&&((w.from===moved.from&&w.to===moved.to)||(w.from===moved.to&&w.to===moved.from)))){
      notify('Those terminals are already connected.');return;
    }
    if(original.from===moved.from&&original.to===moved.to){setWireMove(null);return;}
    clearEdit();setSelectedWire(id);setWireMove(moved);
    notify(`Move wire to ${moved.from} → ${moved.to}?`);
  }
  function applyMove(){
    if(!wireMove)return;
    editWires(wires.map(w=>w.id===wireMove.id?wireMove:w),`Wire moved to ${wireMove.from} → ${wireMove.to}.`);
  }
  function deleteWire(){
    if(!selectedCable)return;
    editWires(wires.filter(w=>w.id!==selectedCable.id),`Removed ${selectedCable.from} → ${selectedCable.to}.`);
  }
  const ready=learning.understood&&content.practical.every((_,i)=>(learning.evidence[i]||'').trim().length>=5);
  const canSubmit=answer!==null&&ready;
  function submitAnswer(){
    if(!canSubmit)return 'Review the concepts, record each observation, and choose an answer first.';
    setSubmitted(true);
    if(answer!==lesson.answer)return 'Revisit the evidence and try again.';
    setLearning(r=>({...r,quizPassed:true}));onComplete();
    return `Lesson complete. ${lesson.explanation}`;
  }
  function undoAction(){
    const prior=undo.at(-1);
    if(!prior)return 'There is no action to undo.';
    setState(prior.state);setWires(prior.wires);clearEdit();
    setUndo(u=>u.slice(0,-1));setReading('—');record('Undid previous action.');
    return 'Undid the previous action.';
  }
  function beginMystery(){
    if(state.power)return 'Isolate the supply first.';
    const fault:SimState['fault']=(mode==='jog'||Math.random()<.5)?'wire':isMotor?'holding':'lamp';
    setUndo([]);setWires(defaultWires(mode));setState({...initialState(mode),fault});
    setMystery(fault);setRevealed(false);setDiagnosis('');setDiagnosisFeedback('');
    clearEdit();setTool('faults');
    notify('A hidden fault has been introduced. Energise and investigate using observations.');
    record('Started a hidden-fault investigation.');
    return lastNotice.current;
  }
  function checkDiagnosis(choice=diagnosis){
    if(!mystery||!choice)return 'Start an investigation and select a diagnosis first.';
    const correct=choice===mystery;
    const message=correct?'Correct. Record the observation that supports your diagnosis.':'That diagnosis does not match. Compare the evidence and try again.';
    setDiagnosisFeedback(message);if(correct)setRevealed(true);
    return message;
  }
  function revealDiagnosis(){
    if(!mystery)return 'There is no hidden fault to reveal.';
    const name=mystery==='holding'?'failed holding contact':mystery==='wire'?'open supply conductor':'open lamp filament';
    const message=`The introduced fault was an ${name}.`.replace('an failed','a failed');
    setRevealed(true);setDiagnosisFeedback(message);
    return message;
  }
  useEffect(()=>{
    function voice(event:Event){
      const {detail}=event as CustomEvent<VoiceCommand>;
      if(detail.handled)return;
      const text=normaliseSpoken(detail.text);
      function reply(message?:string){detail.handled=true;detail.reply=message;}
      if(/^(learn|show lesson|theory|padhai|पढ़ाई)$/.test(text)){setPhase('learn');reply('Learn stage. Say “read lesson” to hear the explanation.');return;}
      if(/^(practice|practise|start practical|practical|abhyas|अभ्यास)$/.test(text)){setPhase('practice');reply('Practical stage. Say “read step” to hear your task.');return;}
      if(/^(review|quiz|show quiz|assessment)$/.test(text)){setPhase('review');reply('Review stage. Say “read question” to hear the question and options.');return;}
      if(/^(read lesson|explain lesson|lesson padho)$/.test(text)){reply(content.overview+' '+content.concepts.map(c=>c.body).join(' '));return;}
      if(/^(stop reading|stop speaking|mute)$/.test(text)){window.speechSynthesis?.cancel();reply();return;}
      if(/^(i understand|mark understood|understood|samajh gaya)$/.test(text)){setLearning(r=>({...r,understood:true}));reply('Concept review recorded.');return;}
      if(text==='lesson progress'){reply(`This lesson is ${percent} percent complete.`);return;}
      if(/^(show schematic|schematic|diagram|show 3d|3d view|three d view)$/.test(text)){
        if(!circuit){reply('This guided lesson uses a job brief.');return;}
        const schematic=/schematic|diagram/.test(text);setPhase('practice');setView(schematic?'schematic':'3d');reply(schematic?'Schematic view.':'3D workbench.');return;
      }
      if(/^(hint|give me a hint|help me)$/.test(text)){setHint(h=>Math.min(h+1,lesson.steps.length));reply(lesson.steps[Math.min(hint,lesson.steps.length-1)]);return;}
      if(/^(read question|read quiz)$/.test(text)){
        setPhase('review');reply(lesson.question+' '+lesson.options.map((o,i)=>String.fromCharCode(65+i)+'. '+o).join(' '));return;
      }
      const option=text.match(/^(?:answer|choose|option|select answer) ([abc123])$/);
      if(option){
        setAnswer('abc'.includes(option[1])?'abc'.indexOf(option[1]):Number(option[1])-1);
        setSubmitted(false);setPhase('review');reply('Answer selected. Say “submit answer” to check it.');return;
      }
      if(/^(submit answer|check answer|check reasoning)$/.test(text)){setPhase('review');reply(submitAnswer());return;}
      if(/^(ask|question|tutor|sawal|सवाल|record observation)\b/i.test(text))return;
      if(!circuit)return;
      if(/^(rotate left|rotate right|zoom in|zoom out|reset view)$/.test(text)){
        if(phase!=='practice'||view!=='3d'){reply('Say “show 3D” before moving the camera.');return;}
        window.dispatchEvent(new CustomEvent('prayog-camera',{detail:text}));
        reply('3D view adjusted.');return;
      }
      if(/^(read circuit|circuit status|motor status)$/.test(text)){reply(circuitStatus);return;}
      if(/^(read connections|list wires|list terminals)$/.test(text)){
        if(text==='list terminals')reply(`Available terminals. ${terminalIds(mode).join(', ')}.`);
        else reply(wires.length?wires.map(w=>`${w.from} to ${w.to}`).join('. ')+'.':'There are no wires connected.');
        return;
      }
      if(/^(start mystery fault|start investigation)$/.test(text)){setPhase('practice');reply(beginMystery());return;}
      if(text==='reveal solution'){reply(revealDiagnosis());return;}
      if(text==='check diagnosis'){reply(checkDiagnosis());return;}
      const fault=text.match(/^diagnose (open wire|open lamp|holding contact)$/);
      if(fault){
        const choice=fault[1]==='open wire'?'wire':fault[1]==='open lamp'?'lamp':'holding';
        setDiagnosis(choice);reply(checkDiagnosis(choice));return;
      }
      const predicted=detail.text.trim().match(/^(?:record prediction|predict)[: ,]+(.+)/i);
      if(predicted){setPrediction(predicted[1]);setPredictionSaved(true);record(`Prediction: ${predicted[1]}`);reply('Prediction recorded.');return;}
      if(/^(confirm|confirm action|yes confirm|confirm connection)$/.test(text)){
        if(!wireTo&&!wireMove&&!removePlanned&&!preview?.action){reply('There is no action to confirm.');return;}
        lastNotice.current='';
        if(wireMove)applyMove();
        else if(wireTo)applyWire();
        else if(removePlanned&&selectedCable)deleteWire();
        else confirm();
        reply(lastNotice.current||'Action confirmed.');return;
      }
      if(/^(cancel|cancel action)$/.test(text)){clearEdit();reply('Action cancelled.');return;}
      if(text==='undo'){reply(undoAction());return;}
      if(/^(clear wiring|restore reference)$/.test(text)){
        setPhase('practice');clearEdit();
        if(state.power){reply('Isolate the supply before editing wires.');return;}
        setWiringPlan(text==='clear wiring'?'clear':'restore');
        reply(`${text==='clear wiring'?'Clear all wires':'Restore reference wiring'}? Say “confirm wiring” or cancel.`);return;
      }
      if(text==='confirm wiring'){
        if(!wiringPlan){reply('There is no wiring change to confirm.');return;}
        editWires(wiringPlan==='clear'?[]:defaultWires(mode),wiringPlan==='clear'?'Cleared wiring.':'Restored reference wiring.');
        setWiringPlan(null);reply(lastNotice.current);return;
      }
      const parameter=text.match(/^(?:set )?(voltage|lamp resistance) (?:to )?(\d+)(?: volts?| ohms?| v)?$/);
      if(parameter&&!isMotor){
        const voltage=parameter[1]==='voltage',value=Number(parameter[2]);
        const choices=voltage?[6,9,12,24,48]:[15,30,60,120,240];
        if(state.power){reply('Isolate the supply before changing circuit settings.');return;}
        if(!choices.includes(value)){reply(`Available values are ${choices.join(', ')}.`);return;}
        setPhase('practice');setUndo(u=>[...u,{state,wires}].slice(-30));
        setState(s=>({...s,[voltage?'voltage':'resistance']:value}));setReading('—');
        const message=`Set ${parameter[1]} to ${value} ${voltage?'volts':'ohms'}.`;
        record(message);reply(message);return;
      }
      if(parseCommand(text).action||/^(?:connect|remove|disconnect|join|wire|jodo|measure|read meter|switch|power|supply|(?:low|high) float)|जोड़|जोड़/i.test(text)){
        setPhase('practice');
        review(text==='read meter'?'measure':detail.text.trim());reply(lastNotice.current);return;
      }
    }
    window.addEventListener('prayog-command',voice);
    return ()=>window.removeEventListener('prayog-command',voice);
  });
  useEffect(()=>{
    function keyboard(event:KeyboardEvent){
      const target=event.target as HTMLElement|null;
      if(phase!=='practice'||target?.closest('input,textarea,select,[contenteditable]')||document.querySelector('[aria-modal="true"]'))return;
      if(event.key==='Delete'&&!state.power&&selectedCable){event.preventDefault();deleteWire();}
      if(event.key==='Escape'&&(wireFrom||selectedCable||preview||wiringPlan)){clearEdit();notify('Selection cleared.');}
    }
    window.addEventListener('keydown',keyboard);
    return ()=>window.removeEventListener('keydown',keyboard);
  });


  const terminalChoices=terminalIds(mode);
  const evidenceComplete=content.practical.every((_,i)=>(learning.evidence[i]||'').trim().length>=5);
  function setParameter(name:'voltage'|'resistance',value:number){
    if(state.power)return;
    setUndo(previous=>[...previous,{state,wires}].slice(-30));
    setState(previous=>({...previous,[name]:value}));setReading('—');
    record(`Set ${name} to ${value}.`);
  }

  return <div className="workshop">
    <header className="ws-heading">
      <div><h1>{lesson.title}</h1><p>{lesson.description}</p></div>
      <span className="ws-duration">{lesson.duration} min</span>
      <button className="jump-tutor" onClick={()=>tutorPanel.current?.scrollIntoView({block:'start'})}><MessageCircle size={16}/> Tutor</button>
    </header>
    <div className="lesson-path">
      <div className="lesson-phase-tabs" aria-label="Lesson stage">
        {(['learn','practice','review'] as LessonPhase[]).map((stage,i)=><button aria-pressed={phase===stage} className={phase===stage?'active':''} onClick={()=>setPhase(stage)} key={stage}>
          {['Learn','Practise','Review'][i]}
          {((stage==='learn'&&learning.understood)||(stage==='practice'&&evidenceComplete)||(stage==='review'&&completed))&&<Check size={15}/>}
        </button>)}
      </div>
      <div className="lesson-progress"><progress aria-label="Lesson progress" max="100" value={percent}/><span>{percent}%</span></div>
    </div>
    <div className="ws-layout">
      <div className="ws-main" key={phase}>
        {phase==='learn'&&<LessonReading lessonId={lesson.id} content={content} understood={learning.understood} onUnderstand={()=>setLearning(r=>({...r,understood:true}))} onPractice={()=>{setLearning(r=>({...r,understood:true,phase:'practice'}));}}/>}
        {phase==='practice'&&<>
          {circuit&&<section className="ws-board" aria-label="Circuit workbench">
            <div className="ws-board-top">
              <div className="view-switch" aria-label="Diagram view"><button aria-pressed={view==='3d'} className={view==='3d'?'selected':''} onClick={()=>setView('3d')}>3D</button><button aria-pressed={view==='schematic'} className={view==='schematic'?'selected':''} onClick={()=>setView('schematic')}>Schematic</button></div>
              {view==='schematic'&&<button className="ws-icon schematic-zoom" aria-pressed={diagramZoom} aria-label={diagramZoom?'Fit schematic':'Enlarge schematic'} onClick={()=>setDiagramZoom(z=>!z)}>{diagramZoom?<ZoomOut size={17}/>:<ZoomIn size={17}/>}</button>}
              <button className={state.power?'supply-control live':'supply-control'} onClick={()=>act('power')}><Power size={16}/>{state.power?'Isolate':'Energise'}</button>
              <button className="ws-icon" title="Undo last action" aria-label="Undo last action" disabled={!undo.length} onClick={()=>notify(undoAction())}><Undo2 size={17}/></button>
            </div>
            <div className="board-hint">
              <p>{state.power?'Isolate to edit wiring.':selectedCable?'Drag a highlighted endpoint to move this wire.':'Select two terminals to add a wire.'}</p>
              <details><summary>How to wire</summary><ol><li>Isolate the supply.</li><li>Select two labelled terminals, then choose Connect.</li><li>Select an existing wire to drag an endpoint, choose a new endpoint in the inspector, or delete it.</li><li>Re-energise to test. Use Undo to reverse your last change.</li></ol></details>
            </div>
            <div className="connection-dock" aria-label="Wire actions">
              <div className="connection-dock-copy">
                {wireFrom?<span className="connection-pair"><b>{wireFrom}</b><ArrowRight size={14}/><b>{wireTo||'Choose terminal'}</b></span>:<span>{selectedCable?`Wire ${selectedCable.from} → ${selectedCable.to}`:'Connections'}</span>}
                {(wireFrom||wireMove||removePlanned||preview?.action||wiringPlan)&&<small role="status">{wireMove?`Move to ${wireMove.from} → ${wireMove.to}?`:removePlanned?'Delete the selected wire?':wiringPlan?(wiringPlan==='clear'?'Clear all wiring?':'Restore reference wiring?'):preview?.message||notice}</small>}
              </div>
              {(wireMove||wireTo||removePlanned||preview?.action||wiringPlan)?<button className="ws-primary" onClick={
                wireMove?applyMove:wireTo?applyWire:removePlanned?deleteWire:wiringPlan?()=>editWires(wiringPlan==='clear'?[]:defaultWires(mode),wiringPlan==='clear'?'Wiring cleared.':'Reference restored.'):confirm}>
                {wireMove?'Apply move':wireTo?'Confirm connection':'Confirm'}
              </button>:!wireFrom&&<button className="connection-button" aria-expanded={tool==='wires'} onClick={()=>setTool(tool==='wires'?null:'wires')}><Waypoints size={15}/> Wire list</button>}
              {(wireFrom||selectedCable||preview?.action||wiringPlan)&&<button className="ws-icon" aria-label="Cancel pending action" onClick={clearEdit}><X size={17}/></button>}
            </div>
            {tool==='wires'&&<div className="wire-options">
              <label>Find an existing wire<select aria-label="Inspect a wire" disabled={state.power} value={selectedWire??''} onChange={e=>e.target.value===''?clearEdit():selectWire(Number(e.target.value))}><option value="">Choose a wire</option>{wires.map(w=><option key={w.id} value={w.id}>{w.from} → {w.to}</option>)}</select></label>
              <div className="terminal-buttons">{terminalChoices.map(id=><button disabled={state.power} key={id} className={id===wireFrom?'selected':''} onClick={()=>terminal(id)} aria-label={`Select terminal ${id}`}>{id}</button>)}</div>
              {!isMotor&&<div className="circuit-parameters">
                <label>Supply voltage<select aria-label="Source voltage" disabled={state.power} value={state.voltage} onChange={e=>setParameter('voltage',Number(e.target.value))}>{[6,9,12,24,48].map(value=><option key={value} value={value}>{value} V</option>)}</select></label>
                <label>Lamp resistance<select aria-label="Lamp resistance" disabled={state.power} value={state.resistance} onChange={e=>setParameter('resistance',Number(e.target.value))}>{[15,30,60,120,240].map(value=><option key={value} value={value}>{value} Ω</option>)}</select></label>
              </div>}
              <div className="wire-tools"><button disabled={state.power} onClick={()=>editWires(defaultWires(mode),'Reference wiring restored.')}>Restore reference</button><button disabled={state.power||!wires.length} onClick={()=>{clearEdit();setWiringPlan('clear');}}>Clear wiring</button></div>
            </div>}
            {view==='3d'?<CircuitScene mode={mode} power={state.power} running={result.running} secondaryRunning={result.secondaryRunning} secondaryIndicator={result.secondaryIndicator} lowLevelRequest={state.switchA} highLevelReached={state.switchB} direction={state.direction} wires={wires} sourceVoltage={state.voltage} lampResistance={state.resistance} editable selectedTerminal={wireFrom} selectedTarget={wireTo} selectedWire={selectedWire} onTerminal={terminal} onWire={selectWire} onMoveWire={proposeMove} lampStates={isMotor?undefined:result.lampStates} stage={mode==='star-delta'?result.stage:undefined} onAction={act}/>:<div className={diagramZoom?'schematic-viewport enlarged':'schematic-viewport'}><WiringSchematic state={state} wires={wires} selectedTerminal={wireFrom} selectedTarget={wireTo} selectedWire={selectedWire} onTerminal={terminal} onWire={selectWire} onMoveWire={proposeMove} onAction={act}/></div>}
            {selectedCable&&<div className="wire-inspector" aria-label="Selected wire">
              <div><strong>{selectedCable.from} → {selectedCable.to}</strong><span>Selected wire</span></div>
              <label>From<select aria-label="Move wire from" value={wireMove?.from??selectedCable.from} onChange={e=>proposeMove(selectedCable.id,'from',e.target.value)}>{terminalChoices.map(id=><option key={id} disabled={id===selectedCable.to}>{id}</option>)}</select></label>
              <label>To<select aria-label="Move wire to" value={wireMove?.to??selectedCable.to} onChange={e=>proposeMove(selectedCable.id,'to',e.target.value)}>{terminalChoices.map(id=><option key={id} disabled={id===selectedCable.from}>{id}</option>)}</select></label>
              <button className="wire-delete" onClick={deleteWire}><Trash2 size={16}/> Delete wire</button>
              <button className="ws-icon" aria-label="Clear selection" onClick={clearEdit}><X size={17}/></button>
            </div>}
            <div className="ws-controls">
              {isMotor&&<>{mode!=='tank'&&<button onClick={()=>act('start')}><Play size={15}/>{state.start?'Release Start':mode==='jog'?'Hold Jog':'Press Start'}</button>}<button onClick={()=>act('stop')}><Square size={14}/> Stop</button><button onClick={()=>act('overload')}>{state.overload?'Reset overload':'Trip overload'}</button></>}
              {mode==='tank'&&<><button onClick={()=>act('switch-a')}>Low float: {state.switchA?'request':'clear'}</button><button onClick={()=>act('switch-b')}>High float: {state.switchB?'full':'clear'}</button></>}
              {mode==='reverse'&&<button onClick={()=>act('reverse')}>Reverse direction</button>}
              {mode==='two-way'&&<><button onClick={()=>act('switch-a')}>Switch S1</button><button onClick={()=>act('switch-b')}>Switch S2</button></>}
              <button aria-label="Reset circuit" onClick={()=>act('reset')}><RotateCcw size={15}/> Reset</button>
            </div>
            <div className="circuit-status"><strong>{mystery&&!revealed?'Observed circuit':result.stage}</strong><span role="status">{notice}</span></div>
            <div className="workbench-tools">
              {([{id:'meter',label:'Meter',Icon:Gauge},{id:'faults',label:'Faults',Icon:ChevronsUpDown}] as const).map(({id,label,Icon})=><button key={id} aria-expanded={tool===id} onClick={()=>setTool(tool===id?null:id)}><Icon size={16}/>{label}</button>)}
            </div>
            {tool==='meter'&&<div className="bench-meter">
              <output className="meter-display" aria-live="polite">{reading}</output>
              <div className="meter-modes">{(['voltage','current','continuity'] as const).map(m=><button key={m} disabled={isMotor&&m!=='continuity'} aria-pressed={meter===m} className={meter===m?'selected':''} onClick={()=>{setMeter(m);setReading('—');}}>{m==='voltage'?'Voltage':m==='current'?'Current':'Continuity'}</button>)}</div>
              {meter==='continuity'&&<div className="probe-selectors"><label>From<select aria-label="Continuity probe from" value={probeFrom} onChange={e=>{setProbeFrom(e.target.value);setReading('—')}}>{terminalChoices.map(id=><option key={id}>{id}</option>)}</select></label><label>To<select aria-label="Continuity probe to" value={probeTo} onChange={e=>{setProbeTo(e.target.value);setReading('—')}}>{terminalChoices.map(id=><option key={id}>{id}</option>)}</select></label></div>}
              <button className="ws-primary" onClick={()=>measure()}>Take reading</button><p>{meter==='voltage'?'Across lamp L1':meter==='current'?'Total supply current':'Isolate before checking continuity.'}</p>
            </div>}
            {tool==='faults'&&<div className="bench-faults">
              <div className="wire-tools"><button disabled={state.power} onClick={()=>notify(beginMystery())}>Start mystery fault</button><button disabled={!!mystery&&!revealed} onClick={()=>act('fault')}>Change fault</button></div>
              {mystery&&<div className="diagnosis-controls"><label>Diagnosis<select aria-label="Fault diagnosis" value={diagnosis} onChange={e=>setDiagnosis(e.target.value)}><option value="">Choose a fault</option><option value="wire">Open supply conductor</option>{mode!=='jog'&&<option value={isMotor?'holding':'lamp'}>{isMotor?'Failed holding contact':'Open lamp filament'}</option>}</select></label><button className="ws-primary" disabled={!diagnosis} onClick={()=>checkDiagnosis()}>Check</button><button className="text-button" onClick={revealDiagnosis}>Reveal</button>{diagnosisFeedback&&<p role="status">{diagnosisFeedback}</p>}</div>}
            </div>}
          </section>}
          <PracticalGuide content={content} record={learning} onEvidence={(i,note)=>{setLearning(r=>({...r,evidence:{...r.evidence,[i]:note}}));record(`Observation ${i+1}: ${note}`);}}/>
          <details className="lesson-more"><summary>Lab notes</summary>
            <p>{lesson.limitation}</p>
            {circuit&&<><label className="prediction-entry">Prediction<textarea value={prediction} onChange={e=>{setPrediction(e.target.value);setPredictionSaved(false);}} placeholder="What do you expect to happen?"/></label><button className="text-button" disabled={!prediction.trim()||predictionSaved} onClick={()=>{record(`Prediction: ${prediction}`);setPredictionSaved(true);}}>{predictionSaved?'Prediction recorded':'Save prediction'}</button></>}
            {log.length>0&&<ul className="lab-log">{log.map((entry,i)=><li key={i}><time>{entry.at}</time> {entry.text}</li>)}</ul>}
          </details>
          <div className="practice-next"><button className="ws-primary" onClick={()=>setPhase('review')}>Review <ArrowRight size={16}/></button></div>
        </>}
        {phase==='review'&&<>
          <section className="ws-question"><h2>{lesson.question}</h2>
            <div className="answer-options">{lesson.options.map((option,i)=><button key={option} aria-pressed={answer===i} className={answer===i?'selected':''} onClick={()=>{setAnswer(i);setSubmitted(false);}}><span>{String.fromCharCode(65+i)}</span>{option}</button>)}</div>
            <button className="ws-primary" disabled={!canSubmit} onClick={submitAnswer}>Check answer <ArrowRight size={16}/></button>
            {!ready&&<p className="ws-help">Finish Learn and record each practical observation before submitting.</p>}
            {submitted&&<div className={`assessment ${answer===lesson.answer?'correct':''}`} role="status"><strong>{answer===lesson.answer?'Lesson complete':'Try again'}</strong><p>{answer===lesson.answer?lesson.explanation:'Review your practical observations or ask the tutor for a hint.'}</p></div>}
          </section>
          <details className="lesson-more"><summary>Your observations</summary>{content.practical.map((step,i)=><div key={step.title}><strong>{step.title}</strong><p>{learning.evidence[i]||'No observation recorded.'}</p></div>)}</details>
        </>}
      </div>
      <aside className="ws-sidebar" ref={tutorPanel}>
        <ClassroomTutor lesson={lesson} content={content} observation={circuit?circuitStatus:content.jobScenario} onSetup={onSetup}/>
        {hint>0&&<div className="lesson-hint"><strong>Hint</strong><p>{lesson.steps[hint-1]}</p></div>}
      </aside>
    </div>
  </div>;
}
