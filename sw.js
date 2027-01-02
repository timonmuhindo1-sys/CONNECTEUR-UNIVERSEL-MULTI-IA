self.addEventListener('install',e=>{e.waitUntil(caches.open('gemina-v1').then(c=>c.addAll(['./','index.html','assets/app.css','assets/app.js','assets/engine.js'])));self.skipWaiting();});
self.addEventListener('fetch',e=>{e.respondWith(fetch(e.request).catch(()=>caches.match(e.request)));});
