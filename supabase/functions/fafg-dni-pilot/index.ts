const ORIGIN='https://fafg-rn.github.io';
const REDIRECT=ORIGIN+'/rn-fafg/app.html';
const CORS={'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'content-type, apikey','Vary':'Origin','Cache-Control':'no-store'};
const out=(status,data)=>new Response(JSON.stringify(data),{status,headers:{...CORS,'Content-Type':'application/json; charset=utf-8'}});
function key(name,legacy){const value=Deno.env.get(name);if(value){try{const parsed=JSON.parse(value);if(parsed?.default)return parsed.default;}catch{}}return Deno.env.get(legacy)||'';}
Deno.serve(async (req)=>{
  if(req.headers.get('origin')!==ORIGIN)return out(403,{ok:false});
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:CORS});
  if(req.method!=='POST')return out(405,{ok:false});
  let body;try{const raw=await req.text();if(raw.length>512)return out(400,{ok:false});body=JSON.parse(raw);}catch{return out(400,{ok:false});}
  if(typeof body?.token!=='string'||typeof body?.dni!=='string'||!(/^[0-9a-f]{64}$/).test(body.token)||!(/^[0-9]{7,8}$/).test(body.dni))return out(400,{ok:false});
  try{
    const url=Deno.env.get('SUPABASE_URL')||'';
    const service=key('SUPABASE_SECRET_KEYS','SUPABASE_SERVICE_ROLE_KEY');
    const anon=key('SUPABASE_PUBLISHABLE_KEYS','SUPABASE_ANON_KEY');
    if(!url||!service||!anon)return out(503,{ok:false});
    const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(body.token)))].map(x=>x.toString(16).padStart(2,'0')).join('');
    const rpc=await fetch(url+'/rest/v1/rpc/fafg_dni_pilot_mail',{method:'POST',headers:{apikey:service,'Content-Type':'application/json',...(service.startsWith('ey')?{Authorization:'Bearer '+service}:{})},body:JSON.stringify({p_hash:hash,p_dni:body.dni}),signal:AbortSignal.timeout(6000)});
    if(!rpc.ok)return out(503,{ok:false});
    const email=await rpc.json();
    if(typeof email!=='string'||!email)return out(200,{ok:true});
    const otp=await fetch(url+'/auth/v1/otp?redirect_to='+encodeURIComponent(REDIRECT),{method:'POST',headers:{apikey:anon,'Content-Type':'application/json'},body:JSON.stringify({email,create_user:false}),signal:AbortSignal.timeout(6000)});
    return otp.ok?out(200,{ok:true}):out(503,{ok:false});
  }catch{return out(503,{ok:false});}
});