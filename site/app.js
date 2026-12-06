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
wireLogout(){document.querySelectorAll('[data-logout]').forEach(b=>b.onclick=async e=>{e.preventDefault();await sb.auth.signOut();location.href='index.html'})},
side(p,active){
 const a=p.role==='admin';
 return `<aside class="side"><a class="brand" href="index.html"><span class="mark">ع</span><span class="brand-t">عبدالله خميس</span></a>
 <a class="snav ${active==='home'?'on':''}" href="dashboard.html">الرئيسية</a>
 ${a?'<a class="snav '+(active==='admin'?'on':'')+'" href="admin.html">لوحة المدرس</a>':''}
 <div class="sep"></div><a class="snav" href="#" data-logout>تسجيل الخروج</a></aside>`}
};
