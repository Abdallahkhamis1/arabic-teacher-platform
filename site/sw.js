const CACHE='ak-shell-v5-r1';
const SHELL=['/','/index.html','/styles.css','/ui.css','/app.js','/motion.js','/config.js','/offline.html','/icon-192.png','/icon-512.png','/apple-touch-icon.png','/teacher-480.webp','/teacher-480.jpg'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil((async()=>{
  const ks=await caches.keys();
  await Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)));
  await self.clients.claim();
  const cs=await self.clients.matchAll({type:'window'});
  cs.forEach(c=>{try{c.postMessage({type:'sw-updated',version:CACHE})}catch(err){}});
})())});
self.addEventListener('message',e=>{if(e.data&&e.data.type==='skip-waiting')self.skipWaiting()});
self.addEventListener('fetch',e=>{
  const req=e.request;
  if(req.method!=='GET')return;
  const url=new URL(req.url);
  if(url.origin!==location.origin)return;            // خطوط وصور خارجية: لا نتدخل
  if(url.pathname.startsWith('/api/'))return;        // الواجهات البرمجية: لا تُخزَّن أبدًا
  if(req.headers.get('authorization'))return;
  // الشبكة أولًا لكل شيء (HTML وapp.js وغيرها) والكاش بديل عند انقطاع الشبكة فقط
  e.respondWith((async()=>{
    try{
      const res=await fetch(req,{cache:'no-store'});
      if(res&&res.ok&&res.type==='basic'&&!/no-store/.test(res.headers.get('cache-control')||'')){
        const copy=res.clone();caches.open(CACHE).then(c=>c.put(req,copy)).catch(()=>{});
      }
      return res;
    }catch(err){
      const hit=await caches.match(req);
      if(hit)return hit;
      if(req.mode==='navigate')return caches.match('/offline.html');
      return new Response('',{status:503});
    }
  })());
});
