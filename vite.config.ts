import {defineConfig,loadEnv,type Plugin} from 'vite';

// Mirrors api/groq.ts during `npm run dev` so the server-side Groq key works locally too.
function groqDevProxy(key:string|undefined):Plugin{
  return {name:'groq-dev-proxy',configureServer(server){server.middlewares.use('/api/groq',async(req,res)=>{
    const path=new URL(req.url||'','http://local').searchParams.get('path')||'';
    res.setHeader('Content-Type','application/json');
    if(path==='status'){res.end(JSON.stringify({groq:Boolean(key)}));return;}
    if(!key||req.method!=='POST'||!['chat/completions','audio/transcriptions'].includes(path)){res.statusCode=key?400:503;res.end(JSON.stringify({error:'Unavailable'}));return;}
    const chunks:Buffer[]=[];for await(const chunk of req)chunks.push(chunk as Buffer);
    const upstream=await fetch(`https://api.groq.com/openai/v1/${path}`,{method:'POST',headers:{Authorization:`Bearer ${key}`,...(req.headers['content-type']?{'Content-Type':req.headers['content-type']}:{})},body:Buffer.concat(chunks)});
    res.statusCode=upstream.status;res.end(Buffer.from(await upstream.arrayBuffer()));
  });}};
}

export default defineConfig(({mode})=>{
  const env=loadEnv(mode,process.cwd(),'');
  return {plugins:[groqDevProxy(env.GROQ_API_KEY)],server:{host:true,port:3000,strictPort:true,allowedHosts:true},build:{rollupOptions:{output:{manualChunks(id){if(id.includes('node_modules/three/'))return 'three';}}}}};
});
