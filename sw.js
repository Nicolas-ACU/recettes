/* Hors connexion. Ne touche qu'aux caches « planque- » : d'autres applis partagent la même adresse github.io. */
const V = 'planque-appli-5', LIB = 'planque-lib-1', PHOTOS = 'planque-photos';
const BASE = ['./', 'style.css', 'app.js', 'moteur.js', 'coffre.js', 'papier.js', 'manifest.webmanifest', 'polices/titres.woff2', 'polices/texte.woff2', 'polices/texte-gras.woff2', 'icones/icone-180.png', 'icones/icone-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(BASE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => /^planque-(appli|lib)-/.test(n) && n !== V && n !== LIB).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, p = r.url.split(/[?#]/)[0], s = self.registration.scope;
  if (r.method !== 'GET' || !p.startsWith(s) || p.endsWith('/livre.json')) return;
  const rel = p.slice(s.length), nom = /^photos/.test(rel) ? PHOTOS : /^lib\//.test(rel) ? LIB : null;
  if (nom) {
    e.respondWith(caches.open(nom).then(async c => { const h = await c.match(p); if (h) return h; const x = await fetch(r); if (x.ok) c.put(p, x.clone()); return x; }));
  } else {
    e.respondWith(fetch(r.mode === 'navigate' ? r.url : r, { cache: 'no-cache' }).then(x => { if (x.ok) { const k = x.clone(); caches.open(V).then(c => c.put(p, k)); } return x; })
      .catch(async () => (await caches.match(p)) || (r.mode === 'navigate' ? caches.match(s) : Response.error())));
  }
});
