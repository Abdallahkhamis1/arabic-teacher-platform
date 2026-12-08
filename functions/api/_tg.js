// أدوات تليجرام المشتركة. نصوص الرسائل كلها في الكائن M أدناه (مكان واحد للتعديل). التوكن يُقرأ من سرّ الخادم TG_TOKEN فقط.
export const SITE='https://abdallahkhamis.pages.dev';
export const SH=env=>({apikey:env.SB_SERVICE,Authorization:'Bearer '+env.SB_SERVICE,'Content-Type':'application/json'});
export const db=(env,path,opt={})=>fetch(env.SB_URL+'/rest/v1/'+path,{...opt,headers:{...SH(env),...(opt.headers||{})}});
export const dbj=async(env,path)=>{const r=await db(env,path);const j=await r.json().catch(()=>[]);return Array.isArray(j)?j:[]};
export async function tg(env,method,body){
  const r=await fetch('https://api.telegram.org/bot'+env.TG_TOKEN+'/'+method,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const j=await r.json().catch(()=>({ok:false}));return {ok:!!j.ok,code:j.error_code||r.status,j};
}
export const last10=s=>{let d=String(s||'').replace(/\D/g,'');if(d.startsWith('0020'))d=d.slice(4);else if(d.startsWith('20')&&d.length>=12)d=d.slice(2);return d.slice(-10)};
const first=n=>String(n||'').trim().replace(/\s+/g,' ');
const lurl=id=>SITE+'/lesson.html?id='+id;
const qurl=id=>SITE+'/quiz.html?id='+id;
export const M={
 publish:(n,l)=>`مرحبًا ${n}،\nنُشرت حصة جديدة: «${l.title}».\nادخل إليها مباشرة:\n${lurl(l.id)}`,
 quiz:(n,q,l)=>`مرحبًا ${n}،\nنُشر اختبار جديد: «${q.title}»${l?` (حصة «${l.title}»)`:''}.\nرابط الاختبار:\n${qurl(q.lesson_id)}`,
 backlog:(n,l,old)=>`مرحبًا ${n}،\nنزلت حصة جديدة: «${l.title}».\nتنبيه مهم: ما زالت ${old.length>1?'حصص سابقة غير مشاهدة':'الحصة السابقة غير مشاهدة'}، فأنهِها أولًا حتى لا تتراكم عليك الدروس:\n${old.map(o=>'• «'+o.title+'»: '+lurl(o.id)).join('\n')}\n\nالحصة الجديدة:\n${lurl(l.id)}`,
 r48:(n,l)=>`مرحبًا ${n}،\nتذكير ودّي: مضى يومان على نزول حصة «${l.title}» ولم تشاهدها بعد. نرجو أن تشاهدها اليوم.\n${lurl(l.id)}`,
 r96:(n,l)=>`مرحبًا ${n}،\nتنبيه: مضت أربعة أيام على نزول حصة «${l.title}» وما زالت غير مشاهدة. لا تؤخّر دراستك، يُرجى مشاهدتها الآن.\n${lurl(l.id)}`
};
// يحجز السجل أولًا ثم يرسل، فلا يتكرر الإرسال حتى لو تزامن فحصان
async function sendOnce(env,st,ref,kinds,text){
  const rows=kinds.map(k=>({student_id:st.id,ref,kind:k}));
  const r=await db(env,'telegram_sent?on_conflict=student_id,ref,kind',{method:'POST',headers:{Prefer:'resolution=ignore-duplicates,return=representation'},body:JSON.stringify(rows)});
  const got=await r.json().catch(()=>[]);
  if(!Array.isArray(got)||!got.some(x=>x.kind===kinds[0]))return 0;
  const s=await tg(env,'sendMessage',{chat_id:st.chat_id,text,disable_web_page_preview:true});
  if(s.ok)return 1;
  await db(env,'telegram_sent?student_id=eq.'+st.id+'&ref=eq.'+encodeURIComponent(ref)+'&kind=in.('+kinds.join(',')+')',{method:'DELETE'});
  if(s.code===403)await db(env,'telegram_links?student_id=eq.'+st.id,{method:'PATCH',body:JSON.stringify({active:false})});
  return 0;
}
export async function sweep(env){
  const [links,profs,lessons,quizzes,acts]=await Promise.all([
   dbj(env,'telegram_links?select=student_id,chat_id,verified_at&verified_at=not.is.null&active=eq.true&chat_id=not.is.null'),
   dbj(env,'profiles?select=id,full_name,grade,blocked&role=eq.student'),
   dbj(env,'lessons?select=id,title,created_at,units(grade)&order=created_at.asc'),
   dbj(env,'quizzes?select=id,title,lesson_id,created_at'),
   dbj(env,'lesson_activity?select=student_id,lesson_id&limit=100000')]);
  const P=new Map(profs.map(p=>[p.id,p]));const seen=new Set(acts.map(a=>a.student_id+'|'+a.lesson_id));
  const LM=new Map(lessons.map(l=>[l.id,l]));
  const now=Date.now(),H=36e5;let sent=0;
  for(const lk of links){
    const p=P.get(lk.student_id);if(!p||p.blocked)continue;
    const st={id:p.id,chat_id:lk.chat_id},n=first(p.full_name),vt=new Date(lk.verified_at).getTime();
    const mine=lessons.filter(l=>l.units&&l.units.grade===p.grade);
    for(const l of mine){
      const t=new Date(l.created_at).getTime(),watched=()=>seen.has(p.id+'|'+l.id);
      if(t>vt){
        const old=mine.filter(o=>new Date(o.created_at).getTime()<t&&!seen.has(p.id+'|'+o.id)).slice(-3);
        if(old.length)sent+=await sendOnce(env,st,'lesson:'+l.id,['publish','backlog'],M.backlog(n,l,old));
        else sent+=await sendOnce(env,st,'lesson:'+l.id,['publish'],M.publish(n,l));
      }
      if(watched())continue;
      const age=now-t;
      if(age>=96*H)sent+=await sendOnce(env,st,'lesson:'+l.id,['r96','r48'],M.r96(n,l));
      else if(age>=48*H)sent+=await sendOnce(env,st,'lesson:'+l.id,['r48'],M.r48(n,l));
    }
    for(const q of quizzes){
      const l=LM.get(q.lesson_id);if(!l||!l.units||l.units.grade!==p.grade)continue;
      if(new Date(q.created_at).getTime()>vt)sent+=await sendOnce(env,st,'quiz:'+q.id,['publish'],M.quiz(n,q,l));
    }
  }
  return {students:links.length,sent};
}
