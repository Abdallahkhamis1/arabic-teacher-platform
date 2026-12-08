import {json,who} from './_lib.js';
import {tg,db,dbj,SH,SITE} from './_tg.js';
import {TPL} from './_tpl.js';

// يبعت درجة الاختبار للطالب على تليجرام بعد التسليم. يُنادى من صفحة الاختبار مرة واحدة لكل محاولة.
const ARD='٠١٢٣٤٥٦٧٨٩';
const ar=n=>String(n==null?'':n).replace(/[0-9]/g,d=>ARD[+d]);
const first=n=>String(n||'').trim().split(/\s+/).slice(0,2).join(' ');

export async function onRequestPost({request,env}){
  try{
    const u=await who(request,env);
    if(!u)return json({message:'غير مسموح.'},401);
    let b={};try{b=await request.json()}catch(e){}
    const qz=String(b.quiz_id||'');
    if(!/^[0-9a-f-]{36}$/.test(qz))return json({message:'اختبار غير صحيح.'},400);

    const [at]=await dbj(env,`quiz_attempts?select=id,score,total&user_id=eq.${u.id}&quiz_id=eq.${qz}`);
    if(!at)return json({message:'لا توجد محاولة مسلّمة لهذا الاختبار.'},404);

    const [lk]=await dbj(env,`telegram_links?select=chat_id&student_id=eq.${u.id}&verified_at=not.is.null&active=eq.true&chat_id=not.is.null`);
    if(!lk)return json({ok:true,sent:false,reason:'not_linked'});

    const ref='grade:'+at.id;
    const ins=await db(env,'telegram_sent?on_conflict=student_id,ref,kind',{method:'POST',headers:{Prefer:'resolution=ignore-duplicates,return=representation'},body:JSON.stringify([{student_id:u.id,ref,kind:'grade'}])});
    const got=await ins.json().catch(()=>[]);
    if(!Array.isArray(got)||!got.length)return json({ok:true,sent:false,reason:'already'});

    const [pr]=await dbj(env,`profiles?select=full_name&id=eq.${u.id}`);
    const [qr]=await dbj(env,`quizzes?select=id,title,lesson_id&id=eq.${qz}`);
    const [ls]=qr?await dbj(env,`lessons?select=id,title&id=eq.${qr.lesson_id}`):[];

    const pct=at.total?Math.round(at.score*100/at.total):0;
    const arr=TPL.grade;
    let idx=0;
    if(arr.length>1){
      const pr2=await fetch(env.SB_URL+'/rest/v1/rpc/tg_pick',{method:'POST',headers:SH(env),body:JSON.stringify({p_ref:ref,p_type:'grade',p_n:arr.length})});
      const v=await pr2.json().catch(()=>0);
      idx=Number.isInteger(v)?v:0;
    }
    const nm=first(pr&&pr.full_name)||'بطل';
    const title=(ls&&ls.title)||(qr&&qr.title)||'الحصة';
    const txt=arr[idx%arr.length]
      .split('{اسم_الطالب}').join(nm)
      .split('{اسم_الحصة}').join(title)
      .split('{الدرجة}').join(ar(at.score))
      .split('{من}').join(ar(at.total))
      .split('{النسبة}').join(ar(pct)+'%')
      .split('{الرابط}').join(SITE+'/results.html');

    const s=await tg(env,'sendMessage',{chat_id:lk.chat_id,text:txt,disable_web_page_preview:true});
    if(!s.ok){
      await db(env,`telegram_sent?student_id=eq.${u.id}&ref=eq.${encodeURIComponent(ref)}&kind=eq.grade`,{method:'DELETE'});
      if(s.code===403)await db(env,`telegram_links?student_id=eq.${u.id}`,{method:'PATCH',body:JSON.stringify({active:false})});
      return json({ok:false,sent:false,reason:'telegram'},502);
    }
    return json({ok:true,sent:true,mid:(s.j&&s.j.result&&s.j.result.message_id)||null});
  }catch(e){
    return json({message:'تعذّر إرسال الدرجة الآن.'},500);
  }
}
