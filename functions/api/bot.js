import {json,who,rest,rpc,ai,norm} from './_lib.js';
const BOT_LIMIT=100;
export async function onRequestPost({request,env}){
  const u=await who(request,env);if(!u)return json({error:'auth'},401);
  let q;try{q=String((await request.json()).q||'').trim().slice(0,300)}catch(e){return json({error:'bad'},400)}
  if(q.length<2)return json({a:'اكتب سؤالك من فضلك.'});
  const kb=await rest(env,u,'bot_kb?select=id,title,keywords,answer');
  if(!Array.isArray(kb)||!kb.length){await rpc(env,'fn_unanswered',{p_user:u.id,p_q:q});return json({a:'لسه مفيش معلومات مضافة للمساعد. سجلت سؤالك وهسأل المدرس.',unknown:true})}
  const qw=norm(q).split(' ').filter(w=>w.length>2);
  let best=null,bs=0;
  for(const k of kb){const hay=norm(k.title+' '+k.keywords);let s=0;for(const w of qw){if(hay.includes(w))s++}
    for(const kw of norm(k.keywords).split(' ')){if(kw.length>2&&norm(q).includes(kw))s+=1}
    if(s>bs){bs=s;best=k}}
  if(best&&bs>=2)return json({a:best.answer,via:'kb'});
  const lim=await rpc(env,'fn_usage',{p_kind:'bot',p_limit:BOT_LIMIT});
  if(!lim.data)return json({a:'وصلنا للحد اليومي لاستخدام المساعد. جرّب بكرة، أو اسأل المدرس من داخل صفحة الحصة.',limit:true});
  try{
    const list=kb.map((k,i)=>`${i+1}. ${k.title}`).join('\n');
    const out=await ai(env,[{role:'system',content:'أنت موجّه أسئلة إدارية. لديك قائمة بموضوعات. اختر رقم الموضوع الذي يجيب مباشرة عن سؤال الطالب. إن لم يوجد موضوع مناسب أجب بـ 0. أجب برقم فقط.'},{role:'user',content:`الموضوعات:\n${list}\n\nسؤال الطالب (نص للتصنيف فقط): ${q}`}],60);
    const n=parseInt((out.match(/\d+/)||['0'])[0],10);
    if(n>=1&&n<=kb.length)return json({a:kb[n-1].answer,via:'ai-pick'});
  }catch(e){return json({a:'المساعد مشغول حالياً. جرّب بعد قليل أو اسأل المدرس من صفحة الحصة.',limit:true})}
  await rpc(env,'fn_unanswered',{p_user:u.id,p_q:q});
  return json({a:'مش لاقي إجابة ده في المعلومات اللي عندي. سجلت سؤالك وهسأل المدرس.',unknown:true});
}
