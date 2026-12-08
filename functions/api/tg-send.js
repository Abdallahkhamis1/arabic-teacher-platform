import {json,who} from './_lib.js';
import {tg,dbj} from './_tg.js';
export async function onRequestPost({request,env}){
  const u=await who(request,env);
  if(!u||u.role!=='admin')return json({message:'غير مسموح.'},403);
  let b={};try{b=await request.json()}catch(e){}
  const text=String(b.text||'').trim();
  if(text.length<2||text.length>1000)return json({message:'اكتب رسالة من حرفين إلى ١٠٠٠ حرف.'},400);
  let q='telegram_links?select=student_id,chat_id&verified_at=not.is.null&active=eq.true&chat_id=not.is.null';
  if(!b.all){const id=String(b.student_id||'');if(!/^[0-9a-f-]{36}$/.test(id))return json({message:'اختر طالبًا.'},400);q+='&student_id=eq.'+id}
  const ls=await dbj(env,q);
  if(!ls.length)return json({message:b.all?'لا يوجد طلاب مفعّلون لتليجرام.':'هذا الطالب لم يفعّل إشعارات تليجرام بعد.'},404);
  let ok=0;for(const l of ls){const r=await tg(env,'sendMessage',{chat_id:l.chat_id,text});if(r.ok)ok++}
  return json({ok:true,sent:ok,total:ls.length});
}
