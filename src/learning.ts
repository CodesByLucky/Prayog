export type LessonPhase='learn'|'practice'|'review';
export interface LearningRecord { phase:LessonPhase; understood:boolean; evidence:Record<number,string>; quizPassed:boolean; updatedAt:string; }
const blank=():LearningRecord=>({phase:'learn',understood:false,evidence:{},quizPassed:false,updatedAt:''});
export function readLearning(id:string):LearningRecord {
  try{
    const r=JSON.parse(localStorage.getItem('prayog-learning-'+id)||'null');
    if(!r||!['learn','practice','review'].includes(r.phase))return blank();
    return {
      phase:r.phase,understood:r.understood===true,quizPassed:r.quizPassed===true,
      updatedAt:typeof r.updatedAt==='string'?r.updatedAt:'',
      evidence:Object.fromEntries(Object.entries(r.evidence||{}).filter(([key,value])=>/^\d+$/.test(key)&&typeof value==='string')),
    } as LearningRecord;
  }catch{return blank();}
}
export function saveLearning(id:string,record:LearningRecord){try{localStorage.setItem('prayog-learning-'+id,JSON.stringify({...record,updatedAt:new Date().toISOString()}));}catch{}window.dispatchEvent(new Event('prayog-progress-changed'));}
export function learningPercent(record:LearningRecord,stepCount:number){
  const steps=Array.from({length:stepCount},(_,i)=>record.evidence[i]).filter(v=>v?.trim().length>=5).length;
  return (record.understood?20:0)+Math.round(steps/Math.max(1,stepCount)*60)+(record.quizPassed?20:0);
}
export interface VoiceCommand {text:string;handled:boolean;reply?:string;}
export function dispatchVoice(text:string){
  const detail:VoiceCommand={text,handled:false};
  window.dispatchEvent(new CustomEvent<VoiceCommand>('prayog-command',{detail}));
  return detail;
}
export function normaliseSpoken(text:string){return text.normalize('NFKC').toLowerCase().trim().replace(/[.!?।]+$/,'').replace(/\s+/g,' ');}
