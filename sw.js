// Cache simples: abre rápido e funciona offline. Sempre tenta a versão mais nova na rede primeiro.
const C = 'fin-v20';
const FILES = ['./','index.html','app.js','config.js','manifest.json','lib/supabase.js','lib/chart.umd.js','lib/xlsx.full.min.js','icons/icon-192.png','icons/apple-touch-icon.png','icons/favicon.svg','favicon.ico'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(FILES.map(f => new Request(f, {cache:'reload'}))))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // rede primeiro, ignorando o cache do navegador; se estiver offline, usa a cópia guardada
  e.respondWith(fetch(e.request, {cache:'no-store'}).then(r => { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); return r; })
    .catch(() => caches.match(e.request, {ignoreSearch:true})));
});
