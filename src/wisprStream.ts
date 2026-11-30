// Wispr Flow Voice Interface API: client-auth WebSocket streaming of 16 kHz mono int16 PCM.
const WS_URL='wss://platform-api.wisprflow.ai/api/v1/dash/client_ws';
const RATE=16000;
const PACKET_SAMPLES=RATE; // 1-second packets; Wispr requires equal packet durations.
const DICTIONARY=['MCB','RCCB','RCBO','ELCB','DOL','star-delta','contactor','overload relay','L1','L2','L3','neutral','earthing','megger','insulation resistance','VFD','PLC','MPPT','SPD','HRC fuse','busbar','DB','ITI','NCVT','jodo','hatao','chalu','band'];

export class WisprError extends Error{}

let available:boolean|null=null;
export async function detectServerWispr(){
  try{const r=await fetch('/api/wispr-token',{credentials:'omit'});available=r.ok&&(await r.json())?.wispr===true;}catch{available=false;}
  return available;
}
export function hasServerWispr(){return available===true;}

function toBase64(bytes:Uint8Array){let s='';for(let i=0;i<bytes.length;i+=0x8000)s+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return btoa(s);}

function downsample(input:Float32Array,from:number){
  if(from===RATE)return input;
  const ratio=from/RATE,out=new Float32Array(Math.floor(input.length/ratio));
  for(let i=0;i<out.length;i++){const start=Math.floor(i*ratio),end=Math.min(input.length,Math.floor((i+1)*ratio));let sum=0;for(let j=start;j<end;j++)sum+=input[j];out[i]=sum/Math.max(1,end-start);}
  return out;
}

function encodePacket(samples:Float32Array){
  const pcm=new Int16Array(samples.length);let energy=0;
  for(let i=0;i<samples.length;i++){const s=Math.max(-1,Math.min(1,samples[i]));pcm[i]=s<0?s*32768:s*32767;energy+=s*s;}
  return {audio:toBase64(new Uint8Array(pcm.buffer)),volume:Math.sqrt(energy/Math.max(1,samples.length))};
}

export interface WisprSession{stop:()=>Promise<string>;cancel:()=>void;}

export async function startWisprStream(language:'en-IN'|'hi-IN',onPartial:(text:string)=>void,signal?:AbortSignal):Promise<WisprSession>{
  const tokenResponse=await fetch('/api/wispr-token',{method:'POST',credentials:'omit',signal});
  if(!tokenResponse.ok)throw new WisprError(tokenResponse.status===503?'Wispr API is not configured on the server. Add WISPR_API_KEY in Vercel.':'Could not get a Wispr token. Try again.');
  const {access_token:token}=await tokenResponse.json() as {access_token:string};

  const media=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true}});
  const ctx=new AudioContext();
  const source=ctx.createMediaStreamSource(media);
  // ScriptProcessor is deprecated but needs no separate worklet file and works in every browser Prayog targets.
  const processor=ctx.createScriptProcessor(4096,1,1);
  const ws=new WebSocket(`${WS_URL}?client_key=${encodeURIComponent(`Bearer ${token}`)}`);

  let pending=new Float32Array(0),position=0,authed=false,closed=false,latest='';
  const queue:{audio:string;volume:number}[]=[];
  let finish:((text:string)=>void)|null=null,fail:((e:Error)=>void)|null=null;

  function send(packet:{audio:string;volume:number}){
    ws.send(JSON.stringify({type:'append',position,audio_packets:{packets:[packet.audio],volumes:[packet.volume],packet_duration:PACKET_SAMPLES/RATE,audio_encoding:'wav',byte_encoding:'base64'}}));
    position++;
  }
  function push(samples:Float32Array){const packet=encodePacket(samples);if(authed&&ws.readyState===WebSocket.OPEN)send(packet);else queue.push(packet);}
  function teardown(){processor.disconnect();source.disconnect();media.getTracks().forEach(t=>t.stop());void ctx.close();}

  processor.onaudioprocess=e=>{
    if(closed)return;
    const chunk=downsample(e.inputBuffer.getChannelData(0),ctx.sampleRate);
    const merged=new Float32Array(pending.length+chunk.length);merged.set(pending);merged.set(chunk,pending.length);
    let offset=0;while(merged.length-offset>=PACKET_SAMPLES){push(merged.subarray(offset,offset+PACKET_SAMPLES));offset+=PACKET_SAMPLES;}
    pending=merged.slice(offset);
  };
  source.connect(processor);processor.connect(ctx.destination);

  ws.onopen=()=>ws.send(JSON.stringify({type:'auth',access_token:token,language:[language.slice(0,2)],context:{app:{name:'Prayog electrician tutor',type:'ai'},dictionary_context:DICTIONARY,textbox_contents:{before_text:'',selected_text:'',after_text:''},screenshot:null,content_text:null,content_html:null,conversation:null}}));
  ws.onmessage=event=>{
    let message:{status?:string;final?:boolean;body?:{text?:string};error?:string};
    try{message=JSON.parse(event.data);}catch{return;}
    if(message.status==='auth'){authed=true;while(queue.length)send(queue.shift()!);return;}
    if(message.status==='text'&&message.body?.text){latest=message.body.text;onPartial(latest);if(message.final)finish?.(latest);return;}
    if(message.status==='error'||message.error)fail?.(new WisprError(message.error||'Wispr transcription failed.'));
  };
  ws.onerror=()=>fail?.(new WisprError('Wispr connection failed. Check your network and try again.'));
  ws.onclose=()=>{if(latest)finish?.(latest);else fail?.(new WisprError('Wispr closed the connection before returning text.'));};

  return {
    stop:()=>new Promise<string>((resolve,reject)=>{
      closed=true;teardown();
      if(pending.length){const padded=new Float32Array(PACKET_SAMPLES);padded.set(pending.subarray(0,PACKET_SAMPLES));push(padded);pending=new Float32Array(0);}
      const timeout=setTimeout(()=>{latest?resolve(latest):reject(new WisprError('Wispr took too long to respond.'));ws.close();},15000);
      finish=text=>{clearTimeout(timeout);finish=fail=null;resolve(text.trim());if(ws.readyState===WebSocket.OPEN)ws.close();};
      fail=e=>{clearTimeout(timeout);finish=fail=null;reject(e);};
      const commit=()=>ws.send(JSON.stringify({type:'commit',total_packets:position+queue.length}));
      if(authed&&ws.readyState===WebSocket.OPEN)commit();
      else{const wait=setInterval(()=>{if(authed&&ws.readyState===WebSocket.OPEN){clearInterval(wait);commit();}else if(ws.readyState>=WebSocket.CLOSING)clearInterval(wait);},100);}
    }),
    cancel:()=>{closed=true;finish=fail=null;teardown();ws.close();},
  };
}
