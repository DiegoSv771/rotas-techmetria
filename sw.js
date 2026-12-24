const V = 'techmetria-v2';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png'];
const CDN = 'https://cdn.jsdelivr.net/';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  // Supabase (dados e realtime) nunca passa pelo cache
  if (u.hostname.endsWith('supabase.co') || u.hostname.endsWith('supabase.in')) return;
  const mesmoSite = u.origin === location.origin;
  if (!mesmoSite && !r.url.startsWith(CDN)) return;
  // Rede primeiro (pega atualizações do app), cache como reserva offline
  e.respondWith(
    // no-cache: confirma no servidor se há versão nova dos arquivos do app
    fetch(r, mesmoSite ? { cache: 'no-cache' } : undefined).then(res => {
      if (res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); }
      return res;
    }).catch(() => caches.match(r).then(m => m || (r.mode === 'navigate' ? caches.match('index.html') : undefined)))
  );
});
