import {json,who} from './_lib.js';
import {tg,dbj,SH} from './_tg.js';
export async function onRequestPost({request,env}){
  const u=await who(request,env);
  if(!u||u.role!=='admin')return json({message:'غير مسموح.'},403);
  let b={};try{b=await request.json()}catch(e){}
  const text=String(b.text||'').trim();
  if(text.length<2||text.length>1000)return json({message:'اكتب رسالة من حرفين إلى ١٠٠٠ حرف.'},400);
  const type=['all','unit','student'].includes(b.target_type)?b.target_type:(b.all?'all':(b.student_id?'student':'all'));
  const tid=type==='all'?null:String(b.target_id||b.student_id||'');
  if(type!=='all'&&!/^[0-9a-f-]{36}$/.test(tid))return json({message:'اختر المستهدف أولًا.'},400);

  const [ls,profs]=await Promise.all([
    dbj(env,'telegram_links?select=student_id,chat_id&verified_at=not.is.null&active=eq.true&chat_id=not.is.null'),
    dbj(env,'profiles?select=id,full_name,grade,blocked&role=eq.student')]);
  const P=new Map(profs.map(p=>[p.id,p]));
  let recips=ls.filter(l=>{const p=P.get(l.student_id);return p&&!p.blocked});
  if(type==='student')recips=recips.filter(l=>l.student_id===tid);
  if(type==='unit'){
    const us=await dbj(env,'units?select=id,grade&id=eq.'+tid);
    const g=us[0]&&us[0].grade;
    if(!g)return json({message:'الوحدة غير موجودة.'},404);
    recips=recips.filter(l=>(P.get(l.student_id)||{}).grade===g);
  }
  if(!recips.length)return json({message:type==='student'?'هذا الطالب لم يفعّل إشعارات تليجرام بعد.':'لا يوجد طلاب مفعّلون مطابقون لهذا الاختيار.'},404);

  const cr=await fetch(env.SB_URL+'/rest/v1/tg_broadcast',{method:'POST',headers:{...SH(env),Prefer:'return=representation'},body:JSON.stringify({text,target_type:type,target_id:tid||null,recipients:recips.length})});
  const crow=(await cr.json().catch(()=>[]))[0];
  const bid=crow&&crow.id;
  // مفتاح منع التكرار: نفس النص لنفس المستهدفين لا يُرسل مرتين في نفس اليوم
  const key=(text+'|'+type+'|'+(tid||''));
  let h=0;for(let i=0;i<key.length;i++)h=((h*31)+key.charCodeAt(i))>>>0;
  const day=new Date().toISOString().slice(0,10);
  const ref='bc:'+h.toString(36)+':'+day;
  let sent=0;const fails=[];
  for(const l of recips){
    const nm=(P.get(l.student_id)||{}).full_name||'طالب';
    const ir=await fetch(env.SB_URL+'/rest/v1/telegram_sent?on_conflict=student_id,ref,kind',{method:'POST',headers:{...SH(env),Prefer:'resolution=ignore-duplicates,return=representation'},body:JSON.stringify([{student_id:l.student_id,ref,kind:'broadcast'}])});
    const got=await ir.json().catch(()=>[]);
    if(!Array.isArray(got)||!got.length){fails.push({name:nm,reason:'أُرسلت له بالفعل'});continue}
    const r=await tg(env,'sendMessage',{chat_id:l.chat_id,text,disable_web_page_preview:true});
    if(r.ok){sent++;continue}
    fails.push({name:nm,reason:r.code===403?'أوقف البوت':'تعذّر الإرسال'});
    await fetch(env.SB_URL+'/rest/v1/telegram_sent?student_id=eq.'+l.student_id+'&ref=eq.'+encodeURIComponent(ref)+'&kind=eq.broadcast',{method:'DELETE',headers:SH(env)});
  }
  if(bid)await fetch(env.SB_URL+'/rest/v1/tg_broadcast?id=eq.'+bid,{method:'PATCH',headers:SH(env),body:JSON.stringify({sent,failed:fails.length,sent_at:new Date().toISOString()})});
  return json({ok:true,id:bid,total:recips.length,sent,failed:fails.length,fails});
}
