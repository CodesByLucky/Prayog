import {useEffect,useRef,useState,type CSSProperties,type PointerEvent} from 'react';
import {ArrowRight,ArrowUpRight,BookOpen,Box,Check,CircuitBoard,Gauge,Lightbulb,Mic,Power,Settings2,Waypoints,Zap} from 'lucide-react';
import {modules,allLessons as lessons} from './catalog';
import WorkshopIllustration from './WorkshopIllustration';
import {CountUp,useReveal} from './motion';

interface Props {
 scores:Record<string,number>;
 resumeLabel:string;
 resumeTitle:string;
 onResume:()=>void;
 onWorkshop:()=>void;
 onBench:()=>void;
 onOpenLab:()=>void;
 onTopic:(id:string)=>void;
 onSetup:()=>void;
}

const liveLabs=lessons.filter(lesson=>lesson.kind!=='procedure').length;
const delay=(index:number,step=70)=>({'--d':`${index*step}ms`}) as CSSProperties;

const voiceExamples=[
 {language:'English',target:'Workshop',say:'Connect P to L one A',result:'Previews the wire on the board and waits for you to say “Confirm”.'},
 {language:'Hinglish',target:'Tutor',say:'Holding contact kya karta hai?',result:'Explains how the holding path keeps the coil energised after Start is released.'},
 {language:'हिन्दी',target:'Tutor',say:'सीरीज सर्किट समझाओ',result:'Explains the single shared current path in a series circuit.'},
 {language:'English',target:'Workshop',say:'Find transformers',result:'Filters the workshop to every matching topic.'},
];

const benchParts=[
 {icon:Zap,label:'DC source'},{icon:Zap,label:'AC source'},{icon:Gauge,label:'Resistor'},{icon:Lightbulb,label:'Lamp'},
 {icon:Power,label:'Switch'},{icon:Settings2,label:'DC motor'},{icon:CircuitBoard,label:'Transformer'},{icon:Box,label:'MCB'},
];

function LearnVisual(){
 return <svg viewBox="0 0 240 132" aria-hidden="true" className="lp-step-art">
  <rect x="34" y="30" width="172" height="76" rx="6" className="art-wire"/>
  <rect x="34" y="30" width="172" height="76" rx="6" className="art-current"/>
  <rect x="92" y="20" width="56" height="20" rx="4" className="art-part"/>
  <path d="M34 60v16" className="art-gap"/><path d="M24 62h20M28 74h12" className="art-cell"/>
  <circle cx="206" cy="68" r="11" className="art-part"/><path d="M199 61l14 14M213 61l-14 14" className="art-cell"/>
 </svg>;
}
function PractiseVisual(){
 return <svg viewBox="0 0 240 132" aria-hidden="true" className="lp-step-art">
  <rect x="26" y="44" width="56" height="44" rx="6" className="art-part"/><rect x="158" y="44" width="56" height="44" rx="6" className="art-part"/>
  <path d="M82 66C112 20 128 112 158 66" className="art-draw"/>
  <circle cx="82" cy="66" r="6" className="art-post"/><circle cx="158" cy="66" r="6" className="art-post art-post-late"/>
 </svg>;
}
function ReviewVisual(){
 return <svg viewBox="0 0 240 132" aria-hidden="true" className="lp-step-art">
  {[0,1,2].map(row=><g key={row} transform={`translate(44 ${28+row*30})`} className="art-row" style={{'--r':row} as CSSProperties}>
   <circle cx="9" cy="9" r="9" className="art-tick-bg"/><path d="M5 9.5l3 3 5.5-6" className="art-tick"/>
   <rect x="30" y="4" width={[120,96,108][row]} height="10" rx="5" className="art-line"/>
  </g>)}
 </svg>;
}

const steps=[
 {tag:'Learn',title:'See why it works',body:'Short theory with diagrams you can step through, a worked example and the job it belongs to.',art:<LearnVisual/>},
 {tag:'Practise',title:'Wire it yourself',body:'Isolate the supply, connect terminals, energise the board and record what you observe.',art:<PractiseVisual/>},
 {tag:'Review',title:'Explain your evidence',body:'Answer in your own words. A lesson is complete only when your reasoning holds up.',art:<ReviewVisual/>},
];

export default function Landing({scores,resumeLabel,resumeTitle,onResume,onWorkshop,onBench,onOpenLab,onTopic,onSetup}:Props){
 const root=useReveal<HTMLElement>();
 const stage=useRef<HTMLDivElement>(null);
 const [lampOn,setLampOn]=useState(true);
 const [example,setExample]=useState(0);
 const [paused,setPaused]=useState(false);

 useEffect(()=>{
  if(paused||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const timer=window.setInterval(()=>setExample(value=>(value+1)%voiceExamples.length),4200);
  return ()=>window.clearInterval(timer);
 },[paused]);

 function tilt(event:PointerEvent<HTMLDivElement>){
  const node=stage.current;
  if(!node||event.pointerType==='touch')return;
  const box=node.getBoundingClientRect();
  const x=(event.clientX-box.left)/box.width-.5,y=(event.clientY-box.top)/box.height-.5;
  node.style.setProperty('--rx',`${(-y*7).toFixed(2)}deg`);
  node.style.setProperty('--ry',`${(x*9).toFixed(2)}deg`);
  node.style.setProperty('--gx',`${((x+.5)*100).toFixed(1)}%`);
  node.style.setProperty('--gy',`${((y+.5)*100).toFixed(1)}%`);
 }
 function settle(){
  const node=stage.current;
  if(!node)return;
  node.style.setProperty('--rx','0deg');node.style.setProperty('--ry','0deg');
 }

 const active=voiceExamples[example];
 const average=(ids:string[])=>Math.round(ids.reduce((sum,id)=>sum+(scores[id]??0),0)/Math.max(1,ids.length));
 const marquee=modules.map(module=>module.title);

 return <main ref={root} className="lp route-enter">
  <section className="lp-hero">
   <svg className="lp-trace" viewBox="0 0 1440 620" preserveAspectRatio="none" aria-hidden="true">
    <path d="M-20 618H1460" className="lp-trace-pulse"/>
   </svg>
   <div className="lp-wrap lp-hero-grid">
    <div className="lp-hero-copy">
     <p className="lp-eyebrow"><i/>ITI Electrician · Years 1 and 2</p>
     <h1 aria-label="Learn by wiring.">
      <span className="lp-line" aria-hidden="true"><span>Learn by</span></span>
      <span className="lp-line" aria-hidden="true"><span><em>wiring.</em></span></span>
     </h1>
     <p className="lp-lede">A virtual workshop for the electrician trade. Build the circuit, energise it, find the fault and explain what you saw, in English, Hindi or Hinglish.</p>
     <div className="lp-actions">
      <button className="button primary lp-cta" onClick={onWorkshop}>Open workshop <ArrowRight size={18}/></button>
      <button className="button secondary" onClick={onBench}>Try the build bench</button>
     </div>
     <dl className="lp-stats">
      <div><dt>Lessons</dt><dd><CountUp to={lessons.length}/></dd></div>
      <div><dt>Topic groups</dt><dd><CountUp to={modules.length}/></dd></div>
      <div><dt>Live circuit labs</dt><dd><CountUp to={liveLabs}/></dd></div>
     </dl>
    </div>
    <div className="lp-stage" ref={stage} onPointerMove={tilt} onPointerLeave={settle}>
     <div className="lp-tilt">
      <WorkshopIllustration onOpenLab={onOpenLab} onToggle={setLampOn}/>
      <span className="lp-glare" aria-hidden="true"/>
     </div>
     <p className={'lp-readout lp-readout-a'+(lampOn?' live':'')} aria-hidden="true"><small>Lamp voltage</small><b>{lampOn?'12.0':'0.0'}<i>V</i></b></p>
     <p className={'lp-readout lp-readout-b'+(lampOn?' live':'')} aria-hidden="true"><small>Circuit current</small><b>{lampOn?'0.20':'0.00'}<i>A</i></b></p>
    </div>
   </div>
  </section>

  <div className="lp-marquee" aria-hidden="true">
   <div className="lp-marquee-track">{[...marquee,...marquee].map((title,index)=><span key={index}>{title}<i/></span>)}</div>
  </div>

  <section className="lp-wrap lp-section" aria-labelledby="lp-steps-title">
   <header className="lp-section-head" data-reveal>
    <p className="lp-kicker">How a lesson runs</p>
    <h2 id="lp-steps-title">Three moves, <em>every topic.</em></h2>
   </header>
   <ol className="lp-steps">{steps.map((step,index)=><li key={step.tag} data-reveal style={delay(index,110)}>
    <div className="lp-step-visual">{step.art}</div>
    <p className="lp-step-tag"><b>{String(index+1).padStart(2,'0')}</b>{step.tag}</p>
    <h3>{step.title}</h3>
    <p>{step.body}</p>
   </li>)}</ol>
  </section>

  <section className="lp-voice" aria-labelledby="lp-voice-title">
   <div className="lp-wrap lp-voice-grid">
    <div data-reveal>
     <p className="lp-kicker">Voice in the workshop</p>
     <h2 id="lp-voice-title">Say what you think.<br/><em>Then test it.</em></h2>
     <p className="lp-voice-copy">Speak to control the board or to ask the tutor. Explaining a fault out loud is part of the exercise, and you do not need perfect written English to do it.</p>
     <div className="lp-actions">
      <button className="button lp-light" onClick={onSetup}><Mic size={17}/> Set up voice</button>
      <span className="lp-key">Press <kbd>M</kbd> anywhere to talk</span>
     </div>
    </div>
    <div className="lp-console" data-reveal style={delay(1,140)} onPointerEnter={()=>setPaused(true)} onPointerLeave={()=>setPaused(false)} onFocus={()=>setPaused(true)} onBlur={()=>setPaused(false)}>
     <div className="lp-console-tabs" role="group" aria-label="Example voice commands">{voiceExamples.map((item,index)=><button key={item.say} type="button" aria-pressed={index===example} onClick={()=>setExample(index)}>{item.language}{index===example&&!paused&&<i key={example}/>}</button>)}</div>
     <div className="lp-wave" aria-hidden="true">{Array.from({length:28},(_,index)=><i key={index} style={{'--w':index} as CSSProperties}/>)}</div>
     <div className="lp-console-body" key={example}>
      <p className="lp-said" aria-label={active.say}>{active.say.split(' ').map((word,index)=><span key={index} aria-hidden="true" style={delay(index,90)}>{word} </span>)}</p>
      <p className="lp-result"><b>{active.target}</b>{active.result}</p>
     </div>
    </div>
   </div>
  </section>

  <section className="lp-wrap lp-section" aria-labelledby="lp-course-title">
   <header className="lp-section-head lp-section-head-row" data-reveal>
    <div>
     <p className="lp-kicker">The curriculum</p>
     <h2 id="lp-course-title">Domestic wiring to <em>motor control.</em></h2>
    </div>
    <button className="button secondary" onClick={onWorkshop}>Browse all {lessons.length} lessons <ArrowRight size={17}/></button>
   </header>
   <div className="lp-years">{([1,2] as const).map(year=>{
    const group=modules.filter(module=>module.year===year);
    return <div key={year} className="lp-year" data-reveal style={delay(year-1,120)}>
     <h3><span>Year {year}</span><small>{group.length} topics · {group.reduce((sum,module)=>sum+module.lessons.length,0)} lessons</small></h3>
     <ul>{group.map((module,index)=>{
      const percent=average(module.lessons.map(lesson=>lesson.id));
      return <li key={module.id}><button onClick={()=>onTopic(module.id)}>
       <span className="lp-topic-index">{String(index+1).padStart(2,'0')}</span>
       <span className="lp-topic-name"><strong>{module.title}</strong><small>{module.subtitle}</small></span>
       <span className="lp-topic-meta">{percent===100?<Check size={15}/>:percent>0?`${percent}%`:`${module.lessons.length} ${module.lessons.length===1?'lesson':'lessons'}`}</span>
       <ArrowUpRight size={16}/>
      </button></li>;
     })}</ul>
    </div>;
   })}</div>
  </section>

  <section className="lp-wrap lp-section lp-section-tight">
   <div className="lp-bench" data-reveal>
    <div>
     <p className="lp-kicker">Build bench</p>
     <h2>Your own circuit, <em>your own question.</em></h2>
     <p>Place components, wire them in layout or 3D, then take a voltmeter reading. Change one thing and predict what happens before you energise.</p>
     <button className="button lp-light" onClick={onBench}><Waypoints size={17}/> Open the bench</button>
    </div>
    <ul className="lp-parts" aria-label="Components on the build bench">{benchParts.map(({icon:Icon,label},index)=><li key={label} style={{'--p':index} as CSSProperties}><Icon size={18}/>{label}</li>)}</ul>
   </div>
  </section>

  <section className="lp-wrap lp-close" data-reveal>
   <h2>Pick up <em>where you stopped.</em></h2>
   <button className="lp-resume" onClick={onResume}>
    <BookOpen size={22}/>
    <span><small>{resumeLabel}</small><strong>{resumeTitle}</strong></span>
    <ArrowUpRight size={22}/>
   </button>
   <p className="lp-note">Prayog prepares you for the workshop. It does not replace supervised practice on real equipment.</p>
  </section>
 </main>;
}
