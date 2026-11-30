import {it,expect} from 'vitest';
import {canonicalIntent as c,isQuestion as q} from './voiceIntent';
it('maps',()=>{
  const cases:[string,string|null][]=[['switch kholo','switch open'],['Open switch.','switch open'],['switch band karo','switch open'],['switch on karo','switch close'],['Switch chalu karo','switch close'],['close the switch','switch close'],['switch A kholo','switch open s1'],['दूसरा स्विच खोलो','switch open s2'],['bijli chalu karo','power on'],['power off','power off'],['Haan.','confirm'],['light jalao','switch close'],['open workshop',null]];
  for(const [i,o] of cases)expect([i,c(i)]).toEqual([i,o]);
  expect(q('Lamp kyun jal raha hai?')).toBe(true);expect(q('why does current flow')).toBe(true);expect(q('switch kholo')).toBe(false);
});
