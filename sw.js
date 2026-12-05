// خدمة تخزين مؤقت بسيطة: الشبكة أولاً، والنسخة المحفوظة عند انقطاع الإنترنت.
// طلبات Supabase (بيانات مختلفة) لا تُخزَّن.
const CACHE = 'tq-shell-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request).then(r => {
      const copy = r.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return r;
    }).catch(() => caches.match(e.request))
  );
});
