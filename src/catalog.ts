import {modules as foundation} from './data';
import {advancedLessons} from './curriculum';
import type {Module} from './types';
import {buildLessons,buildModule} from './expansion/build';
import {year1} from './expansion/year1';
import {year2,newModules} from './expansion/year2';
const projects:Module={id:'advanced-controls',title:'Industrial control projects',subtitle:'Jogging, timed sequencing and automatic pump controls',year:2,lessons:advancedLessons};
const after=foundation.findIndex(module=>module.id==='motor-controls')+1;
const expansion:Record<string,ReturnType<typeof buildLessons>>=Object.fromEntries(Object.entries({...year1,...year2}).map(([id,specs])=>[id,buildLessons(specs)]));
const grow=(module:Module):Module=>expansion[module.id]?{...module,lessons:[...module.lessons,...expansion[module.id]]}:module;
const extra=newModules.map(m=>buildModule(m.id,m.title,m.subtitle,m.year,m.specs)).filter(m=>m.lessons.length>0);
// Year 1 groups precede Year 2, and the control projects follow the starters they build on.
export const modules:Module[]=[...foundation.slice(0,after).map(grow),projects,...foundation.slice(after).map(grow),...extra];
export const allLessons=modules.flatMap(m=>m.lessons);
