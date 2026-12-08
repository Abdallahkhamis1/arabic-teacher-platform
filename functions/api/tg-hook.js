import {json} from './_lib.js';
import {tg,db,dbj,last10} from './_tg.js';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const say=(env,chat,text,extra={})=>tg(env,'sendMessage',{chat_id:chat,text,...extra});
export async function onRequestPost({request,env}){
  if(!env.TG_SECRET||request.headers.get('x-telegram-bot-api-secret-token')!==env.TG_SECRET)return json({error:'forbidden'},403);
  let u={};try{u=await request.json()}catch(e){}
  const m=u.message;if(!m||!m.chat||m.chat.type!=='private')return json({ok:true});
  const chat=m.chat.id;
  try{
    if(m.contact){
      const lk=(await dbj(env,'telegram_links?select=student_id&pending_chat_id=eq.'+chat))[0];
      if(!lk){await say(env,chat,'افتح الرابط من صفحة الطالب في المنصة أولًا ثم اضغط «ابدأ».');return json({ok:true})}
      if(!m.from||m.contact.user_id!==m.from.id){await say(env,chat,'يجب مشاركة رقم هاتفك أنت من الزر، لا رقم شخص آخر.');return json({ok:true})}
      const pr=(await dbj(env,'profiles?select=id,phone,full_name&role=eq.student&id=eq.'+lk.student_id))[0];
      if(!pr){await say(env,chat,'تعذّر العثور على حساب الطالب.');return json({ok:true})}
      const got=last10(m.contact.phone_number),reg=last10(pr.phone);
      let warn=false;
      if(reg&&reg!==got){
        const mode=((await dbj(env,'tg_settings?select=v&k=eq.mismatch'))[0]||{}).v==='allow'?'allow':'block';
        await db(env,'telegram_reviews',{method:'POST',body:JSON.stringify({student_id:pr.id,telegram_phone:got,registered_phone:reg,mode,chat_id:chat,telegram_user_id:m.from.id})});
        if(mode==='block'){
          await say(env,chat,'الرقم الذي شاركته لا يطابق الرقم المسجّل لك في المنصة، فلم يتم التفعيل. تم تسجيل طلب مراجعة لدى المدرس، وسيصلك إشعار هنا حين يوافق عليه.',{reply_markup:{remove_keyboard:true}});
          return json({ok:true});
        }
        warn=true;
      }
      if(!reg)await db(env,'profiles?id=eq.'+pr.id,{method:'PATCH',body:JSON.stringify({phone:'0'+got})});
      const r=await db(env,'telegram_links?student_id=eq.'+pr.id,{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({chat_id:chat,pending_chat_id:null,telegram_user_id:m.from.id,telegram_phone:got,verified_at:new Date().toISOString(),active:true})});
      if(!r.ok){await say(env,chat,'هذا الحساب في تليجرام مرتبط بطالب آخر. تواصل مع المدرس.',{reply_markup:{remove_keyboard:true}});return json({ok:true})}
      await say(env,chat,(warn?'تم تفعيل الإشعارات، لكن الرقم لا يطابق الرقم المسجّل لك، وقد نبّهنا المدرس لمراجعته. ':'تم تأكيد رقمك وتفعيل إشعارات المنصة. ')+'ستصلك هنا الحصص والاختبارات الجديدة والتذكيرات.',{reply_markup:{remove_keyboard:true}});
      return json({ok:true});
    }
    const t=String(m.text||'');
    if(t.startsWith('/start')){
      const id=t.split(/\s+/)[1]||'';
      const st=UUID.test(id)?(await dbj(env,'profiles?select=id,full_name&role=eq.student&id=eq.'+id.toLowerCase()))[0]:null;
      if(!st){await say(env,chat,'أهلًا بك في منصة أ/ عبد الله خميس. لتفعيل الإشعارات ادخل إلى صفحتك في المنصة واضغط زر «تأكيد رقم الهاتف وتفعيل إشعارات تليجرام».');return json({ok:true})}
      await db(env,'telegram_links?on_conflict=student_id',{method:'POST',headers:{Prefer:'resolution=merge-duplicates'},body:JSON.stringify({student_id:st.id,pending_chat_id:chat})});
      await say(env,chat,'أهلًا بك في منصة أ/ عبد الله خميس.\nلتأكيد رقمك وتفعيل الإشعارات اضغط الزر أدناه لمشاركة رقم هاتفك.',{reply_markup:{keyboard:[[{text:'📱 مشاركة رقم هاتفي للتأكيد',request_contact:true}]],resize_keyboard:true,one_time_keyboard:true}});
      return json({ok:true});
    }
    await say(env,chat,'هذا البوت يرسل إشعارات المنصة فقط. لتفعيله ادخل إلى صفحتك في المنصة واضغط زر التفعيل.');
  }catch(e){}
  return json({ok:true});
}
