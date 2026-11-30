import {useEffect,useRef,useState} from 'react';
import {Check,Keyboard,Mic,X} from 'lucide-react';
import {disconnectApi,getVoiceConfig,hasApiKey,PROVIDERS,saveVoiceConfig,testApiConnection,voiceError,type VoiceMode} from './voiceService';
import './voice-setup.css';

const modes:{id:VoiceMode;label:string;description:string}[]=[
  {id:'browser',label:'Browser mic',description:'Speak directly in Prayog'},
  {id:'wispr',label:'Wispr Flow',description:'Dictate with your Wispr shortcut'},
  {id:'api',label:'Groq mic',description:'Transcribe with your Groq key'},
];

export default function VoiceSetup({onClose}:{onClose:()=>void}){
  const [config,setConfig]=useState(()=>{
    const saved=getVoiceConfig();
    return {...saved,provider:'groq' as const,transcriptionModel:PROVIDERS.groq.transcription,tutorModel:PROVIDERS.groq.tutor};
  });
  const [key,setKey]=useState('');
  const [connected,setConnected]=useState(()=>getVoiceConfig().provider==='groq'&&hasApiKey());
  const [status,setStatus]=useState('');
  const [busy,setBusy]=useState(false);
  const dialog=useRef<HTMLDivElement>(null);
  const abort=useRef<AbortController|null>(null);

  useEffect(()=>{
    const previous=document.activeElement as HTMLElement|null;
    dialog.current?.querySelector<HTMLElement>('button')?.focus();
    function keys(event:KeyboardEvent){
      if(event.key==='Escape'){event.preventDefault();event.stopPropagation();onClose();return;}
      if(event.key!=='Tab')return;
      const items=Array.from(dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input,select,a[href]')||[]);
      const first=items[0],last=items.at(-1);
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
      if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
    }
    document.addEventListener('keydown',keys);
    return ()=>{document.removeEventListener('keydown',keys);abort.current?.abort();previous?.focus();};
  },[onClose]);

  function save(){
    const candidate=key.trim();
    saveVoiceConfig({...config,tutorEnabled:!!candidate||connected},candidate||undefined);
    setConnected(hasApiKey());
    setKey('');
  }
  async function test(){
    save();
    const controller=new AbortController();
    abort.current=controller;
    setBusy(true);setStatus('');
    try{await testApiConnection(controller.signal);setStatus('Groq key accepted.');}
    catch(error){if(!controller.signal.aborted)setStatus(voiceError(error));}
    finally{setBusy(false);}
  }
  return <div className="voice-modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&onClose()}>
    <div ref={dialog} role="dialog" aria-modal="true" aria-labelledby="voice-title" className="voice-modal">
      <header><h2 id="voice-title">Voice and tutor</h2><button aria-label="Close settings" onClick={onClose}><X size={20}/></button></header>
      <div className="voice-mode-options" aria-label="Input mode">{modes.map(mode=><button type="button" key={mode.id} aria-pressed={config.mode===mode.id} onClick={()=>setConfig(c=>({...c,mode:mode.id}))}>
       {mode.id==='wispr'?<Keyboard size={17}/>:<Mic size={17}/>}<strong>{mode.label}</strong><span>{mode.description}</span>
      </button>)}</div>
      {config.mode==='browser'&&<label className="voice-field">Speech language<select value={config.language} onChange={e=>setConfig(c=>({...c,language:e.target.value as 'en-IN'|'hi-IN'}))}><option value="en-IN">English / Hinglish</option><option value="hi-IN">Hindi</option></select></label>}
      {config.mode==='wispr'&&<p className="setup-tip">Open Voice, dictate into the field with your Wispr shortcut and send.</p>}
      <section className="groq-settings">
        <h3>Groq tutor</h3>
        <label className="voice-field">Groq API key<input type="password" autoComplete="off" spellCheck={false} placeholder={connected?'Connected for this tab':'Paste your Groq API key'} value={key} onChange={e=>setKey(e.target.value)}/></label>
        <p>The key stays in this tab until you reload. Tutor messages and Groq mic recordings go to Groq when you use them.</p>
        <div className="settings-actions">
          <button type="button" disabled={busy||(!key.trim()&&!connected)} onClick={test}>{busy?'Testing…':'Test key'}</button>
          {connected&&<button type="button" onClick={()=>{abort.current?.abort();disconnectApi();setConnected(false);setKey('');setStatus('Groq disconnected.');}}>Disconnect</button>}
        </div>
        {status&&<p role="status" className="settings-status">{status}</p>}
      </section>
      <footer><button type="button" className="voice-save" disabled={busy||(config.mode==='api'&&!connected&&!key.trim())} onClick={()=>{save();onClose();}}><Check size={16}/> Save settings</button></footer>
    </div>
  </div>;
}

