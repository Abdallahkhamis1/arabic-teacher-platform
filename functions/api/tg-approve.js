import {json,who} from './_lib.js';
import {tg,db,dbj} from './_tg.js';
// موافقة المعلم اليدوية: op=approve (طلب مراجعة) أو op=unlock (فتح القفل لطالب بلا تليجرام)
export async function onRequestPost({request,env}){
  const u=await who(request,env);
  if(!u||u.role!=='admin')return json({message:'غير مسموح.'},403);
  let b={};try{b=await request.json()}catch(e){}
  const now=new Date().toISOString();
  if(b.op==='approve'){
    const id=parseInt(b.review_id,10);if(!id)return json({message:'طلب غير صالح.'},400);
    const rv=(await dbj(env,'telegram_reviews?select=*&id=eq.'+id))[0];
    if(!rv||!rv.chat_id)return json({message:'لا توجد بيانات محادثة لهذا الطلب. استخدم «فتح القفل يدويًا».'},404);
    const r=await db(env,'telegram_links?on_conflict=student_id',{method:'POST',headers:{Prefer:'resolution=merge-duplicates'},body:JSON.stringify({student_id:rv.student_id,chat_id:rv.chat_id,pending_chat_id:null,telegram_user_id:rv.telegram_user_id,telegram_phone:rv.telegram_phone,verified_at:now,active:true})});
    if(!r.ok)return json({message:'تعذّر الاعتماد، قد يكون حساب تليجرام مرتبطًا بطالب آخر.'},409);
    await db(env,'telegram_reviews?id=eq.'+id,{method:'PATCH',body:JSON.stringify({resolved:true})});
    await tg(env,'sendMessage',{chat_id:rv.chat_id,text:'وافق المدرس على طلبك، وتم تفعيل حسابك وإشعاراتك. يمكنك الآن دخول المنصة.',reply_markup:{remove_keyboard:true}});
    return json({ok:true});
  }
  if(b.op==='unlock'){
    const id=String(b.student_id||'');if(!/^[0-9a-f-]{36}$/.test(id))return json({message:'اختر طالبًا.'},400);
    const pr=(await dbj(env,'profiles?select=id&role=eq.student&id=eq.'+id))[0];if(!pr)return json({message:'الطالب غير موجود.'},404);
    const r=await db(env,'telegram_links?on_conflict=student_id',{method:'POST',headers:{Prefer:'resolution=merge-duplicates'},body:JSON.stringify({student_id:id,verified_at:now,active:true})});
    return r.ok?json({ok:true}):json({message:'تعذّر فتح القفل.'},400);
  }
  return json({message:'طلب غير مدعوم.'},400);
}
