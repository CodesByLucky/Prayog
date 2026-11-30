import type {CircuitMode,SimState,SimResult} from './types';
import type {Wire} from './network';
import {solveNetwork} from './network';
import {simulate} from './engine';
export const supportedModes:CircuitMode[]=['series','parallel','two-way','dol','reverse','star-delta','jog','sequence','tank'];
export const isControlMode=(mode:CircuitMode)=>!['series','parallel','two-way'].includes(mode);
export function terminalIds(mode:CircuitMode):string[]{
 if(mode==='series'||mode==='parallel')return ['P','N','L1a','L1b','L2a','L2b'];
 if(mode==='two-way')return ['P','N','L1a','L1b','S1C','S1A','S1B','S2C','S2A','S2B'];
 if(mode==='tank')return ['P','N','STOP1','STOP2','DR1','DR2','LOW1','LOW2','HIGH1','HIGH2','AUX1','AUX2','A1','A2'];
 return ['P','N','STOP1','STOP2','OL1','OL2','START1','START2',...(mode==='jog'?[]:['AUX1','AUX2']),'A1','A2',...(mode==='reverse'?['DIR1','DIR2']:mode==='star-delta'?['T1','T2']:mode==='sequence'?['T1','T2','SEQ1','SEQ2','K1RUN1','K1RUN2','K2A1','K2A2','K2X1','K2X2','IND1','IND2']:[])];
}
export function defaultWires(mode:CircuitMode):Wire[]{
 let pairs:string[][];
 if(mode==='series')pairs=[['P','L1a'],['L1b','L2a'],['L2b','N']];
 else if(mode==='parallel')pairs=[['P','L1a'],['P','L2a'],['L1b','N'],['L2b','N']];
 else if(mode==='two-way')pairs=[['P','S1C'],['S1A','S2A'],['S1B','S2B'],['S2C','L1a'],['L1b','N']];
 else if(mode==='tank')pairs=[['P','STOP1'],['STOP2','DR1'],['DR2','HIGH1'],['HIGH2','LOW1'],['LOW1','AUX1'],['LOW2','AUX2'],['LOW2','A1'],['A2','N']];
 else {pairs=[['P','STOP1'],['STOP2','OL1'],['OL2','START1'],...(mode==='jog'?[]:[['START1','AUX1'],['START2','AUX2']]),['START2','A1'],['A2','N']];if(mode==='reverse')pairs=[...pairs.filter(p=>p[1]!=='A1'),['START2','DIR1'],['DIR2','A1']];if(mode==='star-delta')pairs.push(['P','T1'],['T2','N']);if(mode==='sequence')pairs.push(['START2','T1'],['T2','N'],['OL2','K1RUN1'],['K1RUN2','SEQ1'],['SEQ2','K2A1'],['K2A2','N'],['OL2','K2X1'],['K2X2','IND1'],['IND2','N']);}
 return pairs.map(([from,to],id)=>({id,from,to}));
}
function graph(wires:Wire[],contacts:string[][]){const edges=new Map<string,Set<string>>();for(const [a,b]of [...wires.map(w=>[w.from,w.to]),...contacts]){if(!edges.has(a))edges.set(a,new Set());if(!edges.has(b))edges.set(b,new Set());edges.get(a)!.add(b);edges.get(b)!.add(a);}return (a:string,b:string)=>{const visited=new Set([a]),q=[a];while(q.length){const n=q.pop()!;if(n===b)return true;for(const x of edges.get(n)??[])if(!visited.has(x)){visited.add(x);q.push(x)}}return false;};}
export interface WiredResult extends SimResult { wiringError?:string; lampStates:[boolean,boolean]; secondaryRunning?:boolean; secondaryIndicator?:boolean; timerPowered?:boolean; }
export function simulateWired(state:SimState,original:Wire[]):WiredResult{
 const base:SimResult=['jog','sequence','tank'].includes(state.mode)?{running:false,contactor:false,current:0,lampVoltage:0,stage:'Isolated',message:'Discrete control model; AC motor readings are not modelled.'}:simulate(state);const empty:WiredResult={...base,running:false,contactor:false,current:0,lampVoltage:0,lampStates:[false,false],secondaryRunning:false};
 const ids=terminalIds(state.mode);if(original.some(w=>!ids.includes(w.from)||!ids.includes(w.to)))return {...empty,stage:'Invalid wiring',wiringError:'Unknown terminal in this workbench.',message:'Unknown terminal in this workbench.'};
 let wires=state.fault==='wire'?original.filter((_,i)=>i!==0):original;
 const short=(message:string):WiredResult=>({...empty,stage:'Wiring fault',message,wiringError:message});
 if(state.mode==='series'||state.mode==='parallel'){
  if(state.fault==='lamp')wires=wires.filter(w=>w.from!=='L2a'&&w.to!=='L2a');
  const r=solveNetwork(wires,state.voltage,state.resistance);if(r.error)return short(r.error);
  if(!state.power)return {...empty,stage:'Isolated',message:'Supply isolated. Select terminals or wires to edit the network.'};
  const lamps=r.currents.map(i=>Math.abs(i)>1e-8) as [boolean,boolean];return {...base,running:lamps.some(Boolean),contactor:false,current:r.current,lampVoltage:Math.abs(r.voltages[0]),lampStates:lamps,stage:lamps.some(Boolean)?'Conducting':'Open path',message:lamps.some(Boolean)?'Calculated from your wire connections.':'No complete lamp path. Inspect your connections.'};
 }
 if(state.mode==='two-way'){
  const contacts=[['S1C',state.switchA?'S1A':'S1B'],['S2C',state.switchB?'S2A':'S2B']];const connected=graph(wires,contacts);
  if(connected('P','N'))return short('Source short through the selected switch paths. Isolate and correct the wiring.');
  const on=state.power&&state.fault!=='lamp'&&((connected('P','L1a')&&connected('N','L1b'))||(connected('P','L1b')&&connected('N','L1a')));
  return {...empty,running:on,current:on?state.voltage/state.resistance:0,lampVoltage:on?state.voltage:0,lampStates:[on,false],stage:on?'Conducting':state.power?'Open path':'Isolated',message:on?'The selected traveller paths complete your lamp circuit.':'The lamp path is open. Inspect the wiring and both switch positions.'};
 }
 const contacts:string[][]=[];if(!state.stop)contacts.push(['STOP1','STOP2']);if(!state.overload)contacts.push(state.mode==='tank'?['DR1','DR2']:['OL1','OL2']);if(state.mode==='tank'){if(state.switchA)contacts.push(['LOW1','LOW2']);if(!state.switchB)contacts.push(['HIGH1','HIGH2']);}else if(state.start)contacts.push(['START1','START2']);if(state.mode!=='jog'&&state.holding&&state.fault!=='holding')contacts.push(['AUX1','AUX2']);if(state.mode==='reverse')contacts.push(['DIR1','DIR2']);
 const connected=graph(wires,contacts);if(connected('P','N'))return short('Control supply short circuit. Isolate and remove the bypass connection.');
 const coilPath=(connected('P','A1')&&connected('N','A2'))||(connected('P','A2')&&connected('N','A1'));
 const coil=state.power&&coilPath;
 if(state.mode==='jog')return {...empty,contactor:coil,running:coil,stage:coil?'Jogging':state.power?'Released':'Isolated',message:coil?'Momentary jog path energises K1. Release Jog to stop. No auxiliary seal-in branch is installed.':'K1 is released. Hold Jog to run through the connected stop and overload contacts.'};
 if(state.mode==='tank'){
  const bypassed=coil&&(state.switchB||state.overload||state.stop);
  return {...empty,contactor:coil,running:coil,stage:coil?'Filling':!state.power?'Isolated':state.overload?'Dry-run trip':state.switchB?'Tank full':'Waiting for low level',message:bypassed?'Protection or high-level stop is bypassed by the actual wiring. Isolate and correct the circuit.':coil?'Pump contactor is energised. The holding branch keeps filling after the low-level request clears.':'Pump is stopped. High-level and dry-run contacts must permit a complete coil path. Motor current is not modelled.'};
 }
 if(state.mode==='sequence'){
  const hasSupply=(a:string,b:string,test=connected)=>(test('P',a)&&test('N',b))||(test('P',b)&&test('N',a));
  const timerPowered=state.power&&hasSupply('T1','T2');
  const timed=coil&&timerPowered&&state.elapsed>=3;
  const secondaryContacts=[...contacts,...(coil?[['K1RUN1','K1RUN2']]:[]),...(timed?[['SEQ1','SEQ2']]:[])];
  let secondGraph=graph(wires,secondaryContacts);
  if(secondGraph('P','N'))return short('Sequence contacts create a control-supply short. Isolate and correct the wiring.');
  let secondary=state.power&&hasSupply('K2A1','K2A2',secondGraph);
  // K2 auxiliary drives a separately wired status lamp, not a fictitious seal-in memory.
  if(secondary){secondGraph=graph(wires,[...secondaryContacts,['K2X1','K2X2']]);if(secondGraph('P','N'))return short('K2 auxiliary closure shorts the control supply. Correct the feedback branch.');secondary=state.power&&hasSupply('K2A1','K2A2',secondGraph);}
  const bypassed=(secondary&&!coil)||((coil||secondary)&&(state.stop||state.overload));
  return {...empty,contactor:coil,running:coil,secondaryRunning:secondary,secondaryIndicator:state.power&&hasSupply('IND1','IND2',secondGraph),timerPowered,stage:!state.power?'Isolated':secondary?'M1 + M2 running':coil?timerPowered?'M1 running · delay':'Timer disconnected':'Stopped',message:bypassed?'A stop, overload or K1 interlock is bypassed by your wiring. Isolate and correct the connections.':secondary?'K1 is energised; the 3-second timer and K1 interlock permit K2. K2 auxiliary drives the separately wired status lamp.':coil?'M1 is running. M2 requires its return, K1 interlock and the completed 3-second delay.':'Both contactors are released. Start M1 to begin the sequence. Motor electrical readings are not modelled.'};
 }
 const timer=state.mode!=='star-delta'||((connected('P','T1')&&connected('N','T2'))||(connected('N','T1')&&connected('P','T2')));
 const stage=coil?(state.mode==='star-delta'?(!timer?'Timer disconnected':state.elapsed<5?'Star':state.elapsed<5.5?'Transition':'Delta'):state.mode==='reverse'?(state.direction==='forward'?'Forward':'Reverse'):'Running'):state.power?'Coil de-energised':'Isolated';
 const protectionBypassed=(state.stop||state.overload)&&coil;
 return {...empty,contactor:coil,running:coil&&stage!=='Transition'&&stage!=='Timer disconnected',stage,message:protectionBypassed?'Protection is bypassed by your wiring: the coil remains energised. Isolate and correct the connections.':coil?'Coil energised through your connected control path. Motor electrical readings are not modelled.':'Coil is de-energised. Trace the supply, contacts and coil return path.',lampStates:[false,false]};
}
export function normaliseLatch(state:SimState,wires:Wire[]):SimState{if(!isControlMode(state.mode))return state;const r=simulateWired(state,wires);return {...state,holding:state.mode!=='jog'&&r.contactor&&state.fault!=='holding',elapsed:r.contactor?state.elapsed:0};}
export function conductorContinuity(state:SimState,wires:Wire[],from:string,to:string):boolean{return graph(state.fault==='wire'?wires.slice(1):wires,[])(from,to);}
export function readWires(mode:CircuitMode,lessonId:string):Wire[]{try{const saved=JSON.parse(localStorage.getItem('prayog-wiring-'+lessonId)??'null');const ids=terminalIds(mode);if(Array.isArray(saved)&&saved.every(w=>w&&Number.isFinite(w.id)&&ids.includes(w.from)&&ids.includes(w.to)&&w.from!==w.to)&&new Set(saved.map(w=>w.id)).size===saved.length)return saved;}catch{/* Use the validated reference layout. */}return defaultWires(mode);}
