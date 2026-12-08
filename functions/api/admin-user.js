import {json,who} from './_lib.js';
const PH=/^01[0125][0-9]{8}$/;
const H=env=>({apikey:env.SB_SERVICE,Authorization:'Bearer '+env.SB_SERVICE,'Content-Type':'application/json'});
export async function onRequestPost({request,env}){
  const u=await who(request,env);
  if(!u||u.role!=='admin')return json({error:'forbidden',message:'غير مسموح.'},403);
  let b={};try{b=await request.json()}catch(e){}
  if(b.op==='search'){
    const q=String(b.q||'').trim().replace(/[٪]/g,'').slice(0,40);
    const g=Number(b.grade||0);
    let path='profiles?select=id,full_name,phone,grade,blocked,pending,created_at&role=eq.student&limit=60';
    if(g>=1&&g<=3)path+='&grade=eq.'+g;
    if(q){
      const safe=q.replace(/[%,()]/g,' ').trim();
      path+='&or=(full_name.ilike.*'+encodeURIComponent(safe)+'*,phone.ilike.*'+encodeURIComponent(safe)+'*)';
    }
    const rows=await fetch(env.SB_URL+'/rest/v1/'+path+'&order=created_at.desc',{headers:H(env)}).then(r=>r.json());
    if(!Array.isArray(rows))return json({error:'server',message:'تعذّر البحث.'},500);
    return json({ok:true,ids:rows.map(x=>x.id),rows});
  }
  if(b.op==='approve'){
    const id=String(b.id||'');if(!/^[0-9a-f-]{36}$/.test(id))return json({message:'طلب غير صحيح.'},400);
    const pr=(await fetch(env.SB_URL+'/rest/v1/profiles?select=role,pending&id=eq.'+id,{headers:H(env)}).then(r=>r.json()))[0];
    if(!pr||pr.role!=='student')return json({message:'الحساب غير موجود.'},404);
    const u=await fetch(env.SB_URL+'/rest/v1/profiles?id=eq.'+id,{method:'PATCH',headers:H(env,{Prefer:'return=minimal'}),body:JSON.stringify({pending:false})});
    return u.ok?json({ok:true}):json({message:'تعذّر التفعيل.'},400);
  }
  if(b.op==='delete'){
    const id=String(b.id||'');if(!/^[0-9a-f-]{36}$/.test(id)||id===u.id)return json({message:'غير مسموح.'},400);
    const pr=(await fetch(env.SB_URL+'/rest/v1/profiles?select=role&id=eq.'+id,{headers:H(env)}).then(r=>r.json()))[0];
    if(!pr||pr.role==='admin')return json({message:'لا يمكن حذف حساب المعلم.'},400);
    const d=await fetch(env.SB_URL+'/auth/v1/admin/users/'+id,{method:'DELETE',headers:H(env)});
    return d.ok?json({ok:true}):json({message:'تعذّر الحذف.'},400);
  }
  const name=String(b.full_name||'').trim().replace(/\s+/g,' ');
  const phone=String(b.phone||'').trim(),gp=String(b.guardian_phone||'').trim(),pw=String(b.password||'');
  if(name.split(' ').length<2)return json({message:'اكتب اسم الطالب.'},400);
  if(!PH.test(phone))return json({message:'رقم موبايل الطالب غير صحيح.'},400);
  if(gp&&!PH.test(gp))return json({message:'رقم ولي الأمر غير صحيح.'},400);
  if(pw.length<8)return json({message:'كلمة المرور 8 أحرف على الأقل.'},400);
  const ex=await fetch(env.SB_URL+'/rest/v1/profiles?select=id&phone=eq.'+phone+'&role=neq.parent',{headers:H(env)}).then(r=>r.json());
  if(ex.length)return json({message:'هذا الرقم مسجّل بالفعل.'},409);
  const meta={full_name:name,phone,role:'student'};
  if(gp)meta.guardian_phone=gp;if(b.governorate)meta.governorate=String(b.governorate);if(b.grade)meta.grade=String(b.grade);
  const r=await fetch(env.SB_URL+'/auth/v1/admin/users',{method:'POST',headers:H(env),body:JSON.stringify({email:phone+'@students.local',email_confirm:true,password:pw,user_metadata:meta})});
  if(!r.ok)return json({message:'تعذّر إنشاء الحساب، قد يكون الرقم مستخدمًا.'},400);
  return json({ok:true});
}
