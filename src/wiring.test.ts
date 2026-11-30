import {describe,it,expect} from 'vitest';
import {initialState,applyAction} from './engine';
import {defaultWires,terminalIds,simulateWired,normaliseLatch,supportedModes,isControlMode} from './wiring';
import {sceneTerminals} from './sceneLayout';
import type {CircuitMode,SimState,LabAction} from './types';
import type {Wire} from './network';
const modes:CircuitMode[]=supportedModes;
const action=(s:SimState,w:Wire[],a:LabAction)=>{let next=applyAction(s,a);if(a==='start')next={...next,holding:s.holding};return normaliseLatch(next,w)};
describe('editable workbench connectivity',()=>{
 it.each(modes)('%s reference uses only visible terminals',mode=>{const ids=terminalIds(mode);expect(defaultWires(mode).every(w=>ids.includes(w.from)&&ids.includes(w.to))).toBe(true);expect(new Set(ids).size).toBe(ids.length);});
 it.each(modes)('%s scene exposes every editable terminal',mode=>{expect(Object.keys(sceneTerminals(mode)).sort()).toEqual(terminalIds(mode).sort());});
 it.each(modes)('%s rejects source shorts',mode=>{const s={...initialState(mode),power:true};const r=simulateWired(s,[...defaultWires(mode),{id:99,from:'P',to:'N'}]);expect(r.wiringError).toBeTruthy();expect(r.running).toBe(false);});
 it('calculates changed lamp topology, rather than relying on lesson title',()=>{const s={...initialState('series'),power:true};expect(simulateWired(s,defaultWires('series')).current).toBeCloseTo(.1);expect(simulateWired(s,defaultWires('parallel')).current).toBeCloseTo(.4);});
 it('opens a parallel branch without extinguishing the other',()=>{const s={...initialState('parallel'),power:true};const w=defaultWires('parallel').filter(w=>w.to!=='L2a');expect(simulateWired(s,w).lampStates).toEqual([true,false]);});
 it('two-way travellers work and swapping travellers changes switch relationship',()=>{const s={...initialState('two-way'),power:true};const w=defaultWires('two-way');expect(simulateWired(s,w).running).toBe(true);expect(simulateWired({...s,switchA:false},w).running).toBe(false);const swapped=w.map(w=>({...w,to:w.to==='S2A'?'S2B':w.to==='S2B'?'S2A':w.to}));expect(simulateWired(s,swapped).running).toBe(false);expect(simulateWired({...s,switchA:false},swapped).running).toBe(true);});
 it.each(['dol','reverse','star-delta'] as CircuitMode[])('%s coil depends on the actual return conductor',mode=>{const wires=defaultWires(mode);let s=action(initialState(mode),wires,'power');s=action(s,wires,'start');expect(simulateWired(s,wires).contactor).toBe(true);s=action(s,wires,'start');expect(simulateWired(s,wires).contactor).toBe(true);expect(simulateWired(s,wires.filter(w=>w.from!=='A2')).contactor).toBe(false);});
 it('a missing holding branch runs only while Start is held',()=>{const w=defaultWires('dol').filter(w=>w.to!=='AUX1');let s=action(initialState('dol'),w,'power');s=action(s,w,'start');expect(simulateWired(s,w).running).toBe(true);s=action(s,w,'start');expect(simulateWired(s,w).running).toBe(false);});
 it('disconnected Start cannot self-latch through a healthy auxiliary branch',()=>{const w=defaultWires('dol').filter(w=>w.from!=='START2');let s=action(initialState('dol'),w,'power');s=action(s,w,'start');expect(simulateWired(s,w).contactor).toBe(false);});
 it('exposes protection bypass instead of pretending stop disconnects a direct coil feed',()=>{const w=[{id:1,from:'P',to:'A1'},{id:2,from:'A2',to:'N'}];const s={...initialState('dol'),power:true,stop:true};const r=simulateWired(s,w);expect(r.contactor).toBe(true);expect(r.message).toContain('bypassed');});
 it('requires a connected timer for star-delta sequencing',()=>{const w=defaultWires('star-delta').filter(w=>w.to!=='T1');let s=action(initialState('star-delta'),w,'power');s=action(s,w,'start');expect(simulateWired({...s,elapsed:8},w).stage).toBe('Timer disconnected');});
});

describe('advanced editable control exercises',()=>{
 it('recognises all new controls',()=>{for(const mode of ['jog','sequence','tank'] as CircuitMode[])expect(isControlMode(mode)).toBe(true);expect(isControlMode('series')).toBe(false);});
 it('jog is momentary even when stale holding state is true',()=>{
  const w=defaultWires('jog');const s={...initialState('jog'),power:true,start:true,holding:true};
  expect(simulateWired(s,w).running).toBe(true);expect(simulateWired({...s,start:false},w).running).toBe(false);
  expect(normaliseLatch(s,w).holding).toBe(false);
  expect(simulateWired(s,w.filter(x=>x.from!=='A2')).running).toBe(false);
  expect(simulateWired({...s,stop:true},w).running).toBe(false);
 });
 it('sequences separately wired K2 only after the delay and K1 permission',()=>{
  const w=defaultWires('sequence');const s={...initialState('sequence'),power:true,start:true};
  expect(simulateWired({...s,elapsed:2.99},w).secondaryRunning).toBe(false);
  const both=simulateWired({...s,elapsed:3},w);expect(both.running).toBe(true);expect(both.secondaryRunning).toBe(true);
  expect(simulateWired({...s,elapsed:4},w.filter(x=>x.from!=='K2A2')).secondaryRunning).toBe(false);
  expect(simulateWired({...s,elapsed:4},w.filter(x=>x.to!=='K1RUN1')).secondaryRunning).toBe(false);
  expect(simulateWired({...s,elapsed:4},w.filter(x=>x.to!=='T1')).secondaryRunning).toBe(false);
  expect(simulateWired({...s,elapsed:4,stop:true},w).secondaryRunning).toBe(false);
  expect(simulateWired({...s,elapsed:4,overload:true},w).secondaryRunning).toBe(false);
  expect(simulateWired({...s,elapsed:4},w).secondaryIndicator).toBe(true);
  const noIndicator=w.filter(x=>x.to!=='K2X1');const independentlyRunning=simulateWired({...s,elapsed:4},noIndicator);
  expect(independentlyRunning.secondaryRunning).toBe(true);expect(independentlyRunning.secondaryIndicator).toBe(false);
 });
 it('detects sequence bypass and shorts introduced by switched contacts',()=>{
  const s={...initialState('sequence'),power:true,elapsed:4};
  const bypass=[{id:1,from:'P',to:'K2A1'},{id:2,from:'K2A2',to:'N'}];
  expect(simulateWired(s,bypass).secondaryRunning).toBe(true);expect(simulateWired(s,bypass).message).toContain('bypassed');
  const short=[...defaultWires('sequence'),{id:100,from:'P',to:'SEQ1'},{id:101,from:'SEQ2',to:'N'}];
  expect(simulateWired({...s,start:true},short).wiringError).toBeTruthy();
 });
 it('tank latches from low level, continues mid-level, stops full and drops latch',()=>{
  const w=defaultWires('tank');let s:SimState={...initialState('tank'),power:true,switchA:true,switchB:false};
  s=normaliseLatch(s,w);expect(s.holding).toBe(true);expect(simulateWired(s,w).running).toBe(true);
  s=normaliseLatch({...s,switchA:false},w);expect(simulateWired(s,w).running).toBe(true);
  s=normaliseLatch({...s,switchB:true},w);expect(simulateWired(s,w).running).toBe(false);expect(s.holding).toBe(false);
  s=normaliseLatch({...s,switchB:false},w);expect(simulateWired(s,w).running).toBe(false);
 });
 it('tank respects dry run, high stop and actual auxiliary/coil connections',()=>{
  const w=defaultWires('tank');const s={...initialState('tank'),power:true,switchA:true,switchB:false};
  expect(simulateWired({...s,overload:true},w).running).toBe(false);
  expect(simulateWired({...s,switchB:true},w).running).toBe(false);
  expect(simulateWired(s,w.filter(x=>x.from!=='A2')).running).toBe(false);
  const noSeal=w.filter(x=>x.to!=='AUX1');let latched=normaliseLatch(s,noSeal);
  latched=normaliseLatch({...latched,switchA:false},noSeal);expect(simulateWired(latched,noSeal).running).toBe(false);
 });
});
