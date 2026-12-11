// Never cache authenticated campaign pages, API results, media or RSC data.
const CACHE="cocampaign-static-v1";
self.addEventListener("install",event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.add("/offline.html")).then(()=>self.skipWaiting()));
});
self.addEventListener("activate",event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("campaignrepo-")||k.startsWith("cocampaign-static-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener("fetch",event=>{
  if(event.request.method!=="GET")return;
  const url=new URL(event.request.url);
  if(url.origin!==self.location.origin||event.request.mode!=="navigate")return;
  event.respondWith(fetch(event.request).catch(()=>caches.match("/offline.html").then(response=>response||Response.error())));
});
