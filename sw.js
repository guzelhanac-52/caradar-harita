// Caradar ME: uygulama dosyaları önbellekte (internet yokken de açılır). Harita verisi ve uydu her zaman ağdan.
const APP = "ch-app-v55";
const SHELL = ["./", "index.html", "editor.css", "manifest.webmanifest", "js/uygulama.js", "js/veri.js", "js/harita.js", "js/github.js", "js/islemler.js", "js/ikonlar.js", "js/nesneler.js", "js/alanlar.js", "js/ara.js", "js/yon.js", "ikon/ikon.svg", "ikon/ikon-192.png"];
self.addEventListener("install", e => e.waitUntil(caches.open(APP).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== APP).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.includes("/harita/")) return;
  // önce ağ (güncelleme hemen gelsin), yoksa önbellek
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then(r => { if (r.ok) { const c = r.clone(); caches.open(APP).then(ca => ca.put(e.request, c)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
