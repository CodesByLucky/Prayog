import {describe,it,expect} from 'vitest';
import {solveNetwork,type Terminal,type Wire} from './network';
const wires=(pairs:[Terminal,Terminal][]):Wire[]=>pairs.map(([from,to],id)=>({id,from,to}));
describe('student-built DC networks',()=>{
 it('solves a series path from actual connections',()=>{const r=solveNetwork(wires([['P','L1a'],['L1b','L2a'],['L2b','N']]));expect(r.current).toBeCloseTo(.1);expect(r.voltages).toEqual([6,6]);});
 it('solves parallel branches',()=>{const r=solveNetwork(wires([['P','L1a'],['P','L2a'],['L1b','N'],['L2b','N']]));expect(r.current).toBeCloseTo(.4);expect(r.voltages).toEqual([12,12]);});
 it('does not invent current in disconnected or incomplete networks',()=>{expect(solveNetwork([]).current).toBe(0);expect(solveNetwork(wires([['P','L1a'],['L1b','L2a']])).current).toBeCloseTo(0);});
 it('detects source shorts, including indirect wire paths',()=>{expect(solveNetwork(wires([['P','L1a'],['L1a','N']])).error).toContain('Short circuit');});
 it('handles bypassed lamp and polarity reversal',()=>{const r=solveNetwork(wires([['P','L1b'],['L1a','N'],['L2a','L2b']]));expect(r.current).toBeCloseTo(.2);expect(r.voltages[0]).toBe(-12);expect(r.voltages[1]).toBe(0);});
});
