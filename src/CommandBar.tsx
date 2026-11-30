import {useEffect,useRef,useState} from 'react';
import {ArrowUp,Mic,Volume2,X} from 'lucide-react';
import VoiceCapture,{type VoiceCaptureControl} from './VoiceCapture';
import {askTutor,getVoiceConfig,hasTutorApi,voiceError} from './voiceService';
import {canonicalIntent,isQuestion} from './voiceIntent';
import {dispatchVoice} from './learning';
import {useDictationAutoSend} from './useDictationAutoSend';

export default function CommandBar({inLesson,onSetup}:{inLesson:boolean;onSetup:()=>void}){
  const [open,setOpen]=useState(false);
  const [target,setTarget]=useState<'control'|'tutor'>('control');
  const [input,setInput]=useState('');
  const [feedback,setFeedback]=useState('');
  const [heard,setHeard]=useState('');
  const [spoken,setSpoken]=useState(true);
  const [provider,setProvider]=useState(getVoiceConfig);
  const field=useRef<HTMLInputElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const capture=useRef<VoiceCaptureControl>(null);
  const panel=useRef<HTMLDivElement>(null);
  const tutorRequest=useRef<AbortController|null>(null);
  const dictation=useDictationAutoSend(provider.mode==='wispr',text=>submit(text,true));

  function say(text:string){
    if(!spoken||!('speechSynthesis' in window))return;
    window.speechSynthesis.cancel();
    const utterance=new SpeechSynthesisUtterance(text);
    utterance.lang=/[\u0900-\u097f]/.test(text)?'hi-IN':'en-IN';
    window.speechSynthesis.speak(utterance);
  }
  function begin(useMic:boolean){
    setOpen(true);
    if(useMic&&provider.mode!=='wispr')capture.current?.start();
    else requestAnimationFrame(()=>field.current?.focus());
  }
  function close(){
    capture.current?.cancel();
    setOpen(false);
    trigger.current?.focus();
  }

  useEffect(()=>{
    function shortcut(event:KeyboardEvent){
      const to=event.target as HTMLElement|null;
      if(document.querySelector('[aria-modal="true"]'))return;
      if(event.key==='Escape'&&open){close();return;}
      if(event.repeat||event.ctrlKey||event.metaKey||event.altKey||to?.closest('input,textarea,select,[contenteditable]'))return;
      if(event.key.toLowerCase()==='m'||event.key==='/'){
        event.preventDefault();
        begin(event.key.toLowerCase()==='m');
      }
    }
    function outside(event:PointerEvent){
      if(open&&!panel.current?.contains(event.target as Node)&&!trigger.current?.contains(event.target as Node)){
        capture.current?.cancel();setOpen(false);
      }
    }
    const update=()=>setProvider(getVoiceConfig());
    window.addEventListener('keydown',shortcut);
    window.addEventListener('pointerdown',outside);
    window.addEventListener('prayog-voice-change',update);
    return ()=>{
      window.removeEventListener('keydown',shortcut);
      window.removeEventListener('pointerdown',outside);
      window.removeEventListener('prayog-voice-change',update);
    };
  },[open,provider.mode]);

  useEffect(()=>{
    const reply=(event:Event)=>say((event as CustomEvent<string>).detail);
    window.addEventListener('prayog-tutor-spoken-answer',reply);
    return ()=>window.removeEventListener('prayog-tutor-spoken-answer',reply);
  },[spoken]);

  function submit(text:string,fromMic=false){
    dictation.reset();
    const clean=text.trim();
    if(!clean)return;
    setHeard(clean);
    const intent=canonicalIntent(clean);
    const question=!intent&&isQuestion(clean);
    const asking=inLesson&&(target==='tutor'||question);
    if(question&&!inLesson){askOutsideLesson(clean);return;}
    let result=dispatchVoice(asking?'ask '+clean:intent||clean);
    if(!result.handled&&intent)result=dispatchVoice(clean);
    if(!result.handled&&!asking&&clean.split(' ').length>=4){askOutsideLesson(clean);return;}
    setFeedback(result.reply||(result.handled?'Done.':'Try “switch kholo”, “power on”, “confirm”, or ask a question.'));
    if(result.handled)setInput('');
    if((fromMic||provider.mode==='wispr')&&result.reply&&!asking)say(result.reply);
  }
  function askOutsideLesson(question:string){
    tutorRequest.current?.abort();
    if(!hasTutorApi()){setFeedback('The tutor needs Groq. Open Voice settings to connect it.');return;}
    const controller=new AbortController();tutorRequest.current=controller;
    setInput('');setFeedback('Thinking…');
    askTutor(question,'Prayog virtual workshop and free build bench for ITI Electrician trainees. The default bench is a 12 V DC battery, a switch S1 and a lamp in series; do not assume 230 V mains unless the student says so. Reply in at most 3 short plain-text sentences with no markdown. If the student wrote Hinglish in Roman script, reply in Roman-script Hinglish; if Devanagari, reply in Hindi; otherwise English.',controller.signal)
      .then(answer=>{if(controller.signal.aborted)return;const plain=answer.replace(/\*\*|__|#+\s/g,'');setFeedback(plain);say(plain);})
      .catch(error=>{if(!controller.signal.aborted)setFeedback(voiceError(error));});
  }

  return <div className="voice-dock">
    <button ref={trigger} type="button" className="voice-trigger" aria-expanded={open} aria-controls="voice-panel" onClick={()=>open?close():begin(true)} title="Voice (M)"><Mic size={17}/><span>Voice</span></button>
    <div ref={panel} id="voice-panel" className="voice-panel" hidden={!open} role="region" aria-label="Voice command centre">
      <header><strong>Voice</strong><div><button type="button" aria-label="Spoken replies" aria-pressed={spoken} onClick={()=>{if(spoken)window.speechSynthesis?.cancel();setSpoken(!spoken)}}><Volume2 size={16}/></button><button type="button" aria-label="Close voice" onClick={close}><X size={18}/></button></div></header>
      {inLesson&&<div className="voice-targets"><button aria-pressed={target==='control'} onClick={()=>setTarget('control')}>Control workshop</button><button aria-pressed={target==='tutor'} onClick={()=>setTarget('tutor')}>Ask tutor</button></div>}
      <form onSubmit={e=>{e.preventDefault();submit(input)}}>
        <input ref={field} aria-label="Voice command text" value={input} onChange={e=>{setInput(e.target.value);dictation.track(e.target.value);}} placeholder={inLesson&&target==='tutor'?'What would you like to ask?':'Say or type a command'}/>
        <button type="submit" aria-label="Run voice command" disabled={!input.trim()}><ArrowUp size={17}/></button>
      </form>
      <VoiceCapture ref={capture} onTranscript={text=>{setInput(text);submit(text,true)}} focusTarget={()=>field.current?.focus()} compact/>
      {(heard||feedback)&&<div className="voice-result" role="status">{heard&&<strong>{heard}</strong>}{feedback&&<span>{feedback}</span>}</div>}
      <footer><details><summary>Examples</summary><ul>{(inLesson&&target==='tutor'?['Why did the lamp go out?','What should I check first?']:inLesson?['Next diagram','Show schematic','Measure current','Confirm']:['Switch chalu karo','Switch kholo','Power on','Haan','Lamp kyun jal raha hai?','Open workshop']).map(example=><li key={example}><button type="button" onClick={()=>{setInput(example);field.current?.focus();}}>{example}</button></li>)}</ul></details><button type="button" onClick={()=>{close();onSetup();}}>Voice settings</button></footer>
    </div>
  </div>;
}

