import {json} from './_lib.js';
const PH=/^01[0125][0-9]{8}$/;
const H=(env,extra)=>({apikey:env.SB_SERVICE,Authorization:'Bearer '+env.SB_SERVICE,'Content-Type':'application/json',...(extra||{})});
const get=(env,path)=>fetch(env.SB_URL+'/rest/v1/'+path,{headers:H(env)}).then(r=>r.json());
const digits=s=>String(s||'').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[^0-9]/g,'');
const NO={error:'unregistered',message:'الرقم غير مسجّل، تواصل مع المدرس.'};
const jwtSid=t=>{try{const b=t.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');return JSON.parse(atob(b)).session_id}catch(e){return null}};
const jwtSub=t=>{try{const b=t.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');return JSON.parse(atob(b)).sub}catch(e){return null}};
async function claim(env,tok){const sid=jwtSid(tok),uid=jwtSub(tok);if(!sid||!uid)return;
  await fetch(env.SB_URL+'/rest/v1/active_session?on_conflict=user_id',{method:'POST',headers:H(env,{Prefer:'resolution=merge-duplicates,return=minimal'}),body:JSON.stringify({user_id:uid,session_id:sid,updated_at:new Date().toISOString()})})}
async function emailOf(env,id){const r=await fetch(env.SB_URL+'/auth/v1/admin/users/'+id,{headers:H(env)});if(!r.ok)return null;return (await r.json()).email}
export async function onRequestPost({request,env}){
  let b={};try{b=await request.json()}catch(e){}
  const phone=digits(b.phone);
  if(!PH.test(phone))return json({error:'bad_phone',message:'اكتب رقم موبايل مصريًا صحيحًا مثل 01012345678.'},400);
  if(!env.SB_SERVICE)return json({error:'server',message:'تعذّر الدخول الآن، حاول بعد قليل.'},500);
  if(b.role==='parent'){
    const [kids,prs]=await Promise.all([get(env,'profiles?select=id,full_name&role=eq.student&guardian_phone=eq.'+phone+'&limit=1'),get(env,'profiles?select=id,blocked,email&role=eq.parent&phone=eq.'+phone+'&limit=1')]);
    if(!Array.isArray(kids)||!kids.length)return json(NO,404);
    let pr=prs[0];
    let email;
    if(pr){if(pr.blocked)return json({error:'blocked',message:'هذا الحساب موقوف، تواصل مع المدرس.'},403);email=pr.email||await emailOf(env,pr.id)}
    else{
      email=phone+'@students.local';
      const first=String(kids[0].full_name||'').trim().split(/\s+/)[0]||'';
      const r=await fetch(env.SB_URL+'/auth/v1/admin/users',{method:'POST',headers:H(env),body:JSON.stringify({email,email_confirm:true,password:crypto.randomUUID()+crypto.randomUUID(),user_metadata:{full_name:('ولي أمر '+first).trim(),phone,role:'parent'}})});
      if(!r.ok){pr=(await get(env,'profiles?select=id&phone=eq.'+phone+'&role=eq.parent'))[0];if(!pr)return json({error:'server',message:'تعذّر الدخول الآن، حاول بعد قليل.'},500);email=await emailOf(env,pr.id)}
    }
    if(!email)return json({error:'server',message:'تعذّر الدخول الآن، حاول بعد قليل.'},500);
    const g=await fetch(env.SB_URL+'/auth/v1/admin/generate_link',{method:'POST',headers:H(env),body:JSON.stringify({type:'magiclink',email})});
    const gj=await g.json();const th=gj.hashed_token||(gj.properties&&gj.properties.hashed_token);
    if(!th)return json({error:'server',message:'تعذّر الدخول الآن، حاول بعد قليل.'},500);
    const v=await fetch(env.SB_URL+'/auth/v1/verify',{method:'POST',headers:{apikey:env.SB_ANON,'Content-Type':'application/json'},body:JSON.stringify({type:'magiclink',token_hash:th})});
    const s=await v.json();if(!s.access_token)return json({error:'server',message:'تعذّر الدخول الآن، حاول بعد قليل.'},500);
    await claim(env,s.access_token);
    return json({access_token:s.access_token,refresh_token:s.refresh_token,role:'parent'});
  }
  const pr=(await get(env,'profiles?select=id,role,blocked,email&phone=eq.'+phone+'&role=neq.parent&limit=1'))[0];
  if(!pr)return json(NO,404);
  if(pr.blocked)return json({error:'blocked',message:'هذا الحساب موقوف، تواصل مع المدرس.'},403);
  const email=pr.email||await emailOf(env,pr.id);
  if(!email)return json(NO,404);
  const t=await fetch(env.SB_URL+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:env.SB_ANON,'Content-Type':'application/json'},body:JSON.stringify({email,password:String(b.password||'')})});
  const s=await t.json();
  if(!s.access_token)return json({error:'wrong_password',message:'كلمة المرور غير صحيحة.'},401);
  if(pr.role!=='admin')await claim(env,s.access_token);
  return json({access_token:s.access_token,refresh_token:s.refresh_token,role:pr.role});
}
