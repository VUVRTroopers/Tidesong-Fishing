/* Tidesong Fishing's service worker: the game as an app that also plays offline.

   - The game's own files (the page, its scripts, icons and pictures) come from the network first, so
     every update pushed to the site reaches players the next time they open it; each answer is kept,
     and with no connection the kept copy is used. The core files are fetched and kept the moment the
     worker installs, so the game opens offline from the very first install.
   - The fonts (Google Fonts) are kept once fetched and served from that copy, refreshed in the
     background.
   - Everything else (Firebase sign-in, the cloud saves, the leaderboards) is left alone and goes
     straight to the network; offline, the game already says the cloud can't be reached.
   Bump VERSION only to throw away every kept copy (the network-first files never need it). */
const VERSION = 'v1';
const CORE = `tidesong-core-${VERSION}`, FONTS = `tidesong-fonts-${VERSION}`;
const FILES = [
  './', 'index.html', 'manifest.webmanifest',
  'js/report.js', 'js/data.js', 'js/deco.js', 'js/stickers.js', 'js/audio.js', 'js/voices.js', 'js/fish-art.js', 'js/fish-art2.js', 'js/fish-gl.js',
  'js/flourish.js', 'js/docks.js', 'js/scenes.js', 'js/water-gl.js', 'js/fog-gl.js', 'js/snapart.js', 'js/gear.js', 'js/rods.js', 'js/ui.js',
  'js/badges.js', 'js/tides.js', 'js/shop.js', 'js/tank-env.js', 'js/tank-gl.js', 'js/tank.js', 'js/haptics.js',
  'js/sync.js', 'js/board.js', 'js/social.js', 'js/app.js', 'js/game.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png',
];

self.addEventListener('install', e => {
  // (one file that can't be fetched doesn't stop the rest being kept)
  e.waitUntil(caches.open(CORE).then(c => Promise.all(FILES.map(f => c.add(new Request(f, { cache: 'reload' })).catch(() => null)))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('tidesong-') && k !== CORE && k !== FONTS).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const isFont = url => url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (isFont(url)) { e.respondWith(fontFirst(req)); return; }
  if (url.origin !== self.location.origin) return;
  e.respondWith(networkFirst(req));
});

async function networkFirst(req) {
  const cache = await caches.open(CORE);
  try {
    const res = await fetch(req);
    if (res && res.ok && res.type === 'basic') cache.put(req, res.clone());
    return res;
  } catch (err) {
    // offline: the kept copy (a page opened with ?visit= or ?gift= is still the page)
    const hit = await cache.match(req, { ignoreSearch: req.mode === 'navigate' }) || (req.mode === 'navigate' ? await cache.match('index.html') || await cache.match('./') : null);
    if (hit) return hit;
    throw err;
  }
}

async function fontFirst(req) {
  const cache = await caches.open(FONTS), hit = await cache.match(req);
  const fresh = fetch(req).then(res => { if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone()); return res; }).catch(() => null);
  return hit || (await fresh) || Response.error();
}
