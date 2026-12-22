/* GTA Vaksdal offline asset cache. Scoped to the Pages project path. */
// __BUILD__ is replaced by tools/build-pages.mjs with a hash of all files, so every
// release gets its own cache; without that, returning players would stay on the old game.
const VERSION='gta-vaksdal-offline-69f0139e1c2f';
const CORE=['./','./index.html','./terrain-preview.html','./offline-assets.json'];
const appBase=new URL('./',self.location.href);
const appUrl=path=>new URL(path,appBase).href;
const inApp=url=>url.origin===appBase.origin&&url.pathname.startsWith(appBase.pathname);
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(VERSION);
  const manifest=await fetch(appUrl('./offline-assets.json'),{cache:'no-store'});
  if(!manifest.ok)throw new Error('Offline asset list unavailable');
  const files=await manifest.json();
  const unique=[...new Set([...CORE,...files])];
  // Batch large assets to avoid overwhelming mobile browsers.
  for(let i=0;i<unique.length;i+=5){
    await cache.addAll(unique.slice(i,i+5).map(f=>new Request(appUrl(f),{cache:'no-cache'}))) /* never store a stale HTTP-cached page */;
  }
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(key=>key.startsWith('gta-vaksdal-offline-')&&key!==VERSION).map(key=>caches.delete(key)));
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);
  if(!inApp(url))return;
  event.respondWith((async()=>{
    const cache=await caches.open(VERSION);
    const existing=await cache.match(event.request,{ignoreSearch:true});
    if(existing)return existing;
    try{
      const response=await fetch(event.request);
      if(response.ok)cache.put(event.request,response.clone()).catch(()=>{});
      return response;
    }catch(error){
      if(event.request.mode==='navigate'){
        const fallback=await cache.match(appUrl('./terrain-preview.html'));
        if(fallback)return fallback;
      }
      throw error;
    }
  })());
});
