// Vercel Edge Function: exchanges the org-level WISPR_API_KEY for a short-lived client token,
// so the browser can stream audio straight to Wispr without ever seeing the real key.
export const config={runtime:'edge'};

declare const process:{env:Record<string,string|undefined>};

const TOKEN_URL='https://platform-api.wisprflow.ai/api/v1/dash/generate_access_token';
const TOKEN_SECONDS=600;

export default async function handler(request:Request):Promise<Response>{
  const key=process.env.WISPR_API_KEY;
  if(request.method==='GET')return Response.json({wispr:Boolean(key)});
  if(request.method!=='POST')return Response.json({error:'Method not allowed'},{status:405});
  if(!key)return Response.json({error:'WISPR_API_KEY is not configured on the server.'},{status:503});
  const upstream=await fetch(TOKEN_URL,{method:'POST',headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body:JSON.stringify({client_id:`prayog-${crypto.randomUUID()}`,duration_secs:TOKEN_SECONDS})});
  if(!upstream.ok)return Response.json({error:'Wispr token request failed.'},{status:502});
  const data=await upstream.json() as {access_token?:string;expires_in?:number};
  if(!data.access_token)return Response.json({error:'Wispr returned no token.'},{status:502});
  return Response.json({access_token:data.access_token,expires_in:data.expires_in??TOKEN_SECONDS},{headers:{'Cache-Control':'no-store'}});
}
