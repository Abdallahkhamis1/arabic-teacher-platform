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
const first=n=>String(n||'').trim().split(/\s+/).slice(0,2).join(' ');
const lurl=id=>SITE+'/lesson.html?id='+id;
const qurl=id=>SITE+'/quiz.html?id='+id;
import {TPL} from './_tpl.js';
// كل نوع له مصفوفة صيغ في _tpl.js. تُختار صيغة واحدة لكل حصة/اختبار بشكل ذري ودوّار (tg_pick)
// فلا تتكرر صيغة حتى تنتهي كل صيغ النوع ثم يبدأ الدوران من جديد، ولكل نوع عدّاده.
const fill=(t,n,title,u)=>t.split('{اسم_الطالب}').join(n).split('{اسم_الحصة}').join(title).split('{الرابط}').join(u);
const mk=a=>a.map(t=>(n,l,u)=>fill(t,n,l.title,u));
// تنبيه التراكم: لو الصيغة ما فيهاش {الرابط} يتضاف اللينك في سطر لوحده آخر الرسالة
const mkLink=a=>a.map(t=>{const has=t.includes('{الرابط}');return (n,l,u)=>{const s=fill(t,n,l.title,u);return has?s:s+'\n'+u}});
export const T={publish:mk(TPL.publish),quiz:mk(TPL.quiz),r48:mk(TPL.r48),r96:mk(TPL.r96),
 backlog:mkLink(TPL.backlog), // تنبيه التراكم عند نزول حصة جديدة: ٣٠ صيغة خاصة به مع عدّاد مستقل
 r96plain:mk(TPL.r48)};   // بعد ٤ أيام بلا حصة أقدم غير مشاهدة: صيغ التذكير العامة مع عدّاد مستقل
export const urls={lesson:lurl,quiz:qurl};
// يحجز السجل أولًا ثم يرسل، فلا يتكرر الإرسال حتى لو تزامن فحصان
async function sendOnce(env,st,ref,kinds,type,l,url,n,guardLesson){
  // منع التكرار: نتحقق الأول، لأن الإدراج مع ignore-duplicates مش بيرجّع الصفوف
  const ex=await dbj(env,'telegram_sent?select=kind&student_id=eq.'+st.id+'&ref=eq.'+encodeURIComponent(ref)+'&kind=in.('+kinds.join(',')+')');
  if(Array.isArray(ex)&&ex.some(x=>x.kind===kinds[0]))return 0;
  const rows=kinds.map(k=>({student_id:st.id,ref,kind:k}));
  await db(env,'telegram_sent?on_conflict=student_id,ref,kind',{method:'POST',headers:{Prefer:'resolution=ignore-duplicates'},body:JSON.stringify(rows)});
  if(guardLesson){const w=await dbj(env,'lesson_activity?select=lesson_id&student_id=eq.'+st.id+'&lesson_id=eq.'+guardLesson);if(w.length)return 0}
  const arr=T[type];let idx=0;
  if(arr.length>1){const pr=await fetch(env.SB_URL+'/rest/v1/rpc/tg_pick',{method:'POST',headers:SH(env),body:JSON.stringify({p_ref:ref,p_type:type,p_n:arr.length})});const v=await pr.json().catch(()=>0);idx=Number.isInteger(v)?v:0}
  const s=await tg(env,'sendMessage',{chat_id:st.chat_id,text:arr[idx%arr.length](n,l,url),disable_web_page_preview:true});
  if(s.ok)return 1;
  await db(env,'telegram_sent?student_id=eq.'+st.id+'&ref=eq.'+encodeURIComponent(ref)+'&kind=in.('+kinds.join(',')+')',{method:'DELETE'});
  if(s.code===403)await db(env,'telegram_links?student_id=eq.'+st.id,{method:'PATCH',body:JSON.stringify({active:false})});
  return 0;
}
export async function sweep(env){
  const [links,profs,lessons,quizzes,acts]=await Promise.all([
   dbj(env,'telegram_links?select=student_id,chat_id,verified_at,phrases&verified_at=not.is.null&active=eq.true&chat_id=not.is.null'),
   dbj(env,'profiles?select=id,full_name,grade,blocked&role=eq.student'),
   dbj(env,'lessons?select=id,title,created_at,tg_hold,units(grade)&tg_hold=eq.false&order=created_at.asc'),
   dbj(env,'quizzes?select=id,title,lesson_id,created_at'),
   dbj(env,'lesson_activity?select=student_id,lesson_id&limit=100000')]);
  const P=new Map(profs.map(p=>[p.id,p]));const seen=new Set(acts.map(a=>a.student_id+'|'+a.lesson_id));
  const QM=new Map();for(const q of quizzes){const a=QM.get(q.lesson_id)||[];a.push(q);QM.set(q.lesson_id,a)}
  const LM=new Map(lessons.map(l=>[l.id,l]));
  const now=Date.now(),H=36e5;let sent=0;
  for(const lk of links){
    const p=P.get(lk.student_id);if(!p||p.blocked)continue;
    const st={id:p.id,chat_id:lk.chat_id,ph:{}},n=first(p.full_name),vt=new Date(lk.verified_at).getTime();
    const mine=lessons.filter(l=>l.units&&l.units.grade===p.grade);
    for(const l of mine){
      const t=new Date(l.created_at).getTime(),watched=()=>seen.has(p.id+'|'+l.id);
      if(t>vt){
        const old=mine.filter(o=>new Date(o.created_at).getTime()<t&&!seen.has(p.id+'|'+o.id));
        if(old.length)sent+=await sendOnce(env,st,'lesson:'+l.id,['publish','backlog'],'backlog',l,lurl(old[0].id),n,null);
        else{
          sent+=await sendOnce(env,st,'lesson:'+l.id,['publish'],'publish',l,lurl(l.id),n);
          // امتحان أُضيف والحصة مسودة: يُعلن بعد إشعار الحصة، ونفس جدول المنع يمنع تكراره
          for(const q of (QM.get(l.id)||[]))sent+=await sendOnce(env,st,'quiz:'+q.id,['publish'],'quiz',l,qurl(l.id),n);
        }
      }
      if(watched())continue;
      const age=now-t;const olderUnseen=mine.some(o=>new Date(o.created_at).getTime()<t&&!seen.has(p.id+'|'+o.id));
      if(age>=96*H)sent+=await sendOnce(env,st,'lesson:'+l.id,['r96','r48'],(olderUnseen?'r96':'r96plain'),l,lurl(l.id),n,l.id);
      else if(age>=48*H)sent+=await sendOnce(env,st,'lesson:'+l.id,['r48'],'r48',l,lurl(l.id),n,l.id);
    }
    for(const q of quizzes){
      const l=LM.get(q.lesson_id);if(!l||!l.units||l.units.grade!==p.grade)continue;
      if(new Date(q.created_at).getTime()>vt)sent+=await sendOnce(env,st,'quiz:'+q.id,['publish'],'quiz',l,qurl(q.lesson_id),n);
    }
  }
  return {students:links.length,sent};
}
