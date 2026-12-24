const V='montage-30',FILES=['./','index.html','sync.js','manifest.webmanifest','icon-192.png','icon-512.png','icon-180.png',...['arabic','latin'].flatMap(s=>[400,600,700].map(w=>`${s}-${w}.woff2`))];
addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>skipWaiting())));
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('montage-')&&x!==V).map(x=>caches.delete(x)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
 if(u.pathname.endsWith('manifest.webmanifest')&&!u.search)return e.respondWith(caches.match(e.request,{cacheName:'brand'}).then(r=>r||caches.match(e.request,{cacheName:V})).then(r=>r||fetch(e.request)));
 e.respondWith(caches.match(e.request,{ignoreSearch:true,cacheName:V}).then(r=>r||fetch(e.request)))});
