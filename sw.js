// Cache simples: o app abre rápido e funciona com internet fraca. Dados sempre vêm do Supabase.
const C = 'fin-v13';
const FILES = ['./','index.html','app.js','config.js','manifest.json','lib/supabase.js','lib/chart.umd.js','lib/xlsx.full.min.js','icons/icon-192.png','icons/apple-touch-icon.png','icons/favicon.svg','favicon.ico'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // rede primeiro (pega atualizações), cache se estiver offline
  e.respondWith(fetch(e.request).then(r => { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request)));
});
