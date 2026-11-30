import {useEffect,useState} from 'react';
import {ArrowRight,Check,Volume2} from 'lucide-react';
import {LessonVisuals} from './LessonVisuals';
import type {TeachingLesson} from './curriculum';
import {normaliseSpoken,type LearningRecord,type VoiceCommand} from './learning';
export function LessonReading({lessonId,content,understood,onUnderstand,onPractice}:{lessonId:string;content:TeachingLesson;understood:boolean;onUnderstand:()=>void;onPractice:()=>void}){
  function read(){
    if(!('speechSynthesis' in window))return;
    speechSynthesis.cancel();
    const lesson=[content.overview,...content.concepts.map(c=>c.title+'. '+c.body)].join(' ');
    speechSynthesis.speak(new SpeechSynthesisUtterance(lesson));
  }
  return <section className="lesson-reading">
    <div className="reading-intro"><h2>Lesson</h2><button className="read-lesson" onClick={read}><Volume2 size={16}/> Read aloud</button></div>
    <p className="lesson-overview">{content.overview}</p>
    <LessonVisuals lessonId={lessonId}/>
    <div className="concepts">{content.concepts.map(concept=><article key={concept.title}><h3>{concept.title}</h3><p>{concept.body}</p></article>)}</div>
    {content.workedExample&&<details className="lesson-more">
      <summary>Worked example</summary>
      <div><strong>{content.workedExample.question}</strong><ol>{content.workedExample.steps.map(step=><li key={step}>{step}</li>)}</ol><p>{content.workedExample.answer}</p></div>
    </details>}
    <details className="lesson-more"><summary>On the job</summary><p>{content.jobScenario}</p><p>{content.whyItMatters}</p></details>
    <details className="lesson-more"><summary>Equipment and common mistakes</summary>
      <div className="lesson-reference"><div><h3>Equipment</h3><ul>{content.equipment.map(item=><li key={item}>{item}</li>)}</ul></div><div><h3>Common mistakes</h3><ul>{content.mistakes.map(item=><li key={item}>{item}</li>)}</ul></div></div>
    </details>
    <details className="lesson-more"><summary>Glossary and sources</summary>
      <dl>{content.glossary.map(item=><div key={item.term}><dt><strong>{item.term}</strong></dt><dd>{item.meaning}</dd></div>)}</dl>
      {content.sources.length>0&&<ul>{content.sources.map(source=><li key={source.url}><a href={source.url} target="_blank" rel="noreferrer">{source.title}</a></li>)}</ul>}
    </details>
    <div className="reading-footer">
      {understood?<span>Lesson read</span>:<button className="text-button" onClick={onUnderstand}>Mark as read</button>}
      <button className="ws-primary" onClick={onPractice}>Start practical <ArrowRight size={16}/></button>
    </div>
  </section>;
}
export function PracticalGuide({content,record,onEvidence}:{content:TeachingLesson;record:LearningRecord;onEvidence:(index:number,note:string)=>void}){
 const [active,setActive]=useState(0);
 const [draft,setDraft]=useState(record.evidence[0]||'');
 const [showExpected,setShowExpected]=useState(false);
 const step=content.practical[active];
 function visit(index:number){
   setActive(index);setDraft(record.evidence[index]||'');setShowExpected(false);
 }
 function save(note=draft){
   if(note.trim().length<5)return 'Say “record observation”, followed by what you observed.';
   onEvidence(active,note.trim());
   if(active<content.practical.length-1){
     visit(active+1);
     return `Observation recorded. Next step, ${content.practical[active+1].title}. Say “read step” for the task.`;
   }
   setShowExpected(false);setDraft(note.trim());
   return 'Observation recorded. Say “review” when you are ready.';
 }
 useEffect(()=>{
   function voice(event:Event){
     const {detail}=event as CustomEvent<VoiceCommand>;
     if(detail.handled||!step)return;
     const text=normaliseSpoken(detail.text);
     let reply:string|undefined;
     if(/^(read step|read task|current step)$/.test(text))reply=`Step ${active+1}. ${step.title}. ${step.instruction}`;
     else if(/^(reveal expected|expected result|show expected)$/.test(text)){setShowExpected(true);reply=step.expected;}
     else if(/^(next step|previous step)$/.test(text)){
       const index=active+(text.startsWith('next')?1:-1);
       if(index<0||index>=content.practical.length)reply='There are no more steps in that direction.';
       else{visit(index);reply=`Step ${index+1}. ${content.practical[index].title}. ${content.practical[index].instruction}`;}
     }else{
       const observation=detail.text.trim().match(/^record observation(?:[: ,]+(.+))?[.!]?$/is);
       if(observation)reply=save(observation[1]||draft);
     }
     if(reply){detail.handled=true;detail.reply=reply;}
   }
   window.addEventListener('prayog-command',voice);
   return ()=>window.removeEventListener('prayog-command',voice);
 });
 if(!step)return null;
 return <section className="practical-guide"><div className="practical-guide-top"><strong>Practical steps</strong><span>{content.practical.filter((_,i)=>(record.evidence[i]||"").trim().length>=5).length} of {content.practical.length} recorded</span></div><div className="step-pills">{content.practical.map((s,i)=><button key={i} onClick={()=>visit(i)} className={active===i?'active':record.evidence[i]?'done':''} aria-label={`Practical step ${i+1}`}>{record.evidence[i]?<Check size={13}/>:i+1}<span>{s.title}</span></button>)}</div><h3>{step.title}</h3><p>{step.instruction}</p><button className="text-button" onClick={()=>setShowExpected(!showExpected)}>{showExpected?'Hide expected observation':'What should I look for?'}</button>{showExpected&&<p className="expected-observation">{step.expected}</p>}<div className="evidence-entry"><textarea aria-label="Practical observation" placeholder="What did you observe?" value={draft} onChange={e=>setDraft(e.target.value)}/><button className="ws-primary" disabled={draft.trim().length<5} onClick={()=>save()}>Record observation <Check size={15}/></button></div></section>;
}
