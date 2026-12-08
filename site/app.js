window.AK_VER='v4-r2';
/* تحديث تلقائي هادئ: أي نشر جديد يوصل من أول فتحة، من غير ما يقطع المستخدم وهو بيكتب */
if('serviceWorker' in navigator){
 (function(){
  var KEY='ak-sw-reload',hadCtrl=!!navigator.serviceWorker.controller,reloading=false;
  function busy(){
   var a=document.activeElement,t=a&&a.tagName;
   if(t==='INPUT'||t==='TEXTAREA'||t==='SELECT')return true;
   if(document.querySelector('.akm-ov'))return true;
   if(document.body&&document.body.classList.contains('botopen'))return true;
   return false;
  }
  function once(){
   if(reloading)return;
   try{if(sessionStorage.getItem(KEY))return}catch(e){}
   reloading=true;try{sessionStorage.setItem(KEY,'1')}catch(e){}
   location.reload();
  }
  function whenIdle(){
   if(!busy()){once();return}
   var tries=0;
   (function poll(){if(!busy()){once();return}tries++;if(tries<45)setTimeout(poll,4000)})();
  }
  navigator.serviceWorker.addEventListener('message',function(e){
   if(e.data&&e.data.type==='sw-updated')whenIdle();
  });
  navigator.serviceWorker.addEventListener('controllerchange',function(){if(hadCtrl)whenIdle()});
  try{
   navigator.serviceWorker.register('/sw.js',{scope:'/',updateViaCache:'none'}).then(function(reg){
    try{reg.update()}catch(e){}
    setInterval(function(){try{reg.update()}catch(e){}},60*60*1000);
   }).catch(function(){});
  }catch(e){}
  setTimeout(function(){try{sessionStorage.removeItem(KEY)}catch(e){}},10000);
 })();
}
const sb=supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,storage:window.localStorage,flowType:'pkce'}});

const PWA={
 deferred:null,
 mobile:()=>matchMedia('(pointer: coarse)').matches&&Math.min(innerWidth,innerHeight)<=820,
 standalone:()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true,
 seen(){try{return localStorage.getItem('ak-pwa')==='1'}catch(e){return false}},
 hide(){const b=document.getElementById('pwab');if(b)b.remove()},
 show(){
  if(/\/admin(\.html)?$/.test(location.pathname))return;
  if(!PWA.mobile()||PWA.standalone()||PWA.seen()||document.getElementById('pwab'))return;
  try{localStorage.setItem('ak-pwa','1')}catch(e){}
  const ios=/iPad|iPhone|iPod/.test(navigator.userAgent);
  const d=document.createElement('div');d.id='pwab';d.className='pwab';
  d.innerHTML=`<div class="pwat"><b>نزّل المنصة كتطبيق على موبايلك</b><small>${PWA.deferred?'افتحها من شاشتك مباشرة، أسرع وأسهل.':(ios?'من زر المشاركة في سفاري اختر «إضافة إلى الشاشة الرئيسية».':'افتح قائمة المتصفح واختر «إضافة إلى الشاشة الرئيسية».')}</small></div>
   ${PWA.deferred?'<button class="btn btn-p btn-sm" id="pwai">تثبيت</button>':''}<button class="pwax" id="pwax" aria-label="إغلاق">×</button>`;
  document.body.appendChild(d);setTimeout(()=>{try{d.remove()}catch(e){}},9000);
  document.getElementById('pwax').onclick=()=>PWA.hide();
  const i=document.getElementById('pwai');
  if(i)i.onclick=async()=>{try{await PWA.deferred.prompt();await PWA.deferred.userChoice}catch(e){}PWA.deferred=null;PWA.hide()};
 }
};
addEventListener('beforeinstallprompt',e=>{e.preventDefault();PWA.deferred=e;setTimeout(PWA.show,900)});
addEventListener('load',()=>setTimeout(PWA.show,2000));
addEventListener('appinstalled',()=>PWA.hide());

const ICO={
 dash:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
 book:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
 quiz:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>',
 ask:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.6 8.6 0 0 1-3.4-.7L3 21l1.8-5.4A8.4 8.4 0 0 1 12 3.1a8.4 8.4 0 0 1 9 8.4z"/></svg>',
 chart:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="M7 15l3-4 3 3 4-6"/></svg>',
 users:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9.5" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9"/></svg>',
 gear:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
 home:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/></svg>',
 out:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/></svg>',
 menu:'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
};

const APP={
async hydrateAvatars(){document.querySelectorAll('[data-avp]').forEach(async el=>{const pth=el.getAttribute('data-avp');if(!pth)return;
  try{const {data}=await sb.storage.from('avatars').createSignedUrl(pth,3600);
   if(data&&data.signedUrl){el.style.backgroundImage='url('+data.signedUrl+')';el.style.backgroundSize='cover';el.style.backgroundPosition='center';el.style.color='transparent'}}catch(e){}})},
esc:s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
qp:k=>new URLSearchParams(location.search).get(k),
gradeName:g=>({1:'الصف الأول الإعدادي',2:'الصف الثاني الإعدادي',3:'الصف الثالث الإعدادي'}[g]||''),
fmt:d=>new Date(d).toLocaleDateString('ar-EG',{year:'numeric',month:'long',day:'numeric'}),
toast(m){let s=String(m==null?'':m).trim();if(!s||/^(undefined|null|nan|false|\[object object\])$/i.test(s))s='تم تنفيذ الطلب.';let t=document.createElement('div');t.className='toast';t.textContent=s;document.body.appendChild(t);setTimeout(()=>t.remove(),3500)},
/* مسار داخلي فقط: يمنع تحويل الدخول إلى موقع خارجي */
safeNext(v){v=String(v||'').trim();if(!v)return '';if(/^[a-z][a-z0-9+.-]*:/i.test(v)||v.startsWith('//'))return '';if(/[\r\n]/.test(v))return '';
  if(!/^[\w./?=&%#-]+$/.test(v))return '';if(/^(login|index)(\.html)?/i.test(v.replace(/^\.?\//,'')))return '';return v.replace(/^\.?\//,'')},
home(p){const r=p&&p.role;if(r==='admin')return 'admin.html';if(r==='parent')return 'parent.html';return 'lessons.html'},
roleName(p){const r=p&&p.role;return r==='admin'?'معلم اللغة العربية':(r==='parent'?'ولي أمر':'طالب')},
ring(pct,cls){pct=Math.max(0,Math.min(100,Math.round(pct||0)));
  return `<div class="ring ${cls||''}" style="--p:${pct}"><div class="rv"><b>${pct}%</b><small>${pct>=85?'ممتاز':pct>=70?'جيد جدًا':pct>=50?'جيد':'بداية'}</small></div></div>`},
initials(name){return (String(name||'').trim().split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]).join(''))||'ط'},
async me(needAdmin){
 const here=location.pathname.split('/').pop()+location.search;
 const {data:{session}}=await sb.auth.getSession();
 if(!session){
  let s2=null;try{const r=await sb.auth.refreshSession();s2=r&&r.data&&r.data.session}catch(e){}
  if(!s2){try{localStorage.setItem('ak-next',here)}catch(e){}location.href='login.html?next='+encodeURIComponent(here);return null}
 }
 const {data:{session:ses}}=await sb.auth.getSession();
 const [{data:p},sv]=await Promise.all([sb.from('profiles').select('*').eq('id',ses.user.id).single(),sb.rpc('session_valid')]);
 if(sv&&sv.data===false){try{await sb.auth.signOut()}catch(e){}location.href='login.html?kicked=1';return null}
 if(!p){await sb.auth.signOut();location.href='login.html';return null}
 if(p.full_name)p.full_name=akNameFix(p.full_name);
 if(p.blocked){await sb.auth.signOut();location.href='login.html?blocked=1';return null}
 if(p.role!=='admin'){const chk=async()=>{const {data:ok}=await sb.rpc('session_valid');if(ok===false){try{await sb.auth.signOut()}catch(e){}location.href='login.html?kicked=1'}};if(!window.__sv)window.__sv=setInterval(chk,40000)}
 if(needAdmin&&p.role!=='admin'){location.href=APP.home(p);return null}
 const page=(location.pathname.split('/').pop()||'index').replace(/\.html$/,'')||'index';
 if(p.role==='student'&&page!=='telegram'&&page!=='settings'&&sessionStorage.getItem('ak-tgok')!==p.id){
  const [gs,gl]=await Promise.all([sb.from('tg_settings').select('v').eq('k','gate').maybeSingle(),sb.from('telegram_links').select('verified_at,active').eq('student_id',p.id).maybeSingle()]);
  const okl=!!(gl.data&&gl.data.verified_at&&gl.data.active);
  if(okl){try{sessionStorage.setItem('ak-tgok',p.id)}catch(e){}}
  else if(gs.data&&gs.data.v==='on'){location.href='telegram.html';return null}
 }
 if(p.role==='parent'&&!['parent','settings','results','progress','watch'].includes(page)){location.href='parent.html';return null}
 if(p.role!=='parent'&&page==='parent'){location.href=APP.home(p);return null}
 p.verified=true;return p},
gate(p,box){return false},
bot(){
 if(document.getElementById('botfab'))return;
 const f=document.createElement('button');f.id='botfab';f.className='botfab';f.innerHTML='<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>';f.setAttribute('aria-label','مساعد المنصة');f.title='مساعد المنصة';
 const bk=document.createElement('div');bk.className='botback';bk.hidden=true;
 const w=document.createElement('div');w.className='botbox';w.hidden=true;
 w.innerHTML='<div class="bothead"><span>مساعد المنصة</span><button class="botx" id="botx" aria-label="إغلاق">×</button></div><div class="botmsgs" id="botmsgs"></div><div class="botsug" id="botsug"><button type="button">درجاتي</button><button type="button">مستواي</button><button type="button">الحصص النازلة</button><button type="button">شفتها ولا لأ</button></div><div class="botin"><input id="botq" maxlength="300" placeholder="اكتب سؤالك"><button class="btn btn-p btn-sm" id="botgo">إرسال</button></div>';
 const fx=document.createElement('button');fx.className='fabx';fx.setAttribute('aria-label','إخفاء مساعد المنصة');fx.textContent='×';
 const fw=document.createElement('div');fw.className='fabwrap';fw.append(f,fx);{let ly=scrollY;addEventListener('scroll',()=>{const y=scrollY;if(y>ly+6&&y>80)fw.classList.add('away');else if(y<ly-6||y<80)fw.classList.remove('away');ly=y},{passive:true})}
 fx.onclick=e=>{e.stopPropagation();fw.hidden=true;try{localStorage.setItem('ak-bot-fab','0')}catch(x){}};
 APP.showBotFab=on=>{try{localStorage.setItem('ak-bot-fab',on?'1':'0')}catch(x){}fw.hidden=!on};
 document.body.append(bk,fw,w);
 APP.openBot=()=>open(true);
 try{if(localStorage.getItem('ak-bot-fab')==='0')fw.hidden=true}catch(e){}
 const open=v=>{w.hidden=!v;bk.hidden=!v;document.body.classList.toggle('botopen',v);if(v)load()};
 f.onclick=()=>open(w.hidden);bk.onclick=()=>open(false);
 document.getElementById('botx').onclick=()=>open(false);
 const msgs=()=>document.getElementById('botmsgs');
 const add=(t,c)=>{const d=document.createElement('div');d.className='bm '+c;d.textContent=t;msgs().appendChild(d);msgs().scrollTop=1e6;return d};
 let done=false;
 const load=async()=>{if(done)return;done=true;msgs().innerHTML='';
  try{const {data:{session:ss}}=await sb.auth.getSession();if(ss){const {data}=await sb.from('bot_msgs').select('role,body').order('created_at').limit(60);
   if(data&&data.length){data.forEach(m=>add(m.body,m.role==='user'?'me':'bot'));return}}
  }catch(e){}
  add('أهلًا بك. أنا مساعد المنصة. اسألني عن المنصة والتسجيل والصفوف والتواصل مع المدرس، وسأجيبك بما لديّ.','bot')};
 const go=async()=>{const q=botq.value.trim();if(!q)return;botq.value='';add(q,'me');const th=add('...','bot');botgo.disabled=true;
  try{const {data:{session}}=await sb.auth.getSession();const hd={'Content-Type':'application/json'};if(session)hd.Authorization='Bearer '+session.access_token;const r=await fetch('/api/bot',{method:'POST',headers:hd,body:JSON.stringify({q})});const j=await r.json();th.textContent=j.a||'تعذّر الرد الآن، حاول لاحقًا.'}catch(e){th.textContent='تعذّر الرد الآن، حاول لاحقًا.'}botgo.disabled=false};
 document.querySelectorAll('#botsug button').forEach(b=>b.onclick=()=>{if(botgo.disabled)return;botq.value=b.textContent;go()});
 botgo.onclick=go;botq.onkeydown=e=>{if(e.key==='Enter')go()}},
wireLogout(){APP.bot();document.querySelectorAll('[data-logout]').forEach(b=>b.onclick=async e=>{e.preventDefault();b.disabled=true;try{await sb.auth.signOut()}catch(err){}location.href='login.html'})},
side(p,active){
 const a=p.role==='admin',par=p.role==='parent';
 const ini=APP.initials(p.full_name);
 const avu=p.avatar_path||'';
 const avst=avu?' data-avp="'+APP.esc(avu)+'"':'';
 setTimeout(()=>APP.hydrateAvatars(),0);
 const logo=a?`<a class="brand" href="admin.html"><img class="mark-img" src="icon-192.png" alt="" width="38" height="38"><span class="brand-t">أ/ عبد الله خميس</span></a>`
  :`<a class="brand" href="${APP.home(p)}"><img class="mark-img" src="icon-192.png" alt="" width="38" height="38"><span class="brand-t">${APP.esc((APP.name(p.full_name||'')||'').split(/\s+/)[0]||'المنصة')}</span></a>`;
 const item=(href,label,icon,key)=>`<a class="snav ${active===key?'on':''}" href="${href}">${icon}<span>${label}</span></a>`;
 const grp=(t,html)=>html?`<span class="side-lbl">${t}</span><nav class="snav-row">${html}</nav>`:'';
 let main='',edu='',more='';
 if(a){
  main=item('admin.html','نظرة عامة',ICO.dash,'admin');
  edu=item('results.html','نتائج الطلاب',ICO.chart,'results')+item('progress.html','تطور المستوى',ICO.book,'progress')+item('watch.html','متابعة المشاهدة',ICO.quiz,'watch')+item('questions.html','رسائل الطلاب',ICO.ask,'questions');
  more=item('settings.html','الإعدادات',ICO.gear,'settings');
 }else if(par){
  main=item('parent.html','لوحة التحكم',ICO.home,'parent');
  edu=item('results.html','نتائج الابن',ICO.chart,'results')+item('progress.html','تطور المستوى',ICO.book,'progress')+item('watch.html','متابعة المشاهدة',ICO.quiz,'watch');
  more=item('settings.html','الإعدادات',ICO.gear,'settings');
 }else{
  main=item('lessons.html','لوحة التحكم',ICO.home,'lessons');
  edu=item('results.html','نتائجي',ICO.chart,'results')+item('progress.html','تطور مستواي',ICO.book,'progress')+item('watch.html','متابعة المشاهدة',ICO.quiz,'watch')+item('questions.html','اسأل المعلم',ICO.ask,'questions');
  more=item('settings.html','الإعدادات',ICO.gear,'settings');
 }
 const T={admin:'لوحة التحكم',lessons:'لوحة التحكم',parent:'بوابة ولي الأمر',results:(a?'نتائج الطلاب':(par?'نتائج الابن':'نتائجي')),progress:'تطور المستوى',watch:'متابعة المشاهدة',questions:'رسائل الطلاب',settings:'الإعدادات'};
 const title=T[active]||'لوحة التحكم';
 const prof=`<div class="side-prof"><span class="avatar"${avst}>${APP.esc(ini)}</span><div class="sp-b"><b>${APP.esc(APP.name(p.full_name||''))}</b><small>${a?'معلم اللغة العربية':(par?'ولي أمر':'طالب')}</small></div></div>`;
 setTimeout(()=>APP.wireShell(),0);
 return `<div class="mbar"><button class="mburger" id="mburger" aria-label="القائمة" aria-expanded="false">${ICO.menu}</button><b class="mtitle">${title}</b><span class="mspacer" aria-hidden="true"></span></div>
 <div class="mscrim" id="mscrim" hidden></div>
 <aside class="side">${logo}
  ${grp('الرئيسية',main)}
  ${grp('التعليم',edu)}
  ${grp('المزيد',more)}
  <div class="sep"></div>
  ${prof}
  ${item('#','تسجيل الخروج',ICO.out,'logout').replace('href="#"','href="#" data-logout')}</aside>`},
wireShell(){
 const b=document.getElementById('mburger'),sc=document.getElementById('mscrim');
 const close=()=>{document.body.classList.remove('navopen');if(sc)sc.hidden=true;if(b)b.setAttribute('aria-expanded','false')};
 if(b)b.onclick=()=>{const open=!document.body.classList.contains('navopen');document.body.classList.toggle('navopen',open);if(sc)sc.hidden=!open;b.setAttribute('aria-expanded',open?'true':'false')};
 if(sc)sc.onclick=close;
 document.querySelectorAll('.side .snav, .side .brand').forEach(el=>el.addEventListener('click',close));
 const put=(k,n)=>{const el=document.querySelector('[data-cnt="'+k+'"]');if(!el)return;if(!n||n<1){el.hidden=true;return}el.textContent=n;el.hidden=false};
 (async()=>{try{
   if(document.querySelector('[data-cnt="students"]')){
     const r1=await sb.from('profiles').select('id',{count:'exact',head:true}).eq('role','student');
     const r2=await sb.from('lessons').select('id',{count:'exact',head:true});
     put('students',r1.count);put('lessons',r2.count);
   }else if(document.querySelector('[data-cnt="kids"]')){
     const r=await sb.rpc('parent_overview');
     const n=(r.data&&r.data.children)?r.data.children.length:0;put('kids',n);
   }}catch(e){}})()}
};

// نافذة منبثقة بهوية المنصة تحل مكان alert/prompt/confirm
// تُرجع نص الإدخال، أو null عند الإلغاء، وtrue/false في نوافذ التأكيد
APP.modal=function(o){
 o=o||{};
 return new Promise(function(resolve){
  var prev=document.activeElement;
  var ov=document.createElement('div');ov.className='akm-ov';
  var card=document.createElement('div');card.className='akm'+(o.danger?' danger':'');
  card.setAttribute('role','dialog');card.setAttribute('aria-modal','true');card.setAttribute('aria-label',o.title||'');
  var inp=o.input?'<div class="field"><label for="akmIn">'+APP.esc(o.label||'')+'</label><input id="akmIn" type="'+APP.esc(o.type||'text')+'" value="'+APP.esc(o.value||'')+'" placeholder="'+APP.esc(o.placeholder||'')+'"'+(o.maxlength?' maxlength="'+o.maxlength+'"':'')+' autocomplete="off"></div><p class="akm-err" id="akmErr" hidden></p>':'';
  card.innerHTML='<div class="akm-head"><h4>'+APP.esc(o.title||'')+'</h4></div><div class="akm-body">'+(o.text?'<p>'+APP.esc(o.text)+'</p>':'')+inp+'</div><div class="akm-foot">'+(o.cancel===false?'':'<button class="btn" id="akmNo" type="button">'+APP.esc(o.cancelText||'إلغاء')+'</button>')+'<button class="btn '+(o.danger?'btn-d':'btn-p')+'" id="akmYes" type="button">'+APP.esc(o.okText||'حسنًا')+'</button></div>';
  ov.appendChild(card);document.body.appendChild(ov);document.body.classList.add('akm-open');
  var field=document.getElementById('akmIn'),err=document.getElementById('akmErr'),closed=false;
  function close(v){if(closed)return;closed=true;document.removeEventListener('keydown',key);document.body.classList.remove('akm-open');ov.remove();try{prev&&prev.focus&&prev.focus()}catch(e){}resolve(v)}
  function fail(t){if(err){err.textContent=t;err.hidden=false}if(field){field.focus();field.select()}}
  function yes(){
   if(field){var v=field.value.trim();
    if(!o.optional&&!v)return fail(o.requiredText||'هذا الحقل مطلوب');
    if(o.minlength&&v.length<o.minlength)return fail(o.minText||('أقل من '+o.minlength+' حروف'));
    if(o.validate){var m=o.validate(v);if(m)return fail(m)}
    return close(v)}
   close(true)}
  function no(){close(o.input?null:false)}
  function key(e){if(e.key==='Escape'){e.preventDefault();no()}else if(e.key==='Enter'&&field&&document.activeElement===field){e.preventDefault();yes()}}
  document.getElementById('akmYes').onclick=yes;
  var nb=document.getElementById('akmNo');if(nb)nb.onclick=no;
  ov.onclick=function(e){if(e.target===ov)no()};
  document.addEventListener('keydown',key);
  setTimeout(function(){if(field){field.focus();field.select()}else{var y=document.getElementById('akmYes');y&&y.focus()}},40);
 });
};

/* إخفاء الأقسام الفارغة: القسم يظهر فقط لو فيه بيانات حقيقية */
(function(){
 const MAIN=['qbody','root','list'];
 const loading=t=>/جارٍ|جار /.test(t);
 function hideBlock(h){h.hidden=true;h.setAttribute('data-pruned','1');h.style.display='none'}
 function showBlock(h){if(h.getAttribute('data-pruned')){h.removeAttribute('data-pruned');h.hidden=false;h.style.display=''}}
 function prune(){
  const main=document.querySelector('main.main');if(!main)return;
  main.querySelectorAll('[data-pruned]').forEach(showBlock);
  main.querySelectorAll('.empty,.empty-state').forEach(e=>{
   if(e.classList.contains('keep')||loading(e.textContent))return;
   const holder=e.parentElement;if(!holder||holder===main||MAIN.includes(holder.id))return;
   const box=e.closest('.card,.panel');
   if(box&&box!==holder&&!box.contains(box.parentElement.closest('.card,.panel'))){
    const rest=[...box.querySelectorAll('input,textarea,select,button,iframe,.row-item,.lesson-row,.file-row,.qa,tr,.q,img,.thumb')].filter(x=>!e.contains(x));
    if(!rest.length){hideBlock(box);return}
   }
   if(holder.children.length===1){
    const p=holder.previousElementSibling;
    if(p&&/^H[23]$/.test(p.tagName))hideBlock(p);
    hideBlock(holder);
   }else hideBlock(e);
  });
  main.querySelectorAll('.card,.panel').forEach(c=>{if(c.hidden||c.closest('[hidden]'))return;const k=c.cloneNode(true);k.querySelectorAll('h2,h3').forEach(x=>x.remove());if(!k.textContent.trim()&&!k.querySelector('input,textarea,select,button,img,iframe,canvas,svg,a'))hideBlock(c)});
  main.querySelectorAll('h2,h3').forEach(h=>{const n=h.nextElementSibling;if(h.closest('.card,.panel'))return;if(n&&n.id&&n.tagName==='DIV'&&!n.children.length&&!n.textContent.trim())hideBlock(h)});
  main.querySelectorAll('.stat').forEach(s=>{const b=s.querySelector('b,strong');const v=b?b.textContent.trim():'';if(v===''||v==='0'||v==='—'||v==='-'||v==='0%')hideBlock(s)});
  main.querySelectorAll('.stats').forEach(g=>{if(![...g.children].some(c=>!c.hidden))hideBlock(g)});
  const vis=main.querySelectorAll('.card:not([hidden]),.panel:not([hidden]),.row-item,.lesson-row,.file-row,.stat:not([hidden]),.banner,table,.qa,.player,form,.ask,.keep,.empty,.empty-state,textarea');
  let any=false;vis.forEach(x=>{if(!any&&!x.closest('[hidden]'))any=true});
  let m=document.getElementById('pgEmpty');
  if(!any&&!document.querySelector('[data-admin-page]')){if(!m){m=document.createElement('div');m.id='pgEmpty';m.className='empty-state keep';m.textContent='لا توجد بيانات لعرضها الآن.';main.appendChild(m)}}
  else if(m)m.remove();
 }
 let t=null;const sch=()=>{clearTimeout(t);t=setTimeout(()=>{ob.disconnect();try{prune()}catch(e){}go()},120)};
 const ob=new MutationObserver(sch);const go=()=>{const m=document.querySelector('main.main');if(m)ob.observe(m,{childList:true,subtree:true,characterData:true})};
 document.addEventListener('DOMContentLoaded',()=>{go();sch()});
 window.APP&&(APP.prune=prune);
})();

/* ===== أرقام عربية وصيغ العدّ ===== */
const AR_DIGITS='٠١٢٣٤٥٦٧٨٩';
const arNum=n=>String(n==null?'':n).replace(/[0-9]/g,d=>AR_DIGITS[+d]);
const AR_PL={
 students:{one:'طالب واحد',two:'طالبان',few:'طلاب',many:'طالبًا',plain:'طالب'},
 lessons:{one:'حصة واحدة',two:'حصتان',few:'حصص',many:'حصة',plain:'حصة'},
 units:{one:'وحدة واحدة',two:'وحدتان',few:'وحدات',many:'وحدة',plain:'وحدة'},
 quizzes:{one:'اختبار واحد',two:'اختباران',few:'اختبارات',many:'اختبارًا',plain:'اختبار'},
 messages:{one:'رسالة واحدة',two:'رسالتان',few:'رسائل',many:'رسالة',plain:'رسالة'},
 attempts:{one:'محاولة واحدة',two:'محاولتان',few:'محاولات',many:'محاولة',plain:'محاولة'},
 questions:{one:'سؤال واحد',two:'سؤالان',few:'أسئلة',many:'سؤالًا',plain:'سؤال'},
 views:{one:'مشاهدة واحدة',two:'مشاهدتان',few:'مشاهدات',many:'مشاهدة',plain:'مشاهدة'},
 files:{one:'ملف واحد',two:'ملفان',few:'ملفات',many:'ملفًا',plain:'ملف'}
};
function arCount(n,kind){const p=AR_PL[kind]||AR_PL.students;const v=Math.abs(Math.round(+n||0));
 if(v===1)return p.one; if(v===2)return p.two;
 if(v>=3&&v<=10)return arNum(v)+' '+p.few;
 if(v>=11)return arNum(v)+' '+p.many;
 return arNum(v)+' '+p.plain;}
/* لبطاقات الإحصاء: رقم + كلمة بعدّ صحيح (الواحد والاثنان في الكلمة نفسها) */
function arStat(n,kind){const p=AR_PL[kind]||AR_PL.students;const v=Math.abs(Math.round(+n||0));
 if(v===0)return{num:'',label:'لا '+p.few};
 if(v===1)return{num:'',label:p.one};
 if(v===2)return{num:'',label:p.two};
 if(v>=3&&v<=10)return{num:arNum(v),label:p.few};
 return{num:arNum(v),label:p.many};}
/* كارت إحصاء: الرقم في b والكلمة في span اللي جنبه، بعدّ عربي صحيح */
function statCard(el,n,kind){if(!el)return;const s=arStat(n,kind);const lb=el.nextElementSibling;
 if(s.num){el.textContent=s.num;if(lb)lb.textContent=s.label}
 else{el.textContent=s.label;if(lb)lb.textContent=''}}
try{const A=(typeof APP!=='undefined')?APP:window.APP;if(A){A.arNum=arNum;A.arCount=arCount;A.arStat=arStat;A.stat=statCard;window.APP=A}}catch(e){}

/* حد النجاح في مكان واحد — أي عرض لدرجة يستخدم الدالة دي */
const AK_PASS=50;
const akPassState=pct=>{const v=+pct||0;return v>=AK_PASS?{ok:true,label:'ناجح',cls:'pass'}:{ok:false,label:'دون النجاح',cls:'fail'}};
try{const A=(typeof APP!=='undefined')?APP:window.APP;if(A){A.PASS=AK_PASS;A.passState=akPassState;window.APP=A}}catch(e){}

/* «١ من ٣ حصص» بدل النسب */
const akOfTotal=(n,total,kind)=>{
  const p=AR_PL[kind]||AR_PL.lessons;const t=Math.abs(Math.round(+total||0));const v=Math.abs(Math.round(+n||0));
  if(t===0)return '٠';
  if(t===1)return arNum(v)+' من '+p.one;
  if(t===2)return arNum(v)+' من '+p.two;
  return arNum(v)+' من '+arNum(t)+' '+(t<=10?p.few:p.many);
};
try{const A=(typeof APP!=='undefined')?APP:window.APP;if(A){A.ofTotal=akOfTotal}}catch(e){}

/* ===== مكوّن القوائم الموحّد: كل <select> يفتح قائمة بهوية المنصة (كحلي/كريمي/ذهبي) ===== */
(function(){
 if(window.__akSel)return;window.__akSel=1;
 var A=(typeof APP!=='undefined')?APP:window.APP;if(!A)return;
 var CUR=null,SHEET=null;
 var CHEV='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
 var TICK='<svg class="tick" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>';
 function labelFor(s){
  var t='';
  if(s.dataset.aklabel)t=s.dataset.aklabel;
  else if(s.id){var l=document.querySelector('label[for="'+s.id+'"]');if(l)t=l.textContent}
  if(!t){var f=s.closest('.field');if(f){var l2=f.querySelector('label');if(l2)t=l2.textContent}}
  return (t||'').replace(/\*/g,'').replace(/\s+/g,' ').trim();
 }
 function ensureSheet(){
  if(SHEET)return SHEET;
  var ov=document.createElement('div');ov.className='ak-sheet';ov.hidden=true;
  ov.innerHTML='<div class="ak-sheet-bg"></div><div class="ak-sheet-card" role="listbox" aria-modal="true"><div class="ak-sheet-h"><b></b><button type="button" class="ak-sheet-x" aria-label="إغلاق">&times;</button></div><div class="ak-sheet-list"></div></div>';
  document.body.appendChild(ov);
  ov.querySelector('.ak-sheet-bg').addEventListener('click',close);
  ov.querySelector('.ak-sheet-x').addEventListener('click',close);
  SHEET=ov;return ov;
 }
 function close(){if(!SHEET||SHEET.hidden)return;SHEET.hidden=true;document.body.classList.remove('ak-sheet-open');CUR=null}
 function open(s){
  var ov=ensureSheet();CUR=s;
  ov.querySelector('.ak-sheet-h b').textContent=labelFor(s)||'اختر';
  var list=ov.querySelector('.ak-sheet-list');list.innerHTML='';
  function optBtn(o){
   var i=o.index;var b=document.createElement('button');b.type='button';
   b.className='ak-opt'+(i===s.selectedIndex?' on':'');
   var sp=document.createElement('span');sp.className='ak-opt-t';sp.textContent=o.textContent.trim();
   b.appendChild(sp);b.insertAdjacentHTML('beforeend',TICK);
   b.addEventListener('click',function(){
    if(s.selectedIndex!==i){s.selectedIndex=i;s.dispatchEvent(new Event('change',{bubbles:true}))}
    sync(s);close();
   });
   return b;
  }
  Array.prototype.forEach.call(s.children,function(node){
   if(node.tagName==='OPTGROUP'){
    if(node.label){var h=document.createElement('div');h.className='ak-opt-grp';h.textContent=node.label;list.appendChild(h)}
    Array.prototype.forEach.call(node.children,function(o){if(o.tagName==='OPTION')list.appendChild(optBtn(o))});
   } else if(node.tagName==='OPTION'){list.appendChild(optBtn(node))}
  });
  ov.hidden=false;document.body.classList.add('ak-sheet-open');
  var cur=list.querySelector('.ak-opt.on');if(cur){try{cur.scrollIntoView({block:'center'})}catch(e){}}
 }
 function sync(s){
  var w=s.closest?s.closest('.ak-sel'):null;if(!w)return;
  var t=w.querySelector('.ak-sel-t'),o=s.options[s.selectedIndex],v=o?o.textContent.trim():(s.dataset.ph||'');
  if(t&&t.textContent!==v)t.textContent=v;
  var dis=!!s.disabled;if(w.classList.contains('is-disabled')!==dis)w.classList.toggle('is-disabled',dis);
 }
 function wrap(s){
  if(s.dataset.aksel)return;s.dataset.aksel='1';
  var w=document.createElement('span');w.className='ak-sel';
  s.parentNode.insertBefore(w,s);w.appendChild(s);
  var b=document.createElement('button');b.type='button';b.className='ak-sel-btn';
  b.innerHTML='<span class="ak-sel-t"></span><i class="ak-sel-ic">'+CHEV+'</i>';
  w.appendChild(b);
  b.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();if(s.disabled)return;open(s)});
  sync(s);
 }
 function enhance(root){Array.prototype.forEach.call((root||document).querySelectorAll('select:not([data-aksel])'),wrap)}
 var raf=0;
 function refresh(){raf=0;enhance(document);Array.prototype.forEach.call(document.querySelectorAll('select[data-aksel]'),sync)}
 function boot(){
  enhance(document);
  try{new MutationObserver(function(){if(!raf)raf=requestAnimationFrame(refresh)}).observe(document.documentElement,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['disabled']})}catch(e){}
  document.addEventListener('click',function(e){
   var t=e.target;if(!t||!t.closest)return;
   var l=t.closest('label[for]');if(!l)return;
   var s=document.getElementById(l.getAttribute('for'));
   if(s&&s.tagName==='SELECT'&&s.dataset.aksel){e.preventDefault();open(s)}
  },true);
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&SHEET&&!SHEET.hidden){e.stopPropagation();close()}},true);
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
 A.enhanceSelects=enhance;
})();

/* ===== اسم المعلم: «أ/» بس، والاسم «عبد الله» كلمتين — حارس على مستوى الصفحة ===== */
const akNameFix=v=>String(v==null?'':v)
  .replace(/الأستاذة|الأستاذ|الاستاذة|الاستاذ/g,'أ/')
  .replace(/أ\.\s*/g,'أ/ ')
  .replace(/أ\/\s*/g,'أ/ ')
  .replace(/عبدالله/g,'عبد الله')
  .replace(/\s{2,}/g,' ').trim();
function akTextFix(root){
  if(!root||!document.createTreeWalker)return;
  var w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,null),n;
  while((n=w.nextNode())){
    var p=n.parentNode;if(p&&/^(SCRIPT|STYLE|TEXTAREA)$/.test(p.nodeName))continue;
    var t=n.nodeValue;
    if(t&&(t.indexOf('الأستاذ')>-1||t.indexOf('الاستاذ')>-1||t.indexOf('عبدالله')>-1||t.indexOf('أ/')>-1||t.indexOf('أ.')>-1)){
      var v=akNameFix(t);
      if(v!==t)n.nodeValue=v;
    }
  }
}
try{const A=(typeof APP!=='undefined')?APP:window.APP;if(A){A.name=akNameFix;A.nameFix=akTextFix;window.APP=A}}catch(e){}
(function(){
  function run(){try{akTextFix(document.body)}catch(e){}}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run);else run();
  var raf=0;
  try{new MutationObserver(function(){if(!raf)raf=requestAnimationFrame(function(){raf=0;run()})}).observe(document.documentElement,{childList:true,subtree:true,characterData:true})}catch(e){}
})();
