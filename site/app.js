const sb=supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
const APP={
esc:s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
qp:k=>new URLSearchParams(location.search).get(k),
gradeName:g=>({1:'الصف الأول الإعدادي',2:'الصف الثاني الإعدادي',3:'الصف الثالث الإعدادي'}[g]||''),
fmt:d=>new Date(d).toLocaleDateString('ar-EG',{year:'numeric',month:'long',day:'numeric'}),
toast(m){let t=document.createElement('div');t.className='toast';t.textContent=m;document.body.appendChild(t);setTimeout(()=>t.remove(),3500)},
async me(needAdmin){
 const {data:{session}}=await sb.auth.getSession();
 if(!session){location.href='login.html';return null}
 const {data:p}=await sb.from('profiles').select('*').eq('id',session.user.id).single();
 if(!p||p.blocked){await sb.auth.signOut();location.href='login.html?blocked=1';return null}
 if(needAdmin&&p.role!=='admin'){location.href='dashboard.html';return null}
 p.email=session.user.email;return p},
bot(){
 if(document.getElementById('botfab'))return;
 const f=document.createElement('button');f.id='botfab';f.className='botfab';f.textContent='مساعد المنصة';
 const w=document.createElement('div');w.className='botbox';w.hidden=true;
 w.innerHTML='<div class="bothead">مساعد المنصة<small>أسئلة إدارية فقط</small></div><div class="botmsgs" id="botmsgs"><div class="bm bot">اسألني عن مواعيد المنصة أو تنظيمها. وإن لم تكن لديّ الإجابة، فسأسأل المدرس.</div></div><div class="botin"><input id="botq" maxlength="300" placeholder="اكتب سؤالك"><button class="btn btn-p btn-sm" id="botgo">إرسال</button></div>';
 document.body.append(f,w);f.onclick=()=>{w.hidden=!w.hidden};
 const add=(t,c)=>{const d=document.createElement('div');d.className='bm '+c;d.textContent=t;botmsgs.appendChild(d);botmsgs.scrollTop=1e6;return d};
 const go=async()=>{const q=botq.value.trim();if(!q)return;botq.value='';add(q,'me');const th=add('...','bot');botgo.disabled=true;
  try{const {data:{session}}=await sb.auth.getSession();const r=await fetch('/api/bot',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token},body:JSON.stringify({q})});const j=await r.json();th.textContent=j.a||'تعذّر الرد الآن، حاول لاحقًا.'}catch(e){th.textContent='تعذّر الرد الآن، حاول لاحقًا.'}botgo.disabled=false};
 botgo.onclick=go;botq.onkeydown=e=>{if(e.key==='Enter')go()}},
wireLogout(){APP.bot();document.querySelectorAll('[data-logout]').forEach(b=>b.onclick=async e=>{e.preventDefault();await sb.auth.signOut();location.href='index.html'})},
side(p,active){
 const a=p.role==='admin';
 return `<aside class="side"><a class="brand" href="index.html"><img class="mark-photo" src="teacher-480.jpg" alt="الأستاذ عبدالله خميس" width="42" height="42"><span class="brand-t">الأستاذ عبدالله خميس</span></a>
 <a class="snav ${active==='home'?'on':''}" href="dashboard.html">الرئيسية</a>
 ${a?'<a class="snav '+(active==='admin'?'on':'')+'" href="admin.html">لوحة المدرس</a>':''}
 <div class="sep"></div><a class="snav" href="#" data-logout>تسجيل الخروج</a></aside>`}
};
