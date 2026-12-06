export const MODEL='@cf/openai/gpt-oss-120b';
export const json=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}});
export async function who(request,env){
  const t=(request.headers.get('Authorization')||'').replace(/^Bearer /,'');
  if(!t)return null;
  const r=await fetch(env.SB_URL+'/auth/v1/user',{headers:{Authorization:'Bearer '+t,apikey:env.SB_ANON}});
  if(!r.ok)return null;const u=await r.json();
  const p=await fetch(env.SB_URL+'/rest/v1/profiles?select=blocked,role&id=eq.'+u.id,{headers:{Authorization:'Bearer '+t,apikey:env.SB_ANON}});
  const pr=(await p.json())[0];if(!pr||pr.blocked)return null;
  return {id:u.id,token:t,role:pr.role};
}
export const rest=(env,u,path)=>fetch(env.SB_URL+'/rest/v1/'+path,{headers:{Authorization:'Bearer '+u.token,apikey:env.SB_ANON}}).then(r=>r.json());
export const rpc=(env,name,args)=>fetch(env.SB_URL+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:env.SB_ANON,'Content-Type':'application/json'},body:JSON.stringify({p_secret:env.FN_SECRET,...args})}).then(async r=>({ok:r.ok,data:await r.json().catch(()=>null)}));
export async function ai(env,messages,max=700){
  const r=await env.AI.run(MODEL,{messages,max_tokens:max,temperature:0.1});
  if(typeof r.response==='string')return r.response;
  const m=r.choices&&r.choices[0]&&r.choices[0].message;return (m&&m.content)||'';
}
export const norm=s=>String(s||'').replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[إأآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[؟?!.,،:؛"'()]/g,' ').replace(/\s+/g,' ').trim().toLowerCase();
