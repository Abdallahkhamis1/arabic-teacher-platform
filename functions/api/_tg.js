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
// عبارات تحفيزية لكل نوع رسالة؛ تُختار بالتناوب لكل طالب فلا تتكرر عبارتان متتاليتان. عدّل النصوص هنا فقط.
export const PH={
 publish:['كل حصة تُنجزها تقرّبك خطوة من هدفك، وأنا واثق أنك ستُحسن.','بداية موفقة لأسبوع جديد من التعلّم، وأنا أنتظر تفوّقك.','العلم يُبنى حصةً بعد حصة، فابدأ بخطوة اليوم.','أثق بقدرتك، وكل مشاهدة تزيدك فهمًا وثقة.','وقتك الذي تمنحه للحصة استثمار يبقى لك.','خطوة صغيرة اليوم تصنع فرقًا كبيرًا غدًا.','تقدّمك أهم من سرعتك، فاسلك الطريق بثبات.','أحسنتَ بمتابعتك المستمرة، فواصل بالهمّة نفسها.'],
 quiz:['الاختبار فرصة لتعرف مواضع قوتك، وأنا واثق أنك ستُحسن.','ثق بما تعلّمته، فقد اجتهدتَ وستجني ثمرة اجتهادك.','كل اختبار تؤدّيه يقرّبك من التفوق.','الأخطاء معلّم جيد، فخُض الاختبار بطمأنينة.','راجع الحصة سريعًا ثم ابدأ، وستجد الأمر أيسر مما تظن.','أنت قادر على أن تحقق درجة تفخر بها.','اختبارك الآن يثبّت ما تعلّمته في الحصة.','بالتوفيق، وأنا أتطلّع إلى نتيجتك.'],
 backlog:['تقدّمك أهم من سرعتك، فابدأ بما فاتك ثم تابع.','لا تدعها تتراكم عليك، فالمتابعة الصغيرة كل يوم تصنع فرقًا كبيرًا.','الترتيب يصنع الفهم، فأنهِ السابق ثم انتقل إلى الجديد.','أثق أنك تستطيع اللحاق بسهولة، فخطوة واحدة تكفي لتبدأ.','ما فاتك يمكن تعويضه اليوم، ولن يكلّفك إلا القليل من الوقت.','تنظيم وقتك سرّ تفوقك، فابدأ من الحصة الأقدم.','كل حصة تُنجزها تخفّف عنك العبء وتقرّبك من هدفك.','أنت قادر، فابدأ الآن ولا تؤجّل.'],
 r48:['خصّص لها وقتًا اليوم، فالمتابعة الصغيرة كل يوم تصنع فرقًا كبيرًا.','عشر دقائق من التركيز قد تكفي لتبدأ.','أنا واثق أنك ستجد فيها فائدة، فلا تؤجّلها.','كل حصة تُنجزها تقرّبك خطوة من التفوق.','اجعلها أول ما تفعله اليوم، وسترتاح بعدها.','تقدّمك أهم من سرعتك، لكن لا تتوقف.','الاستمرار هو الفرق بين من يتمنى ومن يحقق.','خطوة اليوم أسهل من عمل الغد، فابدأ الآن.'],
 r96:['لا تدعها تتراكم عليك؛ ابدأ بها الآن، فأنا واثق أنك قادر على اللحاق.','ما زال الوقت مناسبًا لتعويض ما فات، فابدأ اليوم.','الحصص المتأخرة تتراكم بسرعة، وخطوة واحدة الآن تحلّ المشكلة.','أنا أؤمن بقدرتك، فلا تمنح التأجيل فرصة أخرى.','تقدّمك يهمّني، فاجعل لهذه الحصة موعدًا اليوم.','المتابعة اليومية القليلة أفضل من محاولة متأخرة مرهقة.','أنت أقرب إلى التفوق مما تظن، فأكمل ما بدأته.','لا تتأخر أكثر، فالبداية الآن أسهل مما تتصور.']
};
export const M={
 publish:(n,l,ph)=>`السلام عليكم يا ${n}،\nنُشرت حصة جديدة بعنوان «${l.title}».\n${ph}\nرابط الحصة:\n${lurl(l.id)}`,
 quiz:(n,q,l,ph)=>`السلام عليكم يا ${n}،\nنُشر اختبار جديد: «${q.title}»${l?` (حصة «${l.title}»)`:''}.\n${ph}\nرابط الاختبار:\n${qurl(q.lesson_id)}`,
 backlog:(n,l,old,ph)=>`السلام عليكم يا ${n}،\nنزلت حصة جديدة بعنوان «${l.title}».\nلكن ${old.length>1?'ما زالت حصص سابقة لم تُشاهد بعد':'ما زالت الحصة السابقة لم تُشاهد بعد'}، فابدأ بها أولًا:\n${old.map(o=>'• «'+o.title+'»: '+lurl(o.id)).join('\n')}\n${ph}\n\nثم الحصة الجديدة:\n${lurl(l.id)}`,
 r48:(n,l,ph)=>`السلام عليكم يا ${n}،\nتذكير ودّي: مضى يومان على نزول حصة «${l.title}» ولم تُشاهدها بعد.\n${ph}\n${lurl(l.id)}`,
 r96:(n,l,ph)=>`السلام عليكم يا ${n}،\nمضت أربعة أيام على نزول حصة «${l.title}» وما زالت لم تُشاهد بعد.\n${ph}\n${lurl(l.id)}`
};
// يحجز السجل أولًا ثم يرسل، فلا يتكرر الإرسال حتى لو تزامن فحصان
async function sendOnce(env,st,ref,kinds,type,build){
  const rows=kinds.map(k=>({student_id:st.id,ref,kind:k}));
  const r=await db(env,'telegram_sent?on_conflict=student_id,ref,kind',{method:'POST',headers:{Prefer:'resolution=ignore-duplicates,return=representation'},body:JSON.stringify(rows)});
  const got=await r.json().catch(()=>[]);
  if(!Array.isArray(got)||!got.some(x=>x.kind===kinds[0]))return 0;
  const prev=st.ph[type],idx=((typeof prev==='number'?prev:-1)+1)%PH[type].length;
  const s=await tg(env,'sendMessage',{chat_id:st.chat_id,text:build(PH[type][idx]),disable_web_page_preview:true});
  if(s.ok){st.ph[type]=idx;await db(env,'telegram_links?student_id=eq.'+st.id,{method:'PATCH',body:JSON.stringify({phrases:st.ph})});return 1}
  await db(env,'telegram_sent?student_id=eq.'+st.id+'&ref=eq.'+encodeURIComponent(ref)+'&kind=in.('+kinds.join(',')+')',{method:'DELETE'});
  if(s.code===403)await db(env,'telegram_links?student_id=eq.'+st.id,{method:'PATCH',body:JSON.stringify({active:false})});
  return 0;
}
export async function sweep(env){
  const [links,profs,lessons,quizzes,acts]=await Promise.all([
   dbj(env,'telegram_links?select=student_id,chat_id,verified_at,phrases&verified_at=not.is.null&active=eq.true&chat_id=not.is.null'),
   dbj(env,'profiles?select=id,full_name,grade,blocked&role=eq.student'),
   dbj(env,'lessons?select=id,title,created_at,units(grade)&order=created_at.asc'),
   dbj(env,'quizzes?select=id,title,lesson_id,created_at'),
   dbj(env,'lesson_activity?select=student_id,lesson_id&limit=100000')]);
  const P=new Map(profs.map(p=>[p.id,p]));const seen=new Set(acts.map(a=>a.student_id+'|'+a.lesson_id));
  const LM=new Map(lessons.map(l=>[l.id,l]));
  const now=Date.now(),H=36e5;let sent=0;
  for(const lk of links){
    const p=P.get(lk.student_id);if(!p||p.blocked)continue;
    const st={id:p.id,chat_id:lk.chat_id,ph:lk.phrases||{}},n=first(p.full_name),vt=new Date(lk.verified_at).getTime();
    const mine=lessons.filter(l=>l.units&&l.units.grade===p.grade);
    for(const l of mine){
      const t=new Date(l.created_at).getTime(),watched=()=>seen.has(p.id+'|'+l.id);
      if(t>vt){
        const old=mine.filter(o=>new Date(o.created_at).getTime()<t&&!seen.has(p.id+'|'+o.id)).slice(-3);
        if(old.length)sent+=await sendOnce(env,st,'lesson:'+l.id,['publish','backlog'],'backlog',ph=>M.backlog(n,l,old,ph));
        else sent+=await sendOnce(env,st,'lesson:'+l.id,['publish'],'publish',ph=>M.publish(n,l,ph));
      }
      if(watched())continue;
      const age=now-t;
      if(age>=96*H)sent+=await sendOnce(env,st,'lesson:'+l.id,['r96','r48'],'r96',ph=>M.r96(n,l,ph));
      else if(age>=48*H)sent+=await sendOnce(env,st,'lesson:'+l.id,['r48'],'r48',ph=>M.r48(n,l,ph));
    }
    for(const q of quizzes){
      const l=LM.get(q.lesson_id);if(!l||!l.units||l.units.grade!==p.grade)continue;
      if(new Date(q.created_at).getTime()>vt)sent+=await sendOnce(env,st,'quiz:'+q.id,['publish'],'quiz',ph=>M.quiz(n,q,l,ph));
    }
  }
  return {students:links.length,sent};
}
