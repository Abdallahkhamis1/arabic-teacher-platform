const CACHE='ak-shell-v3-r2';
const SHELL=['/','/index.html','/styles.css','/ui.css','/app.js','/motion.js','/config.js','/offline.html','/path.html','/icon-192.png','/icon-512.png','/apple-touch-icon.png','/teacher-480.webp','/teacher-480.jpg'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const req=e.request;
  if(req.method!=='GET')return;
  const url=new URL(req.url);
  if(url.origin!==location.origin)return;            // fonts, supabase, youtube: never intercepted
  if(url.pathname.startsWith('/api/'))return;        // never cache API
  if(req.headers.get('authorization'))return;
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
      if(req.mode==='navigate')return caches.match('/offline.html','/path.html');
      return new Response('',{status:503});
    }
  })());
});
