import {lazy,Suspense,useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState,type CSSProperties} from 'react';
import {ArrowUpRight,ArrowRight,BookOpen,Search,Check,ChevronLeft,ChevronRight,Download,Settings2,Menu,Activity} from 'lucide-react';
import {modules,allLessons as lessons} from './catalog';
import {getTeachingLesson} from './curriculum';
import {readLearning,learningPercent,normaliseSpoken,type LessonPhase,type VoiceCommand} from './learning';
import VoiceSetup from './VoiceSetup';
import CommandBar from './CommandBar';
import './classroom.css';
import type {Lesson} from './types';
import Landing from './Landing';
import {useScrolled} from './motion';

const Workshop=lazy(()=>import('./Workshop'));
const SandboxBench=lazy(()=>import('./SandboxBench'));
type Page='home'|'library'|'progress'|'bench';

function readRoute():{page:Page;lesson:Lesson|null}{
 const [route,id]=window.location.hash.slice(1).split('/');
 const lesson=route==='lesson'?lessons.find(item=>item.id===id)??null:null;
 if(lesson)return {page:'library',lesson};
 const page=route==='workshop'?'library':route==='bench'||route==='progress'?route:'home';
 return {page,lesson:null};
}
function saveRoute(page:Page,lesson?:Lesson){
 const slug=lesson?'lesson/'+lesson.id:page==='library'?'workshop':page==='home'?'':page;
 const next=slug?'#'+slug:'';
 if(window.location.hash!==next)window.history.pushState(null,'',window.location.pathname+window.location.search+next);
}

function readProgress():string[]{try{const saved=JSON.parse(localStorage.getItem('prayog-progress')||'[]');return Array.isArray(saved)?saved.filter((id:unknown)=>typeof id==='string'):[]}catch{return []}}
export default function App(){
 const [page,setPage]=useState<Page>(()=>readRoute().page);const [lesson,setLesson]=useState<Lesson|null>(()=>readRoute().lesson);const [query,setQuery]=useState('');const [year,setYear]=useState(0);const [done,setDone]=useState<string[]>(readProgress);const [help,setHelp]=useState(false);const [mobile,setMobile]=useState(false);
 const [topic,setTopic]=useState(()=>modules.find(m=>m.lessons.some(item=>item.id===lesson?.id))?.id??modules[0].id);
 const [initialPhase,setInitialPhase]=useState<LessonPhase|undefined>();
 const [progressVersion,setProgressVersion]=useState(0);
 const scrolled=useScrolled();
 const navRef=useRef<HTMLElement>(null);
 useLayoutEffect(()=>{
  const nav=navRef.current;
  if(!nav)return;
  const place=()=>{
    const target=nav.querySelector<HTMLElement>('button.active');
    nav.style.setProperty('--pill-x',(target?.offsetLeft??0)+'px');
    nav.style.setProperty('--pill-w',(target?.offsetWidth??0)+'px');
    nav.dataset.pill=target?'on':'off';
  };
  place();
  window.addEventListener('resize',place);
  void document.fonts?.ready.then(place);
  return ()=>window.removeEventListener('resize',place);
 },[page,lesson]);
 const openSetup=useCallback(()=>setHelp(true),[]);
 const closeSetup=useCallback(()=>setHelp(false),[]);
 useEffect(()=>{
  const changed=()=>setProgressVersion(v=>v+1);
  window.addEventListener('prayog-progress-changed',changed);
  return ()=>window.removeEventListener('prayog-progress-changed',changed);
 },[]);
 useEffect(()=>{
  function restoreRoute(){
    const next=readRoute();
    setPage(next.page);setLesson(next.lesson);setMobile(false);setInitialPhase(undefined);
    const module=modules.find(m=>m.lessons.some(item=>item.id===next.lesson?.id));
    if(module)setTopic(module.id);
    window.scrollTo(0,0);
  }
  window.addEventListener('popstate',restoreRoute);
  return ()=>window.removeEventListener('popstate',restoreRoute);
 },[]);
 const records=useMemo(()=>Object.fromEntries(lessons.map(l=>[l.id,readLearning(l.id)])),[progressVersion]);
 const scores=useMemo(()=>Object.fromEntries(lessons.map(l=>[l.id,done.includes(l.id)?100:learningPercent(records[l.id],getTeachingLesson(l).practical.length)])),[records,done]);
 const totalDone=lessons.filter(l=>scores[l.id]===100).length;
 const started=lessons.filter(l=>scores[l.id]>0&&scores[l.id]<100).length;
 const average=(items:Lesson[])=>Math.round(items.reduce((sum,l)=>sum+scores[l.id],0)/Math.max(1,items.length));
 const resume=lessons.filter(l=>scores[l.id]<100&&records[l.id].updatedAt).sort((a,b)=>records[b.id].updatedAt.localeCompare(records[a.id].updatedAt))[0]??lessons.find(l=>scores[l.id]<100);
 const filtered=useMemo(()=>{
  const term=query.trim().toLowerCase();
  return modules.filter(m=>!year||m.year===year).map(m=>{
    if(!term||`${m.title} ${m.subtitle}`.toLowerCase().includes(term))return m;
    return {...m,lessons:m.lessons.filter(l=>`${l.title} ${l.description}`.toLowerCase().includes(term))};
  }).filter(m=>m.lessons.length);
 },[year,query]);
 const activeModule=filtered.find(m=>m.id===topic)??filtered[0];
 function navigate(p:Page){setLesson(null);setPage(p);setMobile(false);saveRoute(p);window.scrollTo(0,0)}
 function launch(l:Lesson,stage?:LessonPhase){
  setLesson(l);setInitialPhase(stage);setPage('library');setMobile(false);
  const group=modules.find(m=>m.lessons.some(item=>item.id===l.id));
  if(group)setTopic(group.id);
  saveRoute('library',l);
  window.scrollTo(0,0);
 }
 function complete(){if(!lesson)return;setDone(old=>{const next=[...new Set([...old,lesson.id])];try{localStorage.setItem('prayog-progress',JSON.stringify(next))}catch{}return next})}
 const index=lesson?lessons.indexOf(lesson):-1;
 useEffect(()=>{
  function voice(event:Event){
    const {detail}=event as CustomEvent<VoiceCommand>;
    if(detail.handled)return;
    const text=normaliseSpoken(detail.text).replace(/^please /,'').replace(/^(?:take me|go) to /,'open ').replace(/ please$/,'');
    function visit(p:typeof page,message:string){navigate(p);detail.handled=true;detail.reply=message;}
    function enter(target:Lesson|undefined){detail.handled=true;detail.reply=target?`Opening ${target.title}.`:'No lesson matched. Say “open series” or use a lesson title.';if(target)launch(target);}
    if(/^(voice setup|voice settings|setup voice)$/.test(text)){openSetup();detail.handled=true;detail.reply='Voice setup opened.';return;}
    if(/^(open |show )?(build bench|sandbox|free build)$/.test(text)){visit('bench','Build bench opened.');return;}
    if(/^(show )?(overview|home)$/.test(text)){visit('home','Opening overview.');return;}
    if(/^(open |show )?(the )?(workshop|classroom|curriculum|all lessons)$/.test(text)){visit('library','Opening the workshop.');return;}
    const search=text.match(/^(?:find|search for) (.+)$/);
    if(search){setYear(0);setQuery(search[1]);visit('library',`Showing topics matching ${search[1]}.`);return;}
    if(/^(show )?(my )?(progress|practice record|my practice)$/.test(text)){visit('progress',`${totalDone} of ${lessons.length} lessons complete. ${lessons.length-totalDone} remaining.`);return;}
    if(/^(resume|resume lesson|continue learning)$/.test(text)){enter(resume);return;}
    if(/^(next|previous) lesson$/.test(text)){enter(lessons[index+(text.startsWith('next')?1:-1)]);return;}
    const match=text.match(/^(?:open(?: lesson)?|go to lesson) (.+)$/);
    if(match){
      const name=match[1].replace(/[^a-z0-9]/g,'');
      const candidates=lessons.filter(l=>l.title.toLowerCase().replace(/[^a-z0-9]/g,'').includes(name));
      const target=lessons.find(l=>l.id.replace(/-/g,'')===name)|| (candidates.length===1?candidates[0]:undefined);
      if(target||/^(?:open lesson|go to lesson) /.test(text))enter(target);
    }
  }
  window.addEventListener('prayog-command',voice,true);
  return ()=>window.removeEventListener('prayog-command',voice,true);
 },[index,openSetup,resume,totalDone]);
 function exportProgress(){
  const record={product:'Prayog',exportedAt:new Date().toISOString(),lessons:lessons.filter(l=>scores[l.id]>0).map(l=>({id:l.id,title:l.title,percent:scores[l.id],...records[l.id]}))};
  const blob=new Blob([JSON.stringify(record,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob);
  const link=document.createElement('a');
  link.href=url;link.download='prayog-practice-record.json';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 const courseSummary=<section className="course-summary"><svg className="course-ring" viewBox="0 0 120 120" role="img" aria-label={`Course progress ${average(lessons)}%`}><circle cx="60" cy="60" r="52" className="ring-track"/>{average(lessons)>0&&<circle cx="60" cy="60" r="52" pathLength={100} className="ring-value" style={{'--v':average(lessons)} as CSSProperties}/>}<text x="60" y="68" textAnchor="middle">{average(lessons)}%</text></svg><div className="course-summary-body"><div><span>Course progress</span><strong>{totalDone} of {lessons.length} lessons</strong></div><div className="course-counts"><span><b>{totalDone}</b> complete</span><span><b>{started}</b> in progress</span><span><b>{lessons.length-totalDone}</b> remaining</span></div>{resume&&<button className="button primary" onClick={()=>launch(resume)}>{records[resume.id].updatedAt?'Resume lesson':'Start a lesson'} <ArrowRight size={16}/></button>}</div></section>;
 const currentModule=modules.find(m=>m.lessons.includes(lesson!));

 return <>
 <header className={scrolled?'site-header is-scrolled':'site-header'}>
   <button className="brand" onClick={()=>navigate('home')} aria-label="Prayog home"><span className="brand-mark">p<span/></span>prayog</button>
   <nav ref={navRef} className={mobile?'nav open':'nav'} aria-label="Main navigation">
     <button className={page==='library'?'active':''} onClick={()=>navigate('library')}>Workshop</button>
     <button className={page==='bench'?'active':''} onClick={()=>navigate('bench')}>Build bench</button>
     <button className={page==='progress'?'active':''} onClick={()=>navigate('progress')}>Progress</button>
   </nav>
   <div className="header-actions">
     <CommandBar inLesson={!!lesson} onSetup={openSetup}/>
     <button className="settings-button" onClick={openSetup} aria-label="Voice and tutor settings" title="Voice and tutor settings"><Settings2 size={19}/></button>
     <button className="mobile-toggle" aria-label="Toggle navigation" aria-expanded={mobile} onClick={()=>setMobile(!mobile)}><Menu size={22}/></button>
   </div>
 </header>
 <Suspense fallback={<main className="route-loading" role="status">Opening workshop…</main>}>
 {lesson?<main key={lesson.id} className="workshop-page route-enter">
   <div className="lesson-navigation">
     <button onClick={()=>navigate('library')}><ChevronLeft size={16}/> Workshop</button>
     <details className="lesson-switcher"><summary>{currentModule?.title}</summary>
       {currentModule?.lessons.map(l=><button key={l.id} aria-current={l===lesson?'page':undefined} onClick={()=>launch(l)}>{l.title}{scores[l.id]===100&&<Check size={14}/>}</button>)}
     </details>
     <button className="next-lesson" disabled={index>=lessons.length-1} onClick={()=>launch(lessons[index+1])}>Next lesson <ArrowRight size={15}/></button>
   </div>
   <Workshop key={lesson.id} lesson={lesson} initialPhase={initialPhase} onComplete={complete} onSetup={openSetup} completed={scores[lesson.id]===100}/>
 </main>:page==='home'?<Landing key="home" scores={scores} resumeLabel={resume&&records[resume.id].updatedAt?'Resume your lesson':'Start the first lesson'} resumeTitle={(resume||lessons[0]).title} onResume={()=>launch(resume||lessons[0])} onWorkshop={()=>navigate('library')} onBench={()=>navigate('bench')} onOpenLab={()=>launch(lessons.find(l=>l.id==='series')||lessons[0],'practice')} onTopic={id=>{setYear(0);setQuery('');setTopic(id);navigate('library')}} onSetup={openSetup}/>:page==='bench'?<main key="bench" className="bench-page route-enter"><SandboxBench/></main>:page==='library'?<main key="library" className="library-page route-enter">
   <header className="workshop-intro"><div><h1>Workshop</h1><p>{lessons.length} lessons across both ITI Electrician years.</p></div><button className="button secondary" onClick={()=>launch(resume||lessons[0])}>{resume&&records[resume.id].updatedAt?'Resume':'Start learning'} <ArrowRight size={17}/></button></header>
   <div className="library-toolbar"><div className="tabs" aria-label="Filter by year">{['All topics','Year 1','Year 2'].map((label,i)=><button key={label} aria-pressed={year===i} className={year===i?'selected':''} onClick={()=>setYear(i)}>{label}</button>)}</div><label className="search"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Find a topic" aria-label="Search curriculum"/></label></div>
   {activeModule?<div className="curriculum-map">
     <nav className="topic-index" aria-label="Curriculum topics">{filtered.map(m=><button key={m.id} aria-current={activeModule.id===m.id?'true':undefined} onClick={()=>setTopic(m.id)}>{m.title}<ChevronRight size={15}/></button>)}</nav>
     <label className="topic-select">Topic<select value={activeModule.id} onChange={e=>setTopic(e.target.value)}>{filtered.map(m=><option key={m.id} value={m.id}>{m.title}</option>)}</select></label>
     <section className="topic-lessons" key={activeModule.id}>
       <header><div><h2>{activeModule.title}</h2><p>{activeModule.subtitle}</p></div><span>Year {activeModule.year}</span></header>
       <div className="lesson-list">{activeModule.lessons.map((l,i)=><button key={l.id} style={{'--i':i} as CSSProperties} onClick={()=>launch(l)}>
         <span className={'lesson-icon '+(scores[l.id]===100?'finished':'')}>{scores[l.id]===100?<Check size={17}/>:l.kind==='procedure'?<BookOpen size={17}/>:<Activity size={17}/>}</span>
         <span><strong>{l.title}</strong><small>{l.description}</small></span>
         <span className="lesson-type">{l.kind==='procedure'?'Lesson':'3D lab'} · {l.duration} min</span>
         <ArrowUpRight size={17}/>
       </button>)}</div>
     </section>
   </div>:<div className="empty-state">No topics match your search.</div>}
 </main>:<main key="progress" className="progress-page route-enter">
   <header className="workshop-intro"><div><h1>Progress</h1><p>Saved on this device.</p></div><button className="button secondary" onClick={exportProgress}><Download size={16}/> Export record</button></header>
   {courseSummary}
   <div className="progress-modules">{modules.map((m,i)=><details key={m.id} className="progress-module" style={{'--i':i} as CSSProperties}><summary><strong>{m.title}</strong><progress aria-label={m.title+' progress'} max="100" value={average(m.lessons)}/><span>{m.lessons.filter(l=>scores[l.id]===100).length}/{m.lessons.length} complete</span></summary><div>{m.lessons.map(l=><button key={l.id} onClick={()=>launch(l)}><span>{l.title}</span><strong>{scores[l.id]}%</strong><ArrowUpRight size={15}/></button>)}</div></details>)}</div>
 </main>}
 </Suspense>
 {help&&<VoiceSetup onClose={closeSetup}/>}
 </>;
}
