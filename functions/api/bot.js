import {json,who,rest,rpc,ai} from './_lib.js';
const BOT_LIMIT=100;
const SAY={
 short:'اكتب سؤالك من فضلك.',
 unknown:'لم أجد إجابة عن سؤالك في المعلومات المتاحة لديّ. سجّلت سؤالك وسأعرضه على المدرس، وستصلك الإجابة هنا.',
 limit:'بلغنا الحد اليومي لاستخدام المساعد. حاول مرة أخرى غدًا، أو اسأل المدرس من صفحة الحصة.',
 busy:'المساعد مشغول الآن. حاول بعد قليل، أو اسأل المدرس من صفحة الحصة.'
};
const MAP={ايه:'ماذا',إيه:'ماذا',ايش:'ماذا',وش:'ماذا',ازاي:'كيف',إزاي:'كيف',ازاى:'كيف',إزاى:'كيف',فين:'اين',وين:'اين',ليه:'لماذا',ليش:'لماذا',بكام:'بكم',كام:'كم',امتى:'متى',إمتى:'متى',ايمتى:'متى',عايز:'اريد',عاوز:'اريد',مين:'من',دلوقتي:'الان',كده:'هكذا',حاجه:'شيء',حاجة:'شيء',عشان:'لاجل',علشان:'لاجل',مش:'ليس',بتاع:'خاص',ينفع:'ممكن',ده:'هذا',دي:'هذه',اللي:'الذي',اللى:'الذي',زى:'مثل',زي:'مثل',لسه:'لم',كمان:'ايضا',برضو:'ايضا',قوي:'جدا',اوي:'جدا',جامد:'جيد',مستر:'المدرس',بتاعه:'خاص',بتاعتي:'خاصتي',حضرتك:'انت'};
const STOP=new Set('من في علي على عن الى الي مع هل ما هذا هذه ذلك التي الذي ان او ثم قد كان يكون كل بعض غير عند لدي هنا هناك يا ايضا كذلك لكن هو هي هم انا انت نحن انتم اريد اذا ممكن اي شيء'.split(' ').filter(Boolean));
const normWords=s=>String(s||'').replace(/[\u064B-\u065F\u0670\u0640\u06D6-\u06ED]/g,'').replace(/[إأآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[ؤ]/g,'و').replace(/[ئ]/g,'ي')
 .replace(/[^\u0621-\u064Aa-zA-Z0-9 ]/g,' ').replace(/\s+/g,' ').trim().toLowerCase()
 .split(' ').filter(Boolean).map(w=>MAP[w]||w).join(' ');
const tokens=qn=>qn.split(' ').filter(w=>w.length>=2&&!STOP.has(w));
const ed=(a,b)=>{if(Math.abs(a.length-b.length)>1)return 9;let d=Array.from({length:a.length+1},(_,i)=>[i]);for(let j=1;j<=b.length;j++)d[0][j]=j;
 for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));return d[a.length][b.length]};

const CONCEPT={};
const add=(c,ws)=>ws.split(' ').forEach(w=>CONCEPT[w]=c);
add('CONTACT','تواصل اتواصل نتواصل اكلم اتكلم نكلم كلم اتصل اتصال رقم ارقام تليفون تلفون هاتف واتس واتساب موبايل جوال حضرتك سيادتك ابعت راسل مراسله');
add('TEACHER','المدرس مدرس المستر استاذ الاستاذ خميس صاحب');
add('PRICE','بكم سعر ثمن فلوس مجانا مجانيه مجاني تكلفه اشتراك دفع مصاريف مبلغ رسوم');
add('REGISTER','اسجل سجل تسجيل حساب جديد انشاء اشترك اشتراك دخول عضويه');
add('LESSON','حصه حصص درس دروس فيديو فيديوهات شرح مشاهده اتفرج');
add('FILES','ملف ملفات مذكره مذكرات ملزمه ملازم تحميل بي دي اف');
add('QUIZ','اختبار اختبارات امتحان امتحانات درجه درجات نتيجه نتيجه');
add('ASK','اسال اسالوا سؤال اسئله سوال');
add('PASSWORD','نسيت باسورد مرور سر كلمه استعاده غير اغير');
add('SELF','مساعد بوت انت تساعد تساعدني دورك وظيفتك');
add('GRADE','صف صفوف اعدادي اعداديه اولي اول ثانيه ثاني ثالثه ثالث مرحله');
add('TIME','امتى متى موعد مواعيد وقت تنزل ينزل نزل جديد اسبوع');
const conceptsOf=tokens=>{const set=new Set();for(const t of tokens){const c=CONCEPT[t]||CONCEPT[t.replace(/^ال/,'')];if(c)set.add(c)}return set};

const w=t=>t.length>=4?1.5:1.1;
// ===== إجابات من بيانات الحساب نفسه (درجات، مستوى، حصص، مشاهدة، اختبارات قادمة) =====
const AR=n=>String(n).replace(/[0-9]/g,d=>'٠١٢٣٤٥٦٧٨٩'[+d]);
const PASS=50, pctOf=(s,t)=>t>0?Math.round(s*100/t):0, passLabel=p=>p>=PASS?'ناجح':'دون النجاح';
const NONE='مفيش بيانات لسه.';
async function srv(env,u,path,body){
 const r=await fetch(env.SB_URL+'/rest/v1/'+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+u.token,apikey:env.SB_ANON,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
 return r.json().catch(()=>null);
}
async function whoami(env,u){const r=await srv(env,u,'profiles?select=id,role,grade,full_name&id=eq.'+u.id);return Array.isArray(r)?r[0]:null}
const rowOf=r=>({score:+r.score||0,total:+r.total||0,at:r.created_at,quiz:(r.quizzes&&r.quizzes.title)||'',lesson:(r.quizzes&&r.quizzes.lessons&&r.quizzes.lessons.title)||(r.quizzes&&r.quizzes.title)||'اختبار',quiz_id:r.quiz_id});
function gradesText(rows){
 if(!rows.length)return NONE+' ما فيش أي اختبار محلول على حسابك لحد الآن.';
 return 'درجاتك في الاختبارات:\n'+rows.slice(0,10).map(r=>'• '+r.lesson+(r.quiz&&r.quiz!==r.lesson?' — '+r.quiz:'')+' — '+AR(r.score)+' من '+AR(r.total)+' — '+passLabel(pctOf(r.score,r.total))).join('\n');
}
function levelText(rows){
 if(!rows.length)return NONE+' محتاج تحل اختبار واحد على الأقل عشان أحسب مستواك.';
 const s=rows.reduce((a,r)=>a+r.score,0),t=rows.reduce((a,r)=>a+r.total,0);
 return 'مستواك: '+AR(s)+' من '+AR(t)+' في '+AR(rows.length)+' اختبار. متوسط درجتك '+AR(Math.round(s/rows.length))+' من '+AR(Math.round(t/rows.length))+'، والحالة '+passLabel(pctOf(s,t))+'.';
}
function lessonsText(ls){
 if(!ls.length)return NONE+' ما فيش حصص منشورة لصفك لحد الآن.';
 return 'الحصص اللي نزلت ('+AR(ls.length)+'):\n'+ls.slice(0,10).map(l=>'• '+l.title+(l.units&&l.units.title?' — '+l.units.title:'')).join('\n');
}
function watchText(wa){
 if(!wa.length)return NONE+' ما فيش حصص منشورة لصفك لحد الآن.';
 const c={};wa.forEach(x=>{const k=x.status==='none'?'pending':x.status;c[k]=(c[k]||0)+1});
 const seen=wa.length-(c.pending||0);
 const lines=wa.filter(x=>x.status!=='ontime').slice(0,6).map(x=>'• '+x.title+' — '+(x.status==='none'?'لم تُشاهد بعد':(x.status==='late'?'متأخر':'متراكم')));
 return 'شفت '+AR(seen)+' من '+AR(wa.length)+' حصة.'+(lines.length?'\nمحتاج تراجع:\n'+lines.join('\n'):' كل الحصص مشاهدة في ميعادها.');
}
function upcomingText(up){
 if(!up.length)return 'ما فيش اختبارات جاية مفتوحة لك دلوقتي.';
 return 'الاختبارات الجاية:\n'+up.slice(0,8).map(z=>'• '+((z.lessons&&z.lessons.title)||z.title)).join('\n');
}
async function dataAnswer(env,u,qn){
 const has=re=>re.test(qn);
 const gQ=/(درجاتي|درجاتى|درجات|درجتي|نتايجي|نتائجي|نتيجه|نتايج|نتيجة|اختباراتي|امتحاناتي)/.test(qn);
 const lQ=/(مستواي|مستوايا|مستواى|متوسطي|مستوي|مستوى)/.test(qn);
 const wQ=/(شفت|شاهدت|اتفرجت|حضرت|مشاهده|مشاهدة|فايتني|فاتتني)/.test(qn);
 const uQ=/(الجايه|الجايه|جايه|جاية|فاضل|لم احل|لسه ماحل|ماحل)/.test(qn);
 const sQ=/(الحصص|حصص|الدروس|دروس)/.test(qn)&&/(نزلت|نازله|نازلة|موجوده|موجودة|ايه|اي|ماذا|كل)/.test(qn);
 if(!(gQ||lQ||wQ||uQ||sQ))return null;
 const me=await whoami(env,u);if(!me)return null;
 if(me.role==='student'){
  const raw=await srv(env,u,'quiz_attempts?select=score,total,created_at,quiz_id,quizzes(title,lessons(title))&user_id=eq.'+me.id+'&order=created_at.desc&limit=20');
  const rows=Array.isArray(raw)?raw.map(rowOf):[];
  if(lQ)return levelText(rows);
  if(gQ)return gradesText(rows);
  if(wQ){const wa=await srv(env,u,'rpc/parent_lesson_activity',{p_child:me.id});return watchText(Array.isArray(wa)?wa:[])}
  const ls=await srv(env,u,'lessons?select=title,created_at,units(title,grade)&units.grade=eq.'+me.grade+'&order=created_at.desc&limit=20');
  if(sQ)return lessonsText(Array.isArray(ls)?ls:[]);
  if(uQ){
   const zs=await srv(env,u,'quizzes?select=id,title,lessons(title,units(grade))&lessons.units.grade=eq.'+me.grade);
   const done=new Set(rows.map(r=>r.quiz_id));
   return upcomingText((Array.isArray(zs)?zs:[]).filter(z=>!done.has(z.id)));
  }
  return null;
 }
 if(me.role==='parent'){
  const ov=await srv(env,u,'rpc/parent_overview',{});
  const kids=(ov&&ov.children)||[];
  if(!kids.length)return NONE+' ما فيش طالب مرتبط برقمك. اتأكد إن ابنك كتب رقمك في خانة «رقم هاتف ولي الأمر».';
  const k=kids[0];
  if(lQ)return 'مستوى '+k.name+': '+AR(k.score_sum||0)+' من '+AR(k.total_sum||0)+' في '+AR(k.attempts_total||0)+' اختبار.';
  if(gQ){
   const rs=(k.results||[]).slice(0,8);
   return rs.length?('درجات '+k.name+':\n'+rs.map(r=>'• '+(r.lesson||r.title)+' — '+AR(r.score)+' من '+AR(r.total)+' — '+passLabel(pctOf(+r.score||0,+r.total||0))).join('\n')):(NONE+' ما حلّش أي اختبار بعد.');
  }
  if(wQ){
   const w=k.watch||{};const c=w.counts||w;
   const on=+((c&&c.ontime)||0),late=+((c&&c.late)||0),back=+((c&&c.backlog)||0),pend=+((c&&c.pending)||0);
   return 'مشاهدة '+k.name+': في ميعادها '+AR(on)+'، متأخر '+AR(late)+'، متراكم '+AR(back)+'، لم تُشاهد بعد '+AR(pend)+'.';
  }
  if(sQ){const un=k.units||[];return un.length?('حصص '+k.name+' حسب الوحدة:\n'+un.map(x=>'• '+x.title+' — '+AR(x.done)+' من '+AR(x.total)).join('\n')):NONE}
  if(uQ){const up=k.upcoming||[];return up.length?('الاختبارات الجاية لـ'+k.name+':\n'+up.map(z=>'• '+(z.lesson||z.title)).join('\n')):'ما فيش اختبارات جاية مفتوحة دلوقتي.'}
  return null;
 }
 // المعلم: ملخص كل الطلاب
 const ps=await srv(env,u,'profiles?select=id,full_name&role=eq.student&order=full_name');
 const att=await srv(env,u,'quiz_attempts?select=user_id,score,total');
 const A=Array.isArray(att)?att:[];
 if(gQ||lQ){
  const list=(Array.isArray(ps)?ps:[]).map(p=>{const rs=A.filter(a=>a.user_id===p.id);const s=rs.reduce((x,a)=>x+(+a.score||0),0),t=rs.reduce((x,a)=>x+(+a.total||0),0);
   return {name:p.full_name||'طالب',n:rs.length,s,t}});
  if(!list.length)return NONE+' ما فيش طلاب مسجلين.';
  return (lQ?'مستوى الطلاب:\n':'درجات الطلاب:\n')+list.map(x=>'• '+x.name+' — '+(x.n?(AR(x.s)+' من '+AR(x.t)):'—')).join('\n');
 }
 return null;
}


async function save(env,u,role,body){
 try{await fetch(env.SB_URL+'/rest/v1/bot_msgs',{method:'POST',headers:{Authorization:'Bearer '+u.token,apikey:env.SB_ANON,'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify({user_id:u.id,role,body})})}catch(e){}
}
async function platform(env,u){
 const [us,ls,fs,zs]=await Promise.all([
  rest(env,u,'units?select=id,grade,title&order=grade,pos'),
  rest(env,u,'lessons?select=id,unit_id,title,created_at&order=created_at.desc&limit=80'),
  rest(env,u,'lesson_files?select=lesson_id,name'),
  rest(env,u,'quizzes?select=lesson_id')]);
 if(!Array.isArray(us)||!us.length)return '';
 const names={1:'الأول الإعدادي',2:'الثاني الإعدادي',3:'الثالث الإعدادي'};
 return us.map(un=>{
  const les=(Array.isArray(ls)?ls:[]).filter(l=>l.unit_id===un.id).map(l=>{
   const f=(Array.isArray(fs)?fs:[]).filter(x=>x.lesson_id===l.id).map(x=>x.name).join('، ');
   const d=new Date(l.created_at).toISOString().slice(0,10);
   return '- '+l.title+' (تاريخ النشر '+d+')'+(f?' — ملفات: '+f:'')+((Array.isArray(zs)?zs:[]).some(z=>z.lesson_id===l.id)?' — فيها اختبار':'');
  }).join('\n');
  return 'الصف '+(names[un.grade]||un.grade)+' — '+un.title+'\n'+(les||'- لا توجد حصص');
 }).join('\n');
}

const MONTHS=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const adate=iso=>{const d=new Date(iso);return d.getDate()+' '+MONTHS[d.getMonth()]+' '+d.getFullYear()};
async function content(env,u){
 const [us,ls,fs,zs]=await Promise.all([
  rest(env,u,'units?select=id,grade,title&order=pos'),
  rest(env,u,'lessons?select=id,unit_id,title,created_at&order=created_at.desc&limit=200'),
  rest(env,u,'lesson_files?select=id,lesson_id,name'),
  rest(env,u,'quizzes?select=id,lesson_id')]);
 return {us:Array.isArray(us)?us:[],ls:Array.isArray(ls)?ls:[],fs:Array.isArray(fs)?fs:[],zs:Array.isArray(zs)?zs:[]};
}
function countKind(qn){
 const countQ=/(^| )(كم|كام|عدد)( |$)/.test(qn)&&/(حصه|حصص|درس|دروس|وحده|وحدات|ملف|ملفات|مذكره|مذكرات|اختبار|اختبارات|امتحان)/.test(qn);
 const listQ=/(اخر|احدث|اخير|جديد)/.test(qn)&&/(حصه|حصص|درس|دروس|وحده|وحدات)/.test(qn)||/نزل( |$)/.test(qn)&&/(ايه|اي|ماذا|كام|كم)/.test(qn)||/الاسبوع/.test(qn);
 return {countQ,listQ};
}
function answerCounts(c,qn,units){
 const has=r=>r.test(qn);
 const week=has(/الاسبوع|هذا الاسبوع/);
 const unitWord=units.find(u=>{
  const wt=normWords(u.title).split(' ').filter(w=>w.length>=3);
  return wt.some(w=>qn.includes(w));
 });
 if(has(/ملف|ملفات|مذكره|مذكرات/))return c.fs.length?('عدد الملفات المنشورة: '+c.fs.length+' ملفًا.'):'لا توجد ملفات منشورة بعد.';
 if(has(/اختبار|اختبارات|امتحان/))return c.zs.length?('عدد الاختبارات المنشورة: '+c.zs.length+' اختبارًا.'):'لا توجد اختبارات منشورة بعد.';
 if(unitWord){
  const n=c.ls.filter(l=>l.unit_id===unitWord.id).length;
  return n?('عدد حصص وحدة «'+unitWord.title+'»: '+n+' حصة.'):('لم تُنشر حصص في وحدة «'+unitWord.title+'» بعد.');
 }
 if(has(/وحده|وحدات/))return c.us.length?('عدد الوحدات المنشورة: '+c.us.length+' وحدة، وفيها '+c.ls.length+' حصة.'):'لم تُنشر وحدات بعد.';
 if(week){
  const cut=Date.now()-7*864e5;
  const w=c.ls.filter(l=>new Date(l.created_at).getTime()>=cut);
  if(w.length)return 'الحصص المنشورة هذا الأسبوع: '+w.map(l=>l.title+' ('+adate(l.created_at)+')').join('، ')+'.';
  return c.ls.length?('لم تُنشر حصص هذا الأسبوع. آخر ما نُشر: '+c.ls[0].title+' في '+adate(c.ls[0].created_at)+'.'):'لم تُنشر حصص بعد.';
 }
 return c.ls.length?('عدد الحصص المنشورة في صفك: '+c.ls.length+' حصة، موزعة على '+c.us.length+' وحدة.'):'لم تُنشر حصص في صفك بعد.';
}
function answerList(c){
 if(!c.ls.length)return 'لم تُنشر حصص بعد. اسألني مرة أخرى بعد أن ينشر المدرس أول حصة.';
 const un=id=>{const x=c.us.find(u=>u.id===id);return x?x.title:''};
 const top=c.ls.slice(0,5).map(l=>'• '+l.title+(un(l.unit_id)?' — وحدة '+un(l.unit_id):'')+' — نُشرت في '+adate(l.created_at)).join('\n');
 return 'آخر الحصص المنشورة:\n'+top;
}
async function thread(env,u){
 const r=await rest(env,u,'bot_msgs?select=role,body&order=created_at.desc&limit=6');
 return Array.isArray(r)?r.reverse():[];
}

const scrub=t=>String(t||'').replace(/[0-9\u0660-\u0669]{7,}/g,'— للتواصل استخدم زر «تواصل مع المدرس» في أسفل الصفحة.');

function existAsk(qn,qt){
 const ask=/(هل يوجد|هل توجد|هل هناك|هل في|هل فيه|فيه حصه|في حصه|فيه درس|في درس|عندك حصه|عندك درس|يوجد حصه|موجود)/.test(qn)||/^هل /.test(qn);
 if(!ask)return null;
 const drop=new Set('هل يوجد توجد هناك في فيه عن علي موجود حصه حصص درس دروس وحده وحدات شيء ايه ماذا لدي عندك ابحث دور'.split(' '));
 const topic=qt.filter(t=>!drop.has(t)).map(t=>t.replace(/^ال/,''));
 return {topic};
}
function answerExist(c,topic,label){
 const key=label||topic.join(' ');
 if(!key)return 'حدّد الموضوع الذي تسأل عنه، مثل: هل توجد حصة عن اسم الفاعل؟';
 const hit=c.ls.filter(l=>{const t=normWords(l.title);return topic.every(w=>t.includes(w))});
 if(hit.length){
  const un=id=>{const x=c.us.find(u=>u.id===id);return x?x.title:''};
  const l=hit[0];
  return 'نعم، توجد حصة بعنوان «'+l.title+'»'+(un(l.unit_id)?' في وحدة «'+un(l.unit_id)+'»':'')+'، نُشرت في '+adate(l.created_at)+'. افتحها من صفحة الدروس.';
 }
 const unitHit=c.us.find(u=>topic.every(w=>normWords(u.title).includes(w)));
 if(unitHit){
  const ls=c.ls.filter(l=>l.unit_id===unitHit.id);
  return 'لا توجد حصة بعنوان «'+key+'»، لكن وحدة «'+unitHit.title+'» منشورة'+(ls.length?(' وفيها: '+ls.map(l=>l.title).join('، ')):' ولا حصص فيها بعد')+'.';
 }
 return 'لا توجد حصة منشورة عن «'+key+'» حتى الآن. يمكنك سؤالي لاحقًا، أو سؤال المدرس من صفحة الحصة.';
}


// ===== وضع الزائر: بدون تسجيل دخول، من قاعدة معرفة المنصة فقط (لا يقرأ أي محتوى حصص) =====
const GUEST_LIMIT=300;
function rankKb(list,qn,qt){
 const qc=conceptsOf(qt);
 return list.map(k=>{
  const hay=normWords(k.title+' '+k.keywords),hw=hay.split(' ');
  const phrase=qn.length>=5&&(' '+hay+' ').includes(' '+qn+' ');
  const ec=conceptsOf(hw);
  let s=0,m=0;
  for(const t of qt){
   if(hw.includes(t)){s+=w(t);m++}
   else if(t.length>=4&&hw.some(h=>ed(h,t)<=1)){s+=w(t)*.6;m+=.5}
  }
  let cm=0;for(const c of qc){if(ec.has(c)){cm++;s+=1.6}}
  const tot=qt.reduce((a,t)=>a+w(t),0)||1;
  return {k,s:s+(phrase?5:0),m,cm,ratio:s/tot,phrase};
 }).sort((a,b)=>b.s-a.s);
}
const isSure=top=>!!top&&(top.phrase||(top.cm>=2&&top.ratio>=.45)||(top.m>=2&&top.ratio>=.45)||(top.m>=1&&top.ratio>=.7)||(top.cm>=1&&top.ratio>=.6));
const GUEST_SAY={
 login:'للاطلاع على الحصص والملفات والاختبارات سجّل الدخول أولًا. وإن لم يكن لديك حساب فإنشاؤه مجاني.',
 unknown:'لم أجد إجابة عن سؤالك في معلومات المنصة. يمكنك التواصل مع المدرس من زر «تواصل مع المدرس» في أسفل الصفحة.',
 limit:'بلغنا الحد اليومي لاستخدام المساعد. حاول مرة أخرى غدًا، أو تواصل مع المدرس.'
};
async function guestAnswer(env,q){
 const qn=normWords(q),qt=tokens(qn);
 const kbr=await rpc(env,'fn_kb',{});
 const list=Array.isArray(kbr.data)?kbr.data:[];
 if(!list.length)return {a:GUEST_SAY.unknown,unknown:true};
 const scored=rankKb(list,qn,qt);
 if(isSure(scored[0]))return {a:scrub(scored[0].k.answer),via:'kb'};
 if(existAsk(qn,qt)||countKind(qn).countQ||countKind(qn).listQ)return {a:GUEST_SAY.login,via:'login'};
 const lim=await rpc(env,'fn_usage',{p_kind:'bot_guest',p_limit:GUEST_LIMIT});
 if(!lim.data)return {a:GUEST_SAY.limit,limit:true};
 const cands=scored.slice(0,6).filter(x=>x.s>0);
 if(!cands.length)return {a:GUEST_SAY.unknown,unknown:true};
 const sys='أنت مساعد لزوار منصة تعليمية للغة العربية للمرحلة الإعدادية. أمامك قائمة معلومات مرقمة. اختر رقم المعلومة التي تجيب عن سؤال الزائر فعلًا، واكتب في سطر واحد فقط: PICK ثم الرقم. وإن لم تجب أي معلومة عن السؤال اكتب PICK 0. لا تكتب شيئًا آخر.';
 const usr='المعلومات:\n'+cands.map((x,i)=>(i+1)+') '+x.k.title+': '+x.k.answer).join('\n')+'\n\nسؤال الزائر: '+q;
 let resp='';try{resp=await ai(env,[{role:'system',content:sys},{role:'user',content:usr}],40)}catch(e){resp=''}
 const pick=parseInt(((resp.match(/PICK[^0-9]*(\d+)/i)||[])[1])||'0',10);
 if(pick>0&&cands[pick-1])return {a:scrub(cands[pick-1].k.answer),via:'ai-pick'};
 return {a:GUEST_SAY.unknown,unknown:true};
}

export async function onRequestPost({request,env}){
 const u=await who(request,env);
 let q='';try{q=String((await request.json()).q||'').trim().slice(0,300)}catch(e){return json({error:'bad'},400)}
 if(q.length<2)return json({a:SAY.short});
 if(!u)return json(await guestAnswer(env,q));
 const th=await thread(env,u);
 const prevUser=([...th].reverse().find(m=>m.role==='user')||{}).body||'';
 const prevBot=([...th].reverse().find(m=>m.role==='bot')||{}).body||'';
 let qn=normWords(q),qt=tokens(qn);
 const followWords=new Set('موضعها موضعه موضع فين واين امتى وامتى متى غيرها غيرهم تانيه تاني اكتر ليه وليه ازاي كيف هي هو طب وموضعها'.split(' '));
 const follow=qt.length>0&&qt.length<=2&&qt.every(t=>followWords.has(t));
 if(follow&&prevUser){qn=normWords(prevUser+' '+q);qt=tokens(qn)}
 const ex=existAsk(qn,qt);
 if(ex){
  const c=await content(env,u);
  const raw=String(q).replace(/[؟?،,.!:؛]+/g,' ').split(/\s+/).filter(w=>w.length>1&&!/^(هل|في|فيه|عن|على|يوجد|توجد|هناك|حصة|حصص|درس|دروس|موجود)$/.test(w));
  const a=scrub(answerExist(c,ex.topic,raw.join(' ')));
  await save(env,u,'user',q);await save(env,u,'bot',a);
  return json({a,via:'exist'});
 }
 const ck=countKind(qn);
 if(ck.countQ||ck.listQ||(follow&&/عدد الحصص|آخر الحصص|لم تُنشر حصص/.test(prevBot))){
  const c=await content(env,u);
  const a=scrub((follow&&/عدد الحصص|آخر الحصص/.test(prevBot))?answerList(c):(ck.countQ?answerCounts(c,qn,c.us):answerList(c)));
  await save(env,u,'user',q);await save(env,u,'bot',a);
  return json({a,via:ck.countQ?'count':'list'});
 }
 const da=await dataAnswer(env,u,qn);
 if(da){await save(env,u,'user',q);await save(env,u,'bot',da);return json({a:da,via:'data'})}
 const kb=await rest(env,u,'bot_kb?select=id,title,keywords,answer');
 const list=Array.isArray(kb)?kb:[];
 const qc=conceptsOf(qt);
 const scored=list.map(k=>{
  const hay=normWords(k.title+' '+k.keywords),hw=hay.split(' ');
  const phrase=qn.length>=5&&(' '+hay+' ').includes(' '+qn+' ');
  const ec=conceptsOf(hw);
  let s=0,m=0;
  for(const t of qt){
   if(hw.includes(t)){s+=w(t);m++}
   else if(t.length>=4&&hw.some(h=>ed(h,t)<=1)){s+=w(t)*.6;m+=.5}
  }
  let cm=0;for(const c of qc){if(ec.has(c)){cm++;s+=1.6}}
  const tot=qt.reduce((a,t)=>a+w(t),0)||1;
  return {k,s:s+(phrase?5:0),m,cm,ratio:s/tot,phrase};
 }).sort((a,b)=>b.s-a.s);
 const top=scored[0];
 const sure=!!top&&(top.phrase||(top.cm>=2&&top.ratio>=.45)||(top.m>=2&&top.ratio>=.45)||(top.m>=1&&top.ratio>=.7)||(top.cm>=1&&top.ratio>=.6));
 await save(env,u,'user',q);
 if(sure){const a1=scrub(top.k.answer);await save(env,u,'bot',a1);return json({a:a1,via:'kb'})}
 const lim=await rpc(env,'fn_usage',{p_kind:'bot',p_limit:BOT_LIMIT});
 if(!lim.data){await save(env,u,'bot',SAY.limit);return json({a:SAY.limit,limit:true})}
 const cands=scored.slice(0,6).filter(x=>x.s>0).map((x,i)=>(i+1)+') '+x.k.title+': '+x.k.answer).join('\n');
 const ctx=await platform(env,u);
 const sys='أنت مساعد منصة تعليمية لمادة اللغة العربية للمرحلة الإعدادية. اجب بالعربية الفصحى فقط، بإيجاز ووضوح، دون أي لهجة عامية. اعتمد في إجابتك على ما يرد في «المعلومات» و«محتوى المنصة» فقط، ولا تضف معلومة من عندك. إن لم تجد الإجابة فيهما فاكتب في أول سطر: لا_أعرف. اختم إجابتك بسطرين: سطر يبدأ بـ PICK ثم رقم المعلومة الأنسب أو 0، وسطر يبدأ بـ CANON ثم صياغة فصيحة قصيرة للسؤال.';
 const hist=th.filter(m=>m.role!=='teacher').slice(-4).map(m=>(m.role==='user'?'الطالب: ':'المساعد: ')+String(m.body).slice(0,120)).join('\n');
 const usr='آخر ما دار في المحادثة:\n'+(hist||'(لا شيء)')+'\n\nالمعلومات:\n'+(cands||'(لا توجد)')+'\n\nمحتوى المنصة:\n'+(ctx||'(لا يوجد محتوى منشور بعد)')+'\n\nسؤال الطالب: '+q;
 let resp='';try{resp=await ai(env,[{role:'system',content:sys},{role:'user',content:usr}],450)}catch(e){resp=''}
 const pick=parseInt(((resp.match(/PICK[^0-9]*(\d+)/i)||[])[1])||'0',10);
 const canon=((resp.match(/CANON[:\s]*(.+)/i)||[])[1]||'').trim().slice(0,200);
 const body=resp.split('\n').filter(l=>!/^\s*(PICK|CANON)\b/i.test(l)).join('\n').replace(/لا_أعرف/g,'').trim();
 let answer='';
 if(pick>0&&scored[pick-1])answer=scored[pick-1].k.answer;
 else if(body&&body.length>1)answer=body;
 if(answer){const a2=scrub(answer);await save(env,u,'bot',a2);return json({a:a2,via:pick>0?'ai-pick':'ai'})}
 const key=tokens(normWords(canon||q)).slice(0,6).sort().join(' ')||qn.slice(0,60);
 await rpc(env,'fn_ask',{p_user:u.id,p_q:q,p_key:key});
 await save(env,u,'bot',SAY.unknown);
 return json({a:SAY.unknown,unknown:true});
}
