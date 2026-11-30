import type {Lesson,Module} from '../types';
import type {TeachingLesson} from '../curriculum';
import {applyFix} from './fixes';

// Compact authoring format: one tuple per lesson keeps 120+ lessons reviewable in a single file.
export type Spec=[
  id:string,title:string,description:string,level:'F'|'A'|'V',
  overview:string,whyItMatters:string,equipment:string[],
  concepts:[string,string][],practical:[string,string,string][],
  mistakes:string[],jobScenario:string,glossary:[string,string][],
  question:string,options:string[],answer:number,explanation:string,
  workedExample?:TeachingLesson['workedExample'],
];

const CTS={title:'DGT Electrician CTS curriculum, revised July 2022 (topic baseline)',url:'https://dgt.gov.in/sites/default/files/Electrician_CTS2.0_NSQF-4%20%281%29.pdf'};
const LIMIT='An interactive reasoning exercise, not an electrical simulation. Readings and observations are authored examples. Physical work requires supervised practice on real equipment.';
const LEVEL={F:'Foundation',A:'Applied',V:'Advanced'} as const;

export const expansionTeaching:Record<string,TeachingLesson>={};

function build(spec:Spec):Lesson{
  const [id,title,description,level,overview,whyItMatters,equipment,concepts,practical,mistakes,jobScenario,glossary,question,options,answer,explanation,workedExample]=spec;
  expansionTeaching[id]={overview,whyItMatters,equipment,concepts:concepts.map(([title,body])=>({title,body})),practical:practical.map(([title,instruction,expected])=>({title,instruction,expected})),mistakes,jobScenario,glossary:glossary.map(([term,meaning])=>({term,meaning})),workedExample,sources:[CTS]};
  return {id,title,description,kind:'procedure',duration:10,level:LEVEL[level],objectives:[description,...concepts.map(([t])=>`Explain: ${t.toLowerCase()}.`)],steps:practical.map(([t,i])=>`${t}: ${i}`),question,options,answer,explanation,limitation:LIMIT};
}

// Draft lessons stay in the source files but are not published until their content meets this bar.
export function isPublishable(spec:Spec){
  const [,,,,overview,why,equipment,concepts,practical,,job]=spec;
  const thinStep=practical.some(([,,expected])=>expected.length<8&&!/\d/.test(expected));
  return overview.length>=60&&why.length>=30&&job.length>40&&equipment.length>=2&&concepts.length>=2&&practical.length>=3&&!thinStep;
}
export const draftLessonIds:string[]=[];
export function buildLessons(specs:Spec[]):Lesson[]{
  const ready=specs.map(applyFix).filter(spec=>{const ok=isPublishable(spec);if(!ok&&!draftLessonIds.includes(spec[0]))draftLessonIds.push(spec[0]);return ok;});
  return ready.map(build);
}
export function buildModule(id:string,title:string,subtitle:string,year:1|2,specs:Spec[]):Module{return {id,title,subtitle,year,lessons:buildLessons(specs)};}
