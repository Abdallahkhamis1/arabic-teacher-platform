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
const w=t=>t.length>=4?1.5:1.1;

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
export async function onRequestPost({request,env}){
 const u=await who(request,env);if(!u)return json({error:'auth'},401);
 let q='';try{q=String((await request.json()).q||'').trim().slice(0,300)}catch(e){return json({error:'bad'},400)}
 if(q.length<2)return json({a:SAY.short});
 const qn=normWords(q),qt=tokens(qn);
 const kb=await rest(env,u,'bot_kb?select=id,title,keywords,answer');
 const list=Array.isArray(kb)?kb:[];
 const scored=list.map(k=>{
  const hay=normWords(k.title+' '+k.keywords),hw=hay.split(' ');
  const phrase=qn.length>=5&&(' '+hay+' ').includes(' '+qn+' ');
  let s=0,m=0;
  for(const t of qt){
   if(hw.includes(t)){s+=w(t);m++}
   else if(t.length>=4&&hw.some(h=>ed(h,t)<=1)){s+=w(t)*.6;m+=.5}
  }
  const tot=qt.reduce((a,t)=>a+w(t),0)||1;
  return {k,s:s+(phrase?5:0),m,ratio:s/tot,phrase};
 }).sort((a,b)=>b.s-a.s);
 const top=scored[0];
 const sure=!!top&&(top.phrase||(top.m>=2&&top.ratio>=.45)||(top.m>=1&&top.ratio>=.7));
 await save(env,u,'user',q);
 if(sure){await save(env,u,'bot',top.k.answer);return json({a:top.k.answer,via:'kb'})}
 const lim=await rpc(env,'fn_usage',{p_kind:'bot',p_limit:BOT_LIMIT});
 if(!lim.data){await save(env,u,'bot',SAY.limit);return json({a:SAY.limit,limit:true})}
 const cands=scored.slice(0,6).filter(x=>x.s>0).map((x,i)=>(i+1)+') '+x.k.title+': '+x.k.answer).join('\n');
 const ctx=await platform(env,u);
 const sys='أنت مساعد منصة تعليمية لمادة اللغة العربية للمرحلة الإعدادية. اجب بالعربية الفصحى فقط، بإيجاز ووضوح، دون أي لهجة عامية. اعتمد في إجابتك على ما يرد في «المعلومات» و«محتوى المنصة» فقط، ولا تضف معلومة من عندك. إن لم تجد الإجابة فيهما فاكتب في أول سطر: لا_أعرف. اختم إجابتك بسطرين: سطر يبدأ بـ PICK ثم رقم المعلومة الأنسب أو 0، وسطر يبدأ بـ CANON ثم صياغة فصيحة قصيرة للسؤال.';
 const usr='المعلومات:\n'+(cands||'(لا توجد)')+'\n\nمحتوى المنصة:\n'+(ctx||'(لا يوجد محتوى منشور بعد)')+'\n\nسؤال الطالب: '+q;
 let resp='';try{resp=await ai(env,[{role:'system',content:sys},{role:'user',content:usr}],450)}catch(e){resp=''}
 const pick=parseInt(((resp.match(/PICK[^0-9]*(\d+)/i)||[])[1])||'0',10);
 const canon=((resp.match(/CANON[:\s]*(.+)/i)||[])[1]||'').trim().slice(0,200);
 const body=resp.split('\n').filter(l=>!/^\s*(PICK|CANON)\b/i.test(l)).join('\n').replace(/لا_أعرف/g,'').trim();
 let answer='';
 if(pick>0&&scored[pick-1])answer=scored[pick-1].k.answer;
 else if(body&&body.length>1)answer=body;
 if(answer){await save(env,u,'bot',answer);return json({a:answer,via:pick>0?'ai-pick':'ai'})}
 const key=tokens(normWords(canon||q)).slice(0,6).sort().join(' ')||qn.slice(0,60);
 await rpc(env,'fn_ask',{p_user:u.id,p_q:q,p_key:key});
 await save(env,u,'bot',SAY.unknown);
 return json({a:SAY.unknown,unknown:true});
}
