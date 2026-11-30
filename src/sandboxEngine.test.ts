import {describe,it,expect} from 'vitest';
import {benchVoltage,solveBench,starterBench,exampleBench,validateBench,type BenchDocument} from './sandboxEngine';
const document=():BenchDocument=>({version:1,parts:[{id:'B1',kind:'battery',x:0,y:0,value:12,closed:false},{id:'R1',kind:'resistor',x:0,y:0,value:100,closed:false},{id:'R2',kind:'resistor',x:0,y:0,value:200,closed:false}],wires:[]});
const connect=(d:BenchDocument,pairs:string[][])=>{d.wires=pairs.map(([from,to],i)=>({id:String(i),from,to}));return d;};
describe('freeform DC workbench solver',()=>{
 it('ships reproducible editable series and parallel examples',()=>{expect(solveBench(exampleBench('series')).sourceCurrent).toBeCloseTo(.1);expect(solveBench(exampleBench('parallel')).sourceCurrent).toBeCloseTo(.4);expect(validateBench(exampleBench('blank'))).toBe(true);});
 it('solves arbitrary unequal series loads',()=>{const r=solveBench(connect(document(),[['B1:a','R1:a'],['R1:b','R2:a'],['R2:b','B1:b']]));expect(r.sourceCurrent).toBeCloseTo(.04);expect(r.partVoltages.R1).toBeCloseTo(4);expect(r.partVoltages.R2).toBeCloseTo(8);});
 it('solves unequal parallel branches',()=>{const r=solveBench(connect(document(),[['B1:a','R1:a'],['R1:b','B1:b'],['B1:a','R2:a'],['R2:b','B1:b']]));expect(r.sourceCurrent).toBeCloseTo(.18);expect(r.partCurrents.R2).toBeCloseTo(.06);});
 it('solves a balanced bridge beyond a series/parallel template',()=>{const d=document();d.parts=d.parts.slice(0,1).concat(Array.from({length:5},(_,i)=>({id:'R'+(i+1),kind:'resistor' as const,x:0,y:0,value:100,closed:false})));connect(d,[['B1:a','R1:a'],['R1:b','R2:a'],['R2:b','B1:b'],['B1:a','R3:a'],['R3:b','R4:a'],['R4:b','B1:b'],['R1:b','R5:a'],['R3:b','R5:b']]);const r=solveBench(d);expect(r.error).toBeUndefined();expect(r.sourceCurrent).toBeCloseTo(.12);expect(r.partCurrents.R5).toBeCloseTo(0);});
 it('opens and closes the actual switch branch',()=>{const d=connect(starterBench(),[['B1:a','L1:a'],['L1:b','S1:a'],['S1:b','B1:b']]);expect(solveBench(d).sourceCurrent).toBeCloseTo(0);d.parts.find(p=>p.id==='S1')!.closed=true;expect(solveBench(d).sourceCurrent).toBeCloseTo(.2);});
 it('flags direct and switch-mediated source shorts',()=>{const d=starterBench();connect(d,[['B1:a','S1:a'],['S1:b','B1:b']]);d.parts.find(p=>p.id==='S1')!.closed=true;expect(solveBench(d).error).toContain('short');expect(solveBench(d,false).error).toBeUndefined();});
 it('does not fabricate floating-node measurements',()=>{const r=solveBench(document());expect(r.terminalVoltages['R1:a']).toBeNull();expect(r.partVoltages.R1).toBeNull();expect(r.sourceCurrent).toBe(0);});
 it('produces zero current on isolated source',()=>{expect(solveBench(connect(document(),[['B1:a','R1:a'],['R1:b','B1:b']]),false).sourceCurrent).toBe(0);});
 it('rejects negative resistance, stale ports and multiple sources',()=>{const d=document();d.parts[1].value=-10;expect(validateBench(d)).toBe(false);const e=document();e.wires=[{id:'x',from:'BAD:a',to:'B1:b'}];expect(validateBench(e)).toBe(false);e.wires=[];e.parts.push({...e.parts[0],id:'B2'});expect(validateBench(e)).toBe(false);});
});

describe('machines and protection',()=>{
 it('transforms voltage, reflects load current and isolates the secondary reference',()=>{
  const example=exampleBench('transformer');
  const measured=solveBench(example);
  expect(measured.error).toBeUndefined();
  expect(measured.mode).toBe('AC');
  expect(Math.abs(measured.partVoltages.T1!)).toBeCloseTo(24);
  expect(Math.abs(measured.secondaryVoltages.T1!)).toBeCloseTo(12);
  expect(Math.abs(measured.partCurrents.L1)).toBeCloseTo(.2);
  expect(measured.sourceCurrent).toBeCloseTo(.1);
  expect(benchVoltage(measured,'A1:a','T1:s1')).toBeNull();
 });
 it('changes the AC secondary with the turns ratio and leaves DC transfer unmodelled',()=>{
  const example=exampleBench('transformer');
  example.parts[1].value=4;
  expect(Math.abs(solveBench(example).secondaryVoltages.T1!)).toBeCloseTo(6);
  const dc={...example,parts:example.parts.map(part=>part.id==='A1'?{...part,kind:'battery' as const}:part)};
  const measured=solveBench(dc);
  expect(measured.mode).toBe('DC');
  expect(measured.secondaryVoltages.T1).toBeNull();
  expect(measured.partCurrents.L1).toBe(0);
 });
 it('can leave an unconnected transformer floating without corrupting a working circuit',()=>{
  const board=exampleBench('transformer');
  board.parts.push({...board.parts[1],id:'T2'});
  const measured=solveBench(board);
  expect(measured.error).toBeUndefined();
  expect(measured.secondaryVoltages.T2).toBeNull();
  expect(measured.sourceCurrent).toBeCloseTo(.1);
 });
 it('supplies the armature below the threshold, then opens the MCB above it',()=>{
  const board=exampleBench('motor');
  const healthy=solveBench(board);
  expect(healthy.partCurrents.M1).toBeCloseTo(.2);
  expect(healthy.tripped).toEqual([]);
  board.parts.find(part=>part.id==='Q1')!.value=.1;
  const tripped=solveBench(board);
  expect(tripped.tripped).toEqual(['Q1']);
  expect(tripped.partCurrents.M1).toBeCloseTo(0);
  expect(tripped.sourceCurrent).toBeCloseTo(0);
 });
 it('rejects conflicting source and shorted secondary constraints',()=>{
  const board=exampleBench('transformer');
  board.wires.push({id:'short',from:'T1:s1',to:'T1:s2'});
  expect(solveBench(board).error).toContain('shorted winding');
 });
});
