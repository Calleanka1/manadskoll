/* Månadskoll service worker.
   Nätet först: du får alltid senaste versionen när du är uppkopplad.
   Utan nät startar appen från cachen. */
const CACHE="mk-shell17";
const SHELL=["./","./index.html","./style.css","./app.js","./manifest.webmanifest","./icon-192.png","./icon-512.png","./favicon-32.png","./apple-touch-icon.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(self.clients.claim())});
self.addEventListener("fetch",e=>{
  const r=e.request;if(r.method!=="GET")return;
  const u=new URL(r.url);
  if(u.origin!==location.origin&&u.hostname!=="fonts.googleapis.com"&&u.hostname!=="fonts.gstatic.com")return; // Googles API:er går aldrig via cachen
  e.respondWith((async()=>{
    const c=await caches.open(CACHE);
    try{const res=await fetch(r,{cache:"no-cache"});if(res&&(res.ok||res.type==="opaque"))c.put(r,res.clone());return res}
    catch(_){const hit=await c.match(r,{ignoreSearch:true});if(hit)return hit;if(r.mode==="navigate"){const i=await c.match("./index.html");if(i)return i}return new Response("",{status:504})}
  })());
});
