/* يخزن ملفات اللعبة لتعمل بدون إنترنت. غيّر رقم النسخة بعد أي تعديل. */
const CACHE = 'malaeeb-v10';
const FILES = ['./','index.html','css/style.css','css/pages.css','how-to-play.html','about.html','privacy.html','terms.html','contact.html','fonts/lalezar-arabic-400-normal.woff2','fonts/lalezar-latin-400-normal.woff2','fonts/cairo-arabic-400-normal.woff2','fonts/cairo-latin-400-normal.woff2','fonts/cairo-arabic-700-normal.woff2','fonts/cairo-latin-700-normal.woff2','js/peerjs.min.js','js/core.js','js/teams.js','js/input.js','js/arcade.js','js/game.js','js/net.js','js/ui.js','js/club.js','js/challenges.js','js/casts.js','js/voice.js','voice/sultan.m4a','voice/haytham.m4a','voice/jack.m4a','voice/crowd-bed.m4a','manifest.webmanifest','icon.svg'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => /^(malaeeb|zuqaq|pixel-kora)-/.test(k) && k !== CACHE).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
/* الشبكة أولاً ثم المخزن */
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, {ignoreSearch:true}).then(r => r || caches.match('index.html'))));
});
