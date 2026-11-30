import {useEffect,useRef,useState} from 'react';
import {ArrowUp,MessageCircle,Volume2} from 'lucide-react';
import type {Lesson} from './types';
import type {TeachingLesson} from './curriculum';
import {answerQuestion} from './data';
import {askTutor,getVoiceConfig,hasTutorApi,voiceError,type TutorTurn} from './voiceService';
import {useDictationAutoSend} from './useDictationAutoSend';
import VoiceCapture from './VoiceCapture';
import type {VoiceCommand} from './learning';

interface Message extends TutorTurn {source?:'Groq'|'Lesson guide';}

export default function ClassroomTutor({lesson,content,observation,onSetup}:{lesson:Lesson;content:TeachingLesson;observation:string;onSetup:()=>void}){
  const [question,setQuestion]=useState('');
  const [messages,setMessages]=useState<Message[]>([]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [connected,setConnected]=useState(hasTutorApi);
  const request=useRef<AbortController|null>(null);
  const history=useRef<HTMLDivElement>(null);
  const field=useRef<HTMLTextAreaElement>(null);
  const [wispr,setWispr]=useState(()=>getVoiceConfig().mode==='wispr');
  const dictation=useDictationAutoSend(wispr,text=>void submit(text,true));

  useEffect(()=>{
    const update=()=>{setConnected(hasTutorApi());setWispr(getVoiceConfig().mode==='wispr');};
    window.addEventListener('prayog-voice-change',update);
    return ()=>{
      request.current?.abort();
      request.current=null;
      window.removeEventListener('prayog-voice-change',update);
    };
  },[]);
  useEffect(()=>{if(history.current)history.current.scrollTop=history.current.scrollHeight;},[messages,busy]);

  function localAnswer(question:string){
    const text=question.toLowerCase();
    if(/example|calculation|calculate/.test(text)&&content.workedExample){
      const {question,steps,answer}=content.workedExample;
      return [question,...steps,answer].join('\n');
    }
    if(/my circuit|circuit state|happening|what.*wrong/.test(text))return observation+'\n\n'+(content.practical[0]?.instruction||'');
    if(/teach|explain.*lesson|samjhao|समझाओ|what.*learn/.test(text))return [content.overview,content.concepts[0]?.body].filter(Boolean).join('\n\n');
    return answerQuestion(question,lesson.title+'. '+observation);
  }
  async function submit(text=question,spoken=false){
    const clean=text.trim();
    if(!clean||request.current)return;
    const controller=new AbortController();
    request.current=controller;
    setBusy(true);setError('');setQuestion('');
    const history=messages;
    setMessages(previous=>[...previous,{role:'user',content:clean}]);
    let response:string;
    let source:Message['source']='Lesson guide';
    try{
      if(hasTutorApi()){
        response=await askTutor(clean,JSON.stringify({
          lesson:lesson.title,overview:content.overview,concepts:content.concepts,
          practical:content.practical,limitations:lesson.limitation,observation,
        }),controller.signal,history);
        source='Groq';
      }else response=localAnswer(clean);
    }catch(err){
      if(controller.signal.aborted)return;
      setError(voiceError(err));
      response=localAnswer(clean);
    }finally{
      if(request.current===controller){request.current=null;setBusy(false);}
    }
    if(controller.signal.aborted)return;
    const message:Message={role:'assistant',content:response,source};
    setMessages(previous=>[...previous,message].slice(-30));
    if(spoken)queueMicrotask(()=>{
      if(!controller.signal.aborted)window.dispatchEvent(new CustomEvent('prayog-tutor-spoken-answer',{detail:response}));
    });
  }
  useEffect(()=>{
    function command(event:Event){
      const {detail}=event as CustomEvent<VoiceCommand>;
      if(detail.handled)return;
      const match=detail.text.match(/^(?:ask(?: tutor)?|question|tutor|sawal|सवाल)[: ,]+(.+)/i);
      if(!match)return;
      detail.handled=true;
      detail.reply=busy?'The tutor is still answering.':'Sent to tutor.';
      void submit(match[1],true);
    }
    window.addEventListener('prayog-command',command);
    return ()=>window.removeEventListener('prayog-command',command);
  });

  function listen(text:string){
    if(!('speechSynthesis' in window))return;
    speechSynthesis.cancel();
    const utterance=new SpeechSynthesisUtterance(text);
    utterance.lang=/[\u0900-\u097f]/.test(text)?'hi-IN':'en-IN';
    speechSynthesis.speak(utterance);
  }
  return <section className="classroom-tutor" aria-label="Prayog tutor">
    <div className="teacher-heading"><span className="teacher-avatar"><MessageCircle size={19}/></span><div><h3>Prayog tutor</h3><span>{connected?'Groq tutor':'Lesson guide'}</span></div>{!connected&&<button className="connect-groq" onClick={onSetup}>Connect Groq</button>}</div>
    <div className="teacher-conversation" ref={history} role="log" aria-label="Tutor conversation">
      {!messages.length&&<div className="tutor-empty"><p>What would you like to understand?</p><div className="teacher-suggestions">
        <button onClick={()=>void submit('Explain this lesson')}>Explain the lesson</button>
        {lesson.kind!=='procedure'&&<button onClick={()=>void submit('What is happening in my circuit?')}>Explain my circuit</button>}
      </div></div>}
      {messages.map((message,i)=><div key={i} className={'teacher-message '+(message.role==='user'?'student':'tutor')}>
        <span>{message.role==='user'?'You':message.source}</span><p>{message.content}</p>
        {message.role==='assistant'&&<button className="text-button" onClick={()=>listen(message.content)} aria-label={`Read tutor response ${i+1}`}><Volume2 size={14}/> Listen</button>}
      </div>)}
      {busy&&<p className="teacher-thinking">Tutor is replying…</p>}
    </div>
    {error&&<p className="teacher-error" role="alert">{error}</p>}
    {wispr&&<p className="setup-tip">Wispr Flow: click the box, hold your Wispr shortcut and speak. It sends automatically after a short pause.</p>}
    <form onSubmit={event=>{event.preventDefault();void submit();}}>
      <textarea ref={field} aria-label="Ask a tutor question" value={question} onChange={event=>{setQuestion(event.target.value);dictation.track(event.target.value);}} onKeyDown={event=>{
        if(event.key==='Enter'&&!event.shiftKey&&!event.nativeEvent.isComposing&&event.keyCode!==229){event.preventDefault();dictation.reset();void submit();}
      }} placeholder="Ask about this lesson…" rows={2}/>
      <div><VoiceCapture compact onTranscript={text=>void submit(text,true)} focusTarget={()=>field.current?.focus()}/><button className="teacher-send" disabled={busy||!question.trim()} aria-label="Send question"><ArrowUp size={16}/></button></div>
    </form>
  </section>;
}

