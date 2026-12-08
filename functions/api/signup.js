import {json} from './_lib.js';

// تسجيل طالب جديد بنفسه: الحساب يتعمل «قيد المراجعة» لحد ما المدرس يفعّله.
const PH=/^01[0125][0-9]{8}$/;
const H=(env,extra)=>({apikey:env.SB_SERVICE,Authorization:'Bearer '+env.SB_SERVICE,'Content-Type':'application/json',...(extra||{})});
const digits=s=>String(s||'').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[^0-9]/g,'');
const get=(env,path)=>fetch(env.SB_URL+'/rest/v1/'+path,{headers:H(env)}).then(r=>r.json());
const SRV='تعذّر إنشاء الحساب الآن، حاول بعد قليل.';
const GOV=['القاهرة','الجيزة','الإسكندرية','القليوبية','الشرقية','الدقهلية','البحيرة','المنوفية','الغربية','كفر الشيخ','دمياط','بورسعيد','الإسماعيلية','السويس','شمال سيناء','جنوب سيناء','بني سويف','الفيوم','المنيا','أسيوط','سوهاج','قنا','الأقصر','أسوان','البحر الأحمر','الوادي الجديد','مطروح'];

export async function onRequestPost({request,env}){
  try{return await handle({request,env})}
  catch(e){return json({error:'server',message:SRV},500)}
}

async function handle({request,env}){
  if(!env.SB_SERVICE)return json({error:'server',message:SRV},500);
  let b={};try{b=await request.json()}catch(e){}
  const name=String(b.full_name||'').trim().replace(/\s+/g,' ').slice(0,60);
  const phone=digits(b.phone);
  const grade=Number(b.grade);
  const pw=String(b.password||'');
  const gov=String(b.governorate||'').trim();

  if(name.split(' ').filter(Boolean).length<2)return json({error:'name',message:'اكتب الاسم بالكامل، اسمين على الأقل.'},400);
  if(!PH.test(phone))return json({error:'phone',message:'اكتب رقم موبايل مصريًا صحيحًا يبدأ بـ ٠١.'},400);
  if(![1,2,3].includes(grade))return json({error:'grade',message:'اختر الصف الدراسي.'},400);
  if(!GOV.includes(gov))return json({error:'governorate',message:'اختر المحافظة من القائمة.'},400);
  if(pw.length<8)return json({error:'password',message:'كلمة المرور ٨ أحرف على الأقل.'},400);
  if(pw.length>72)return json({error:'password',message:'كلمة المرور طويلة جدًا.'},400);

  const ex=await get(env,'profiles?select=id,role&phone=eq.'+phone);
  if(Array.isArray(ex)&&ex.length)return json({error:'taken',message:'الرقم ده مسجّل بالفعل. جرّب الدخول، أو تواصل مع المدرس لو مش متأكد.'},409);

  // حد بسيط ضد التسجيل الآلي: ٢٠ حساب كل ١٠ دقايق كحد أقصى للمنصة كلها
  const since=new Date(Date.now()-10*60*1000).toISOString();
  const recent=await get(env,'profiles?select=id&role=eq.student&created_at=gte.'+encodeURIComponent(since));
  if(Array.isArray(recent)&&recent.length>=20)return json({error:'busy',message:'التسجيل مزدحم دلوقتي، جرّب بعد شوية.'},429);

  const email=phone+'@students.local';
  const r=await fetch(env.SB_URL+'/auth/v1/admin/users',{method:'POST',headers:H(env),body:JSON.stringify({email,email_confirm:true,password:pw,user_metadata:{full_name:name,phone,role:'student',grade:String(grade),governorate:gov}})});
  if(!r.ok)return json({error:'taken',message:'الرقم ده مسجّل بالفعل. جرّب الدخول.'},409);
  const u=await r.json();

  await fetch(env.SB_URL+'/rest/v1/profiles?id=eq.'+u.id,{method:'PATCH',headers:H(env,{Prefer:'return=minimal'}),body:JSON.stringify({pending:true})});

  const t=await fetch(env.SB_URL+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:env.SB_ANON,'Content-Type':'application/json'},body:JSON.stringify({email,password:pw})});
  const s=await t.json();
  if(s&&s.access_token){
    try{
      const sid=(()=>{try{const p=s.access_token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');return JSON.parse(atob(p)).session_id}catch(e){return null}})();
      if(sid)await fetch(env.SB_URL+'/rest/v1/active_session?on_conflict=user_id',{method:'POST',headers:H(env,{Prefer:'resolution=merge-duplicates,return=minimal'}),body:JSON.stringify({user_id:u.id,session_id:sid,updated_at:new Date().toISOString()})});
    }catch(e){}
    return json({ok:true,pending:true,role:'student',access_token:s.access_token,refresh_token:s.refresh_token});
  }
  return json({ok:true,pending:true,role:'student'});
}
