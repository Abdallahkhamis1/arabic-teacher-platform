if('serviceWorker' in navigator){try{navigator.serviceWorker.register('/sw.js',{scope:'/'}).catch(()=>{})}catch(e){}}
const sb=supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,storage:window.localStorage,flowType:'pkce'}});

const PWA={
 deferred:null,
 mobile:()=>matchMedia('(pointer: coarse)').matches&&Math.min(innerWidth,innerHeight)<=820,
 standalone:()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true,
 seen(){try{return sessionStorage.getItem('ak-pwa')==='1'}catch(e){return false}},
 hide(){const b=document.getElementById('pwab');if(b)b.remove()},
 show(){
  if(!PWA.mobile()||PWA.standalone()||PWA.seen()||document.getElementById('pwab'))return;
  try{sessionStorage.setItem('ak-pwa','1')}catch(e){}
  const ios=/iPad|iPhone|iPod/.test(navigator.userAgent);
  const d=document.createElement('div');d.id='pwab';d.className='pwab';
  d.innerHTML=`<div class="pwat"><b>نزّل المنصة كتطبيق على موبايلك</b><small>${PWA.deferred?'افتحها من شاشتك مباشرة، أسرع وأسهل.':(ios?'من زر المشاركة في سفاري اختر «إضافة إلى الشاشة الرئيسية».':'افتح قائمة المتصفح واختر «إضافة إلى الشاشة الرئيسية».')}</small></div>
   ${PWA.deferred?'<button class="btn btn-p btn-sm" id="pwai">تثبيت</button>':''}<button class="pwax" id="pwax" aria-label="إغلاق">×</button>`;
  document.body.appendChild(d);
  document.getElementById('pwax').onclick=()=>PWA.hide();
  const i=document.getElementById('pwai');
  if(i)i.onclick=async()=>{try{await PWA.deferred.prompt();await PWA.deferred.userChoice}catch(e){}PWA.deferred=null;PWA.hide()};
 }
};
addEventListener('beforeinstallprompt',e=>{e.preventDefault();PWA.deferred=e;setTimeout(PWA.show,900)});
addEventListener('load',()=>setTimeout(PWA.show,2000));
addEventListener('appinstalled',()=>PWA.hide());
const APP={
async hydrateAvatars(){document.querySelectorAll('[data-avp]').forEach(async el=>{const pth=el.getAttribute('data-avp');if(!pth)return;
  try{const {data}=await sb.storage.from('avatars').createSignedUrl(pth,3600);
   if(data&&data.signedUrl){el.style.backgroundImage='url('+data.signedUrl+')';el.style.backgroundSize='cover';el.style.backgroundPosition='center';el.style.color='transparent'}}catch(e){}})},
esc:s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
qp:k=>new URLSearchParams(location.search).get(k),
gradeName:g=>({1:'الصف الأول الإعدادي',2:'الصف الثاني الإعدادي',3:'الصف الثالث الإعدادي'}[g]||''),
fmt:d=>new Date(d).toLocaleDateString('ar-EG',{year:'numeric',month:'long',day:'numeric'}),
toast(m){let t=document.createElement('div');t.className='toast';t.textContent=m;document.body.appendChild(t);setTimeout(()=>t.remove(),3500)},
async me(needAdmin){
 const here=location.pathname.split('/').pop()+location.search;
 const {data:{session}}=await sb.auth.getSession();
 if(!session){
  let s2=null;try{const r=await sb.auth.refreshSession();s2=r&&r.data&&r.data.session}catch(e){}
  if(!s2){try{localStorage.setItem('ak-next',here)}catch(e){}location.href='login.html?next='+encodeURIComponent(here);return null}
 }
 const {data:{session:ses}}=await sb.auth.getSession();
 const {data:p}=await sb.from('profiles').select('*').eq('id',ses.user.id).single();
 if(!p){await sb.auth.signOut();location.href='login.html';return null}
 if(p.blocked){await sb.auth.signOut();location.href='login.html?blocked=1';return null}
 if(needAdmin&&p.role!=='admin'){location.href='lessons.html';return null}
 p.email=ses.user.email;p.verified=!!ses.user.email_confirmed_at||p.role==='admin';return p},
gate(p,box){
 if(!p||p.verified)return false;
 const d=typeof box==='string'?document.getElementById(box):box;if(!d)return true;
 d.innerHTML='<div class="panel"><h3>أكّد بريدك أولًا</h3><p>أرسلنا رسالة إلى بريدك، ولا تُفتح الدروس والاختبارات قبل تأكيد العنوان.</p><button class="btn btn-p btn-sm" id="vgate">إعادة إرسال رسالة التأكيد</button></div>';
 const b=document.getElementById('vgate');if(b)b.onclick=async()=>{const {error}=await sb.auth.resend({type:'signup',email:p.email});APP.toast(error?'تعذّر الإرسال، حاول بعد قليل':'أُرسلت الرسالة مرة أخرى')};
 return true},
bot(){
 if(document.getElementById('botfab'))return;
 const f=document.createElement('button');f.id='botfab';f.className='botfab';f.textContent='مساعد المنصة';
 const bk=document.createElement('div');bk.className='botback';bk.hidden=true;
 const w=document.createElement('div');w.className='botbox';w.hidden=true;
 w.innerHTML='<div class="bothead"><span>مساعد المنصة</span><button class="botx" id="botx" aria-label="إغلاق">×</button></div><div class="botmsgs" id="botmsgs"></div><div class="botin"><input id="botq" maxlength="300" placeholder="اكتب سؤالك"><button class="btn btn-p btn-sm" id="botgo">إرسال</button></div>';
 const fx=document.createElement('button');fx.className='fabx';fx.setAttribute('aria-label','إخفاء زر المساعد');fx.textContent='×';
 const fw=document.createElement('div');fw.className='fabwrap';fw.append(f,fx);
 document.body.append(bk,fw,w);
 APP.openBot=()=>open(true);
 try{if(sessionStorage.getItem('ak-bot-fab')==='0')fw.hidden=true}catch(e){}
 fx.onclick=e=>{e.stopPropagation();fw.hidden=true;try{sessionStorage.setItem('ak-bot-fab','0')}catch(e){}};
 const open=v=>{w.hidden=!v;bk.hidden=!v;document.body.classList.toggle('botopen',v);if(v)load()};
 f.onclick=()=>open(w.hidden);bk.onclick=()=>open(false);
 document.getElementById('botx').onclick=()=>open(false);
 const msgs=()=>document.getElementById('botmsgs');
 const add=(t,c)=>{const d=document.createElement('div');d.className='bm '+c;d.textContent=t;msgs().appendChild(d);msgs().scrollTop=1e6;return d};
 let done=false;
 const load=async()=>{if(done)return;done=true;msgs().innerHTML='';
  try{const {data}=await sb.from('bot_msgs').select('role,body').order('created_at').limit(60);
   if(data&&data.length){data.forEach(m=>add(m.body,m.role==='user'?'me':'bot'));return}
  }catch(e){}
  add('أهلًا بك. أنا مساعد المنصة. اسألني عن الحصص والملفات والاختبارات والتسجيل، وإن لم أعرف الإجابة سجّلتُ سؤالك ليعرضه المدرس ويجيب عنه.','bot')};
 const go=async()=>{const q=botq.value.trim();if(!q)return;botq.value='';add(q,'me');const th=add('...','bot');botgo.disabled=true;
  try{const {data:{session}}=await sb.auth.getSession();const r=await fetch('/api/bot',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token},body:JSON.stringify({q})});const j=await r.json();th.textContent=j.a||'تعذّر الرد الآن، حاول لاحقًا.'}catch(e){th.textContent='تعذّر الرد الآن، حاول لاحقًا.'}botgo.disabled=false};
 botgo.onclick=go;botq.onkeydown=e=>{if(e.key==='Enter')go()}},
wireLogout(){APP.bot();document.querySelectorAll('[data-logout]').forEach(b=>b.onclick=async e=>{e.preventDefault();await sb.auth.signOut();location.href='index.html'})},
side(p,active){
 const a=p.role==='admin';
 const ini=(p.full_name||'').trim().split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]).join('');
 const avu=p.avatar_path||'';
 const avst=avu?' data-avp="'+APP.esc(avu)+'"':'';
 setTimeout(()=>APP.hydrateAvatars(),0);
 const brand=a?`<a class="brand" href="index.html"><img class="mark-photo" src="${p.avatar_path?sb.storage.from('avatars').getPublicUrl(p.avatar_path).data.publicUrl:'teacher-480.jpg'}" alt="الأستاذ عبدالله خميس" width="42" height="42"><span class="brand-t">الأستاذ عبدالله خميس</span></a>`
  :`<a class="brand" href="lessons.html"><span class="mark" aria-hidden="true"${avst}>${APP.esc(ini||'ط')}</span><span class="brand-t">${APP.esc(p.full_name||'')}</span></a>`;
 return `<aside class="side">${brand}
 <nav class="snav-row">
 ${a?'<a class="snav '+(active==='admin'?'on':'')+'" href="admin.html">لوحة المدرس</a>':'<a class="snav '+(active==='lessons'?'on':'')+'" href="lessons.html">الدروس</a><a class="snav '+(active==='questions'?'on':'')+'" href="questions.html">الأسئلة</a><a class="snav '+(active==='results'?'on':'')+'" href="results.html">نتائجي</a>'}
 <a class="snav ${active==='settings'?'on':''}" href="settings.html">الإعدادات</a>
 </nav>${a?'':`<span class="avatar side-av" id="sideav" aria-hidden="true"${avst}>${APP.esc(ini||'ط')}</span>`}
 <div class="sep"></div><a class="snav" href="#" data-logout>تسجيل الخروج</a></aside>`}
};
