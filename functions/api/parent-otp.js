import {json} from './_lib.js';

/* بوابة ولي الأمر: تحقق حقيقي برقم ولي الأمر قبل عرض أي بيانات.
   - البحث عن الطلاب من السيرفر بمفتاح الخدمة فقط.
   - الرمز ٦ أرقام، يُخزَّن مُشفَّرًا (SHA-256)، صلاحيته ١٠ دقائق، ٥ محاولات كحد أقصى، و٥ طلبات في الساعة.
   - الإرسال عبر قناة قابلة للتهيئة: SMS_API_URL + SMS_API_KEY (أي مزوّد رسائل).
     لو مش متظبطة، السيرفر بيرد بوضوح إن التحقق غير مفعّل ولا يعرض أي بيانات. */

const PH=/^01[0125][0-9]{8}$/;
const H=(env,extra)=>({apikey:env.SB_SERVICE,Authorization:'Bearer '+env.SB_SERVICE,'Content-Type':'application/json',...(extra||{})});
const digits=s=>String(s||'').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[^0-9]/g,'');
function norm(s){
  let v=digits(s);
  if(v.startsWith('0020'))v=v.slice(4);
  else if(v.startsWith('20')&&v.length===12)v='0'+v.slice(2);
  else if(v.startsWith('1')&&v.length===10)v='0'+v;
  return v;
}
const get=(env,path)=>fetch(env.SB_URL+'/rest/v1/'+path,{headers:H(env)}).then(r=>r.json());
const post=(env,path,body,prefer)=>fetch(env.SB_URL+'/rest/v1/'+path,{method:'POST',headers:H(env,prefer?{Prefer:prefer}:{}),body:JSON.stringify(body)});
const patch=(env,path,body)=>fetch(env.SB_URL+'/rest/v1/'+path,{method:'PATCH',headers:H(env,{Prefer:'return=minimal'}),body:JSON.stringify(body)});
async function sha(v){const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v));return [...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,'0')).join('')}
const jwtSid=t=>{try{const b=t.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');return JSON.parse(atob(b)).session_id}catch(e){return null}};
const jwtSub=t=>{try{const b=t.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');return JSON.parse(atob(b)).sub}catch(e){return null}};
async function claim(env,tok){const sid=jwtSid(tok),uid=jwtSub(tok);if(!sid||!uid)return;
  await fetch(env.SB_URL+'/rest/v1/active_session?on_conflict=user_id',{method:'POST',headers:H(env,{Prefer:'resolution=merge-duplicates,return=minimal'}),body:JSON.stringify({user_id:uid,session_id:sid,updated_at:new Date().toISOString()})})}
async function emailOf(env,id){const r=await fetch(env.SB_URL+'/auth/v1/admin/users/'+id,{headers:H(env)});if(!r.ok)return null;return (await r.json()).email}

/* إرسال الرمز: مزوّد رسائل عام عبر متغيرات البيئة */
async function sendCode(env,phone,code){
  if(!(env.SMS_API_URL&&env.SMS_API_KEY))return {ok:false,reason:'unconfigured'};
  const text=(env.SMS_BODY_TEMPLATE||'رمز الدخول إلى بوابة ولي الأمر: {code} — صالح ١٠ دقائق. لا تشاركه مع أحد.').replace('{code}',code);
  try{
    const r=await fetch(env.SMS_API_URL,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+env.SMS_API_KEY},body:JSON.stringify({to:phone,message:text,text,body:text})});
    if(!r.ok)return {ok:false,reason:'provider'};
    return {ok:true};
  }catch(e){return {ok:false,reason:'network'}}
}

/* جلسة ولي الأمر بعد التحقق: نفس آلية الدخول الحالية */
async function parentSession(env,phone,kids){
  const prs=await get(env,'profiles?select=id,blocked,email&role=eq.parent&phone=eq.'+phone+'&limit=1');
  let pr=Array.isArray(prs)?prs[0]:null,email;
  if(pr){if(pr.blocked)return {error:'blocked'};email=pr.email||await emailOf(env,pr.id)}
  else{
    email=phone+'@students.local';
    const first=String((kids[0]&&kids[0].full_name)||'').trim().split(/\s+/)[0]||'';
    const r=await fetch(env.SB_URL+'/auth/v1/admin/users',{method:'POST',headers:H(env),body:JSON.stringify({email,email_confirm:true,password:crypto.randomUUID()+crypto.randomUUID(),user_metadata:{full_name:('ولي أمر '+first).trim(),phone,role:'parent'}})});
    if(!r.ok){const p2=await get(env,'profiles?select=id&phone=eq.'+phone+'&role=eq.parent');if(!p2||!p2[0])return {error:'server'};email=await emailOf(env,p2[0].id)}
  }
  if(!email)return {error:'server'};
  const g=await fetch(env.SB_URL+'/auth/v1/admin/generate_link',{method:'POST',headers:H(env),body:JSON.stringify({type:'magiclink',email})});
  const gj=await g.json();const th=gj.hashed_token||(gj.properties&&gj.properties.hashed_token);
  if(!th)return {error:'server'};
  const v=await fetch(env.SB_URL+'/auth/v1/verify',{method:'POST',headers:{apikey:env.SB_ANON,'Content-Type':'application/json'},body:JSON.stringify({type:'magiclink',token_hash:th})});
  const s=await v.json();if(!s.access_token)return {error:'server'};
  await claim(env,s.access_token);
  return {access_token:s.access_token,refresh_token:s.refresh_token};
}

export async function onRequestPost({request,env}){
  let b={};try{b=await request.json()}catch(e){}
  const phone=norm(b.phone);
  if(!PH.test(phone))return json({error:'bad_phone',message:'اكتب رقم موبايل مصريًا صحيحًا مثل 01012345678.'},400);
  if(!env.SB_SERVICE||!env.SB_URL)return json({error:'server',message:'تعذّر الاتصال الآن، حاول بعد قليل.'},500);

  if(b.op==='request'){
    const kids=await get(env,'profiles?select=id,full_name&role=eq.student&guardian_phone=eq.'+phone+'&limit=5');
    if(!Array.isArray(kids)||!kids.length)return json({error:'unregistered',message:'هذا الرقم غير مسجّل كرقم ولي أمر لأي طالب. اطلب من ابنك إضافته في الإعدادات، أو تواصل مع المدرس.'},404);
    try{await fetch(env.SB_URL+'/rest/v1/rpc/parent_otp_cleanup',{method:'POST',headers:H(env),body:'{}'})}catch(e){}
    const since=new Date(Date.now()-3600e3).toISOString();
    const recent=await get(env,'parent_otp?select=id&phone=eq.'+phone+'&created_at=gte.'+since);
    if(Array.isArray(recent)&&recent.length>=5)return json({error:'too_many',message:'طلبت رموزًا كثيرة. حاول بعد ساعة.'},429);
    if(!(env.SMS_API_URL&&env.SMS_API_KEY)){
      return json({ok:false,verification:'unavailable',children:kids.length,
        message:'التحقق بالرسائل غير مفعّل على المنصة بعد، فلا يمكن عرض بيانات الطالب بالرقم وحده. تواصل مع المدرس لتفعيل قناة الرسائل.'});
    }
    const code=String(Math.floor(100000+Math.random()*900000));
    const ins=await post(env,'parent_otp',{phone,code_hash:await sha(phone+':'+code),expires_at:new Date(Date.now()+600e3).toISOString()},'return=minimal');
    if(!ins.ok)return json({error:'server',message:'تعذّر إنشاء رمز التحقق الآن، حاول بعد قليل.'},500);
    const sent=await sendCode(env,phone,code);
    if(!sent.ok){
      try{await fetch(env.SB_URL+'/rest/v1/parent_otp?phone=eq.'+phone+'&used=eq.false',{method:'PATCH',headers:H(env,{Prefer:'return=minimal'}),body:JSON.stringify({used:true})})}catch(e){}
      return json({ok:false,verification:'unavailable',children:kids.length,
        message:'تعذّر إرسال رمز التحقق الآن. حاول بعد قليل، أو تواصل مع المدرس.'},502);
    }
    return json({ok:true,verification:'sent',children:kids.length,message:'بعتنالك رمز تحقق على الرقم. اكتبه تحت.'});
  }

  if(b.op==='verify'){
    const code=digits(b.code);
    if(code.length!==6)return json({error:'bad_code',message:'رمز التحقق ٦ أرقام.'},400);
    const rows=await get(env,'parent_otp?select=id,code_hash,attempts,expires_at&phone=eq.'+phone+'&used=eq.false&order=created_at.desc&limit=1');
    const row=Array.isArray(rows)?rows[0]:null;
    if(!row)return json({error:'no_code',message:'لا يوجد رمز فعّال. اطلب رمزًا جديدًا.'},400);
    if(new Date(row.expires_at).getTime()<Date.now())return json({error:'expired',message:'انتهت صلاحية الرمز. اطلب رمزًا جديدًا.'},400);
    if(+row.attempts>=5)return json({error:'locked',message:'محاولات كثيرة على الرمز. اطلب رمزًا جديدًا.'},429);
    if(await sha(phone+':'+code)!==row.code_hash){
      await patch(env,'parent_otp?id=eq.'+row.id,{attempts:+row.attempts+1});
      return json({error:'wrong_code',message:'الرمز غير صحيح.'},401);
    }
    await patch(env,'parent_otp?id=eq.'+row.id,{used:true});
    const kids=await get(env,'profiles?select=id,full_name&role=eq.student&guardian_phone=eq.'+phone+'&limit=5');
    if(!Array.isArray(kids)||!kids.length)return json({error:'unregistered',message:'الرقم غير مرتبط بأي طالب الآن.'},404);
    const s=await parentSession(env,phone,kids);
    if(s.error==='blocked')return json({error:'blocked',message:'حساب ولي الأمر موقوف. تواصل مع المدرس.'},403);
    if(s.error)return json({error:'server',message:'تعذّر فتح البوابة الآن، حاول بعد قليل.'},500);
    return json({ok:true,access_token:s.access_token,refresh_token:s.refresh_token,role:'parent'});
  }

  return json({error:'bad_op',message:'طلب غير معروف.'},400);
}

/* حالة التحقق: تستخدمها الصفحة لتوضيح الوضع قبل إدخال الرقم */
export async function onRequestGet({env}){
  const on=!!(env.SMS_API_URL&&env.SMS_API_KEY);
  return json({verification:on?'available':'unavailable'});
}
