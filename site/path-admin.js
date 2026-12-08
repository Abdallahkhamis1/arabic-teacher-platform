/* تبويب المسار التعليمي في لوحة المعلم: شروط فتح الحصص وإضافة أسئلة */
(function(){
const tabs=document.querySelector('.admin-tabs'),tb=document.getElementById('tb');
if(!tabs||!tb)return;
const a=document.createElement('a');a.href='#';a.dataset.t='p';a.textContent='المسار التعليمي';tabs.appendChild(a);
const sec=document.createElement('section');sec.id='tp';sec.hidden=true;
sec.innerHTML='<div class="panel"><h3>شروط فتح الحصص</h3><p class="note">اختر الحصة اللي عايز تقفلها، وحدد الحصة والاختبار اللي لازم الطالب ينجح فيهم الأول. النجاح = 50% أو أكثر.</p></div><div id="pathTree"><div class="empty-state">جارٍ التحميل…</div></div>';
tb.parentNode.insertBefore(sec,tb);
tabs.querySelectorAll('a').forEach(x=>x.addEventListener('click',()=>{if(x!==a)sec.hidden=true}));
a.addEventListener('click',e=>{e.preventDefault();['tc','ts','tq','te','tb'].forEach(id=>{const el=document.getElementById(id);if(el)el.hidden=true});sec.hidden=false;loadPath()});
let TREE=[],QUIZZES=[];
const esc=APP.esc;
function condForm(l,u){
 const opts=(u.lessons||[]).filter(x=>x.id!==l.id).map(x=>'<option value="'+x.id+'"'+(x.id===l.requires_lesson_id?' selected':'')+'>'+esc(x.title)+'</option>').join('');
 return '<div class="field"><label>الحصة المطلوب اجتيازها قبل فتح هذه</label><select class="cd-req"><option value="">— بدون شرط (مفتوحة دائمًا) —</option>'+opts+'</select></div>'+
 '<div class="field"><label>الاختبار المطلوب</label><select class="cd-quiz"><option value="">بدون اختبار: يكفي إنهاء الدرس</option></select></div>'+
 '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-p btn-sm cd-save">حفظ الشرط</button><button class="btn btn-g btn-sm cd-clear">إلغاء الشرط</button></div>';
}
function addQForm(l){
 return '<div class="field"><label>نص السؤال</label><textarea class="aq-q" placeholder="اكتب السؤال هنا"></textarea></div>'+
 '<div class="field"><label>الاختيارات</label><input class="aq-o" placeholder="الاختيار الأول"><input class="aq-o" placeholder="الاختيار الثاني" style="margin-top:6px"><input class="aq-o" placeholder="الاختيار الثالث" style="margin-top:6px"><input class="aq-o" placeholder="الاختيار الرابع" style="margin-top:6px"></div>'+
 '<div class="field"><label>الإجابة الصحيحة</label><select class="aq-c"><option value="0">الأول</option><option value="1">الثاني</option><option value="2">الثالث</option><option value="3">الرابع</option></select></div>'+
 '<button class="btn btn-p btn-sm aq-save">حفظ السؤال</button>';
}
async function loadPath(){
 const t=document.getElementById('pathTree');
 const [tr,qz]=await Promise.all([sb.rpc('admin_path_tree'),sb.from('quizzes').select('id,title,lesson_id')]);
 if(tr.error){t.innerHTML='<div class="empty-state">تعذّر تحميل المسار الآن.</div>';return}
 TREE=tr.data||[];QUIZZES=qz.data||[];
 if(!TREE.length){t.innerHTML='<div class="empty-state">أضف وحدات وحصص أولاً من تبويب المحتوى.</div>';return}
 t.innerHTML=TREE.map(u=>'<div class="panel"><h3>'+esc(APP.gradeName(u.grade)+' · '+u.title)+'</h3>'+
  ((u.lessons||[]).length?(u.lessons||[]).map(l=>{const locked=!!l.requires_lesson_id;
   return '<div class="lesson-row" style="flex-wrap:wrap;align-items:flex-start"><span class="tt" style="flex:1;min-width:180px"><b>'+esc(l.title)+'</b> <span class="tag '+(locked?'warn':'mute')+'">'+(locked?'مقفولة':'مفتوحة')+'</span><br><small class="note">'+(l.questions||0)+' سؤال'+(locked?' · تتطلب: '+esc(l.requires_title||'')+(l.prereq_quiz_title?' · اختبار «'+esc(l.prereq_quiz_title)+'»':' · إنهاء الدرس'):'')+'</small></span>'+
   '<span style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn btn-g btn-sm" data-cond="'+l.id+'">إعداد الشروط</button><button class="btn btn-p btn-sm" data-addq="'+l.id+'">إضافة سؤال</button></span>'+
   '<div id="cd-'+l.id+'" hidden style="width:100%;margin-top:10px;border-top:1px dashed #e3d3b7;padding-top:10px">'+condForm(l,u)+'</div>'+
   '<div id="aq-'+l.id+'" hidden style="width:100%;margin-top:10px;border-top:1px dashed #e3d3b7;padding-top:10px">'+addQForm(l)+'</div></div>'}).join('')
   :'<p class="empty">لا توجد حصص في هذه الوحدة.</p>')+'</div>').join('');
 wire();
}
function wire(){
 document.querySelectorAll('[data-cond]').forEach(b=>{
  const id=b.dataset.cond,box=document.getElementById('cd-'+id);
  b.onclick=()=>{box.hidden=!box.hidden;if(!box.hidden)fillQuiz(id)};
  const req=box.querySelector('.cd-req');
  if(req)req.onchange=()=>fillQuiz(id);
  box.querySelector('.cd-save').onclick=async()=>{
   const r=req.value,q=box.querySelector('.cd-quiz').value;
   const btn=box.querySelector('.cd-save');btn.disabled=true;
   const {error}=r?await sb.rpc('admin_set_prereq',{p_lesson:id,p_requires:r,p_quiz:q||null}):await sb.rpc('admin_clear_prereq',{p_lesson:id});
   btn.disabled=false;
   if(error)return APP.toast('تعذّر حفظ الشرط');
   APP.toast(r?'تم حفظ الشرط':'أصبحت الحصة مفتوحة بدون شرط');loadPath()};
  box.querySelector('.cd-clear').onclick=async()=>{
   const {error}=await sb.rpc('admin_clear_prereq',{p_lesson:id});
   if(error)return APP.toast('تعذّر إلغاء الشرط');
   APP.toast('أُلغي الشرط');loadPath()};
 });
 document.querySelectorAll('[data-addq]').forEach(b=>{
  const id=b.dataset.addq,box=document.getElementById('aq-'+id);
  b.onclick=()=>{box.hidden=!box.hidden};
  box.querySelector('.aq-save').onclick=async()=>{
   const q=box.querySelector('.aq-q').value.trim();
   const opts=Array.from(box.querySelectorAll('.aq-o')).map(i=>i.value.trim());
   const c=+box.querySelector('.aq-c').value;
   if(q.length<3)return APP.toast('اكتب نص السؤال');
   if(opts.filter(Boolean).length<2)return APP.toast('اكتب اختيارين على الأقل');
   const clean=opts.map((o,i)=>o||('اختيار '+(i+1)));
   const btn=box.querySelector('.aq-save');btn.disabled=true;btn.textContent='جارٍ الحفظ…';
   const lesson=TREE.flatMap(u=>u.lessons||[]).find(x=>x.id===id)||{};
   let quizId=lesson.quiz_id;
   if(!quizId){
    const {data:z,error:ze}=await sb.from('quizzes').insert({lesson_id:id,title:'اختبار: '+(lesson.title||'الحصة'),time_limit_minutes:10,require_watch:true}).select('id').single();
    if(ze){btn.disabled=false;btn.textContent='حفظ السؤال';return APP.toast('تعذّر إنشاء اختبار للحصة')}
    quizId=z.id;
   }
   const {data:cnt}=await sb.from('quiz_questions').select('id').eq('quiz_id',quizId);
   const {error}=await sb.from('quiz_questions').insert({quiz_id:quizId,q,options:clean,correct_index:c,pos:(cnt||[]).length});
   btn.disabled=false;btn.textContent='حفظ السؤال';
   if(error)return APP.toast('تعذّر حفظ السؤال');
   APP.toast('أُضيف السؤال إلى اختبار الحصة');loadPath();
  };
 });
}
function fillQuiz(lessonId){
 const box=document.getElementById('cd-'+lessonId);if(!box)return;
 const req=box.querySelector('.cd-req').value,qs=box.querySelector('.cd-quiz');
 const cur=qs.value;
 qs.innerHTML='<option value="">بدون اختبار: يكفي إنهاء الدرس</option>'+
  QUIZZES.filter(q=>q.lesson_id===req).map(q=>'<option value="'+q.id+'">'+esc(q.title)+'</option>').join('');
 const lesson=TREE.flatMap(u=>u.lessons||[]).find(x=>x.id===lessonId)||{};
 if(cur)qs.value=cur;else if(lesson.prereq_quiz_id)qs.value=lesson.prereq_quiz_id;
}
window.loadPath=loadPath;
})();
