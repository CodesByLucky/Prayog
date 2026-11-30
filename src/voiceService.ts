export type VoiceMode='wispr'|'browser'|'api';
export type ApiProvider='openai'|'groq';
export interface VoiceConfig {mode:VoiceMode;provider:ApiProvider;transcriptionModel:string;tutorModel:string;language:'en-IN'|'hi-IN';tutorEnabled:boolean;}
export const PROVIDERS={openai:{label:'OpenAI',base:'https://api.openai.com/v1',transcription:'gpt-transcribe',tutor:'gpt-4.1-mini'},groq:{label:'Groq',base:'https://api.groq.com/openai/v1',transcription:'whisper-large-v3-turbo',tutor:'openai/gpt-oss-20b'}} as const;
const defaults:VoiceConfig={mode:'browser',provider:'groq',transcriptionModel:PROVIDERS.groq.transcription,tutorModel:PROVIDERS.groq.tutor,language:'en-IN',tutorEnabled:false};
let config={...defaults};
let credential='';
const pending=new Set<AbortController>();
try{const saved=JSON.parse(localStorage.getItem('prayog-voice-config')||'null');if(saved&&['wispr','browser','api'].includes(saved.mode)&&['openai','groq'].includes(saved.provider))config={mode:saved.mode,provider:saved.provider,transcriptionModel:typeof saved.transcriptionModel==='string'?saved.transcriptionModel:PROVIDERS[saved.provider as ApiProvider].transcription,tutorModel:typeof saved.tutorModel==='string'?saved.tutorModel:PROVIDERS[saved.provider as ApiProvider].tutor,language:saved.language==='hi-IN'?'hi-IN':'en-IN',tutorEnabled:saved.tutorEnabled===true};}catch{/* Defaults work without browser storage. */}
function emit(){if(typeof window!=='undefined')window.dispatchEvent(new Event('prayog-voice-change'));}
export function getVoiceConfig():VoiceConfig{return {...config};}
let serverGroq=false;
export async function detectServerGroq(){
  try{const response=await fetch('/api/groq?path=status',{credentials:'omit'});if(response.ok){const data=await response.json();serverGroq=data?.groq===true;emit();}}catch{/* Static hosting without the API route keeps session-key mode. */}
  return serverGroq;
}
function usingServer(){return !credential&&serverGroq&&config.provider==='groq';}
export function hasServerGroq(){return serverGroq;}
export function hasApiKey(){return credential.length>0||usingServer();}
export function hasTutorApi(){return usingServer()||(config.tutorEnabled&&credential.length>0);}
export function saveVoiceConfig(next:VoiceConfig,key?:string){
  if(!['openai','groq'].includes(next.provider)||!['wispr','browser','api'].includes(next.mode))throw new Error('Choose a supported voice provider.');
  if(!/^[a-zA-Z0-9._:/-]{1,100}$/.test(next.transcriptionModel)||!/^[a-zA-Z0-9._:/-]{1,100}$/.test(next.tutorModel))throw new Error('Enter valid model identifiers.');
  if(next.provider!==config.provider){credential='';for(const controller of pending)controller.abort();}
  config={mode:next.mode,provider:next.provider,transcriptionModel:next.transcriptionModel,tutorModel:next.tutorModel,language:next.language==='hi-IN'?'hi-IN':'en-IN',tutorEnabled:!!next.tutorEnabled};
  if(key!==undefined)credential=key.trim();
  try{localStorage.setItem('prayog-voice-config',JSON.stringify(config));}catch{/* Session configuration still works. */}emit();
}
export function disconnectApi(){credential='';for(const controller of pending)controller.abort();emit();}
export function voiceError(error:unknown){
  if(error instanceof DOMException&&error.name==='AbortError')return 'Request cancelled.';
  if(error instanceof Error&&error.name==='VoiceServiceError')return error.message;
  return 'Could not reach the provider. Check your connection and browser CORS access. Your key has not been saved to storage.';
}
function failure(message:string){const e=new Error(message);e.name='VoiceServiceError';return e;}
async function request(path:string,body?:BodyInit,signal?:AbortSignal){
  const server=usingServer();
  if(!credential&&!server)throw failure('Add an API key in Voice setup for this browser session.');
  const controller=new AbortController();pending.add(controller);
  const cancel=()=>controller.abort();signal?.addEventListener('abort',cancel,{once:true});if(signal?.aborted)controller.abort();
  const timer=setTimeout(cancel,45000);
  try{
    const url=server?`/api/groq?path=${encodeURIComponent(path.slice(1))}`:PROVIDERS[config.provider].base+path;
    const headers:Record<string,string>={...(server?{}:{Authorization:`Bearer ${credential}`}),...(typeof body==='string'?{'Content-Type':'application/json'}:{})};
    const response=await fetch(url,{method:body?'POST':'GET',headers,body,signal:controller.signal,credentials:'omit',redirect:'error'});
    if(!response.ok){const message=response.status===401?'The provider rejected this key. Check the key and selected provider.':response.status===429?'Provider quota or rate limit reached. Try later or use Wispr dictation.':response.status===403?'This key does not have permission for the requested model.':response.status===404?'The provider could not find this model. Update it in Voice setup.':`Provider request failed (${response.status}). Try again or use Wispr dictation.`;throw failure(message);}
    return await response.json();
  }finally{clearTimeout(timer);pending.delete(controller);signal?.removeEventListener('abort',cancel);}
}
export async function testApiConnection(signal?:AbortSignal){await request('/models',undefined,signal);return 'Key accepted. Model access and available quota are checked when you use a feature.';}
export async function transcribeAudio(audio:Blob,signal?:AbortSignal):Promise<string>{
  if(!audio.size)throw failure('No audio was recorded. Please try again.');
  if(audio.size>24*1024*1024)throw failure('Recording is too large. Record a shorter instruction.');
  const form=new FormData();const ext=audio.type.includes('mp4')?'mp4':audio.type.includes('ogg')?'ogg':'webm';
  form.append('file',audio,`instruction.${ext}`);form.append('model',config.transcriptionModel);form.append('response_format','json');
  if(config.provider==='groq')form.append('prompt','ITI electrician workshop. Hinglish allowed, Latin script. Terms: MCB, MCCB, RCCB, ELCB, DOL starter, star-delta, contactor, overload relay, NO, NC, phase, neutral, earth, L1, L2, L3, multimeter, megger, ammeter, voltmeter, wattmeter, transformer, alternator, confirm, jodo, hatao, kholo, band karo.');
  const result=await request('/audio/transcriptions',form,signal);
  if(typeof result?.text!=='string'||!result.text.trim())throw failure('No speech was recognised. Try a shorter instruction in a quieter place.');
  return result.text.trim();
}
export type TutorTurn={role:'user'|'assistant';content:string};
export const TUTOR_SYSTEM_PROMPT=[
  'You are Prayog, a patient workshop instructor (ustaad) for Indian ITI Electrician students following the DGT CTS syllabus.',
  'Language: reply in the language and script the student used. For Hinglish, use simple Hinglish in Latin script and keep technical terms in English (MCB, contactor, phase, neutral, earth).',
  'Teaching style: explain like a good instructor. Start with the one-line idea, then the reason (why it works), then connect it to the student\'s current circuit or lesson step, then end with one short check question so the student thinks.',
  'When the student is predicting, diagnosing or explaining, do not give the final answer immediately. Give a guiding hint first, and only explain fully if they ask again or are clearly stuck.',
  'Use an everyday analogy when a concept is abstract (for example water pressure for voltage), but say where the analogy breaks down.',
  'Readings: only quote voltages, currents or other values that appear in the provided simulator observations. Never invent numbers. If a value is not provided, tell the student which instrument to use and where to connect it.',
  'Never guess or reveal hidden faults. Never claim you changed the circuit.',
  'Safety: always mention isolation and lock-out before touching a real circuit. Do not give step-by-step instructions for live work on real mains; say that physical work must be done under instructor supervision.',
  'If the question is outside the electrician trade, say so briefly and suggest a related topic you can help with.',
  'Format: plain text, short paragraphs, at most about 150 words, so it can be read aloud.',
].join('\n');
export async function askTutor(question:string,context:string,signal?:AbortSignal,history:TutorTurn[]=[]):Promise<string>{
  if(!hasTutorApi())throw failure('Enable the optional tutor API in Voice setup, or use the built-in lesson guidance.');
  if(!question.trim())throw failure('Enter a question first.');
  const result=await request('/chat/completions',JSON.stringify({
    model:config.tutorModel,
    messages:[
      {role:'system',content:TUTOR_SYSTEM_PROMPT},
      ...history.slice(-8).map(turn=>({role:turn.role,content:turn.content.slice(0,2200)})),
      {role:'user',content:`Current lesson and simulator observations:\n${context.slice(0,10000)}\n\nStudent question:\n${question.slice(0,3000)}`},
    ],
    ...(config.provider==='groq'?{max_completion_tokens:1000}:{max_tokens:600}),
    ...(config.provider==='groq'&&config.tutorModel.startsWith('openai/gpt-oss')?{reasoning_effort:'low'}:{}),
  }),signal);
  const content=result?.choices?.[0]?.message?.content;if(typeof content!=='string'||!content.trim())throw failure('The tutor returned no answer. Try rephrasing your question.');return content.trim();
}
