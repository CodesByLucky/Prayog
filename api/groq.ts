// Vercel Edge Function: keeps GROQ_API_KEY on the server so students never paste a key.
export const config={runtime:'edge'};

declare const process:{env:Record<string,string|undefined>};

const ALLOWED=new Set(['chat/completions','audio/transcriptions']);
const MAX_BYTES=24*1024*1024;

export default async function handler(request:Request):Promise<Response>{
  const key=process.env.GROQ_API_KEY;
  const path=new URL(request.url).searchParams.get('path')||'';
  if(path==='status')return Response.json({groq:Boolean(key)});
  if(!key)return Response.json({error:'GROQ_API_KEY is not configured on the server.'},{status:503});
  if(request.method!=='POST'||!ALLOWED.has(path))return Response.json({error:'Unsupported request.'},{status:400});
  const body=await request.arrayBuffer();
  if(body.byteLength>MAX_BYTES)return Response.json({error:'Request too large.'},{status:413});
  const headers:Record<string,string>={Authorization:`Bearer ${key}`};
  const type=request.headers.get('content-type');
  if(type)headers['Content-Type']=type;
  const upstream=await fetch(`https://api.groq.com/openai/v1/${path}`,{method:'POST',headers,body});
  return new Response(upstream.body,{status:upstream.status,headers:{'Content-Type':upstream.headers.get('content-type')||'application/json','Cache-Control':'no-store'}});
}
