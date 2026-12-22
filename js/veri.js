/* Harita verisi: noktalar (n), yollar (y), uyarılar (u), tabelalar (l).
   Tüm değişiklikler işlem (transaction) içinde yapılır; geri al / yinele bu kayıtlarla çalışır.
   Kavşakta yollar aynı noktayı paylaşır: nokta taşınınca bağlı bütün yollar onunla gelir. */

export const D2R = Math.PI / 180, R2D = 180 / Math.PI;
// Web Mercator: 0..1 aralığında dünya koordinatı
export const mx = lon => (lon + 180) / 360;
export const my = lat => { const s = Math.sin(lat * D2R); return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); };
export const lonOf = x => x * 360 - 180;
export const latOf = y => R2D * Math.atan(Math.sinh(Math.PI * (1 - 2 * y)));
export const r6 = v => Math.round(v * 1e6) / 1e6;
export function dist(a, b, c, d) { const k = Math.cos(((a + c) / 2) * D2R); return Math.hypot((d - b) * k * 111320, (c - a) * 110540); }
export function brg(a, b, c, d) { const k = Math.cos(((a + c) / 2) * D2R); return (Math.atan2((d - b) * k, c - a) * R2D + 360) % 360; }

// Yol türleri (sıra: çizim önceliği, düşükten yükseğe). kesik: kesikli çizgi. Rampa ayrı tür değil, "bag": 1 işaretidir.
export const TUR = {
  yaya: { ad: "Yaya yolu", renk: "#fa8072", kenar: "#ffffff", gen: 3, sira: 1, min: 16, kesik: [5, 4] },
  ozelicyol: { ad: "Özel iç yol (girilmez)", renk: "#b8b8b8", kenar: "#555555", gen: 5, sira: 2, min: 15, kesik: [8, 5] },
  toprak: { ad: "Toprak yol", renk: "#b07a3c", kenar: "#ffffff", gen: 4, sira: 3, min: 14, kesik: [9, 5] },
  icyol: { ad: "İç yol", renk: "#ffffff", kenar: "#666666", gen: 5, sira: 4, min: 15 },
  otoparkyolu: { ad: "Otopark yolu", renk: "#cfe0ff", kenar: "#1d5bb8", gen: 5, sira: 4.5, min: 15 },
  sokak: { ad: "Sokak", renk: "#ffffff", kenar: "#444444", gen: 7, sira: 5, min: 14, arac: 1, hizV: 30 },
  cadde: { ad: "Cadde", renk: "#f3f312", kenar: "#70372f", gen: 9, sira: 6, min: 12, arac: 1, hizV: 50 },
  anacadde: { ad: "Anacadde", renk: "#f99806", kenar: "#70372f", gen: 10, sira: 7, min: 10, arac: 1, hizV: 50 },
  sehirlerarasi: { ad: "Şehirlerarası karayolu", renk: "#dd2f22", kenar: "#70372f", gen: 10, sira: 8, min: 10, arac: 1, hizV: 90 },
  otoyol: { ad: "Otoyol", renk: "#cf2081", kenar: "#70372f", gen: 11, sira: 9, min: 9, arac: 1, hizV: 120 }
};
// arac: 1 = arabayla girilir (Caradar yol eşlemesinde kullanır), hizV: levha yoksa varsayılan hız sınırı
// Yol etiketlerinin sabit sırası (dosya her seferinde aynı biçimde yazılsın)
const TAG_ORDER = ["tur", "bag", "ad", "no", "serit", "hiz", "gen", "tek", "donel", "kopru", "tunel", "izin"];

const CELL = 1 / 16384; // yaklaşık 2 km'lik ızgara gözü (arama için)
const ck = (cx, cy) => cx * 65536 + cy;

export class Veri {
  constructor() {
    this.e = new Map();         // id -> varlık
    this.par = new Map();       // nokta id -> [yol id, ...]
    this.wgrid = new Map();     // göz -> Set(yol id)
    this.pgrid = new Map();     // göz -> Set(uyarı/tabela id)
    this.ek = new Map();        // nokta id -> Set(bu noktaya bağlı uyarı/tabela id)
    this.es = new Map();        // ortalama hız başlangıcı id -> Set(bitiş id)
    this.rn = new Map();        // nokta id -> Set(bu noktayı kullanan dönüş yasağı id)
    this.alanlar = new Set();   // zemin alanı id
    this.an = new Map();        // nokta id → köşesi o nokta olan alanlar (kavşak alanı)
    this.wcell = new Map();     // yol id -> [göz anahtarları]
    this.undoS = []; this.redoS = [];
    this.tx = null;
    this.orig = new Map();      // yüklemeden beri değişen varlıkların ilk hali (yeni ise null)
    this.meta = null;
    this.onChange = () => { };
    this.seq = 0;
  }

  /* ---------- kimlik ---------- */
  newId() { // cihazlar arasında çakışmasın: zaman tabanlı
    let id = Date.now() * 100 + (this.seq++ % 100);
    while (this.e.has(id)) id++;
    return id;
  }

  /* ---------- yükleme ---------- */
  loadTile(o) {
    for (const [id, lat, lon] of o.n || []) this._set({ id, k: "n", lat, lon });
    for (const y of o.y || []) { const { id, n, ...tg } = y; this._set({ id, k: "y", n, tg }, true); }
    for (const u of o.u || []) this._set(Object.assign({ k: "u" }, u));
    for (const l of o.l || []) this._set(Object.assign({ k: "l" }, l));
    for (const b of o.o || []) this._set(Object.assign({ k: "o" }, b));
    for (const r of o.r || []) this._set(Object.assign({ k: "r" }, r));
    for (const a of o.a || []) this._set(Object.assign({ k: "a" }, a));
  }
  finishLoad() {
    // zemin renk seçimleri: tek kayıt (id -1), meta.json'daki alanRenk'ten
    this._set({ id: -1, k: "s", renk: Object.assign({}, (this.meta && this.meta.alanRenk) || {}) });
    for (const e of this.e.values()) if (e.k === "y") this._idxWay(e);
    for (const id of [...this.alanlar]) { const a = this.e.get(id); if (a.n) { if (a.n.some(x => !this.e.has(x))) { const n = a.n.filter(x => this.e.has(x)); if (n.length < 3) this._del(id); else this._set(Object.assign({}, a, { n })); } else this._set(Object.assign({}, a)); } }
    // bağlı olduğu nokta yoksa bağı kaldır; konum her zaman noktanınki
    for (const e of [...this.e.values()]) if ((e.k === "u" || e.k === "l") && e.d != null) {
      const n = this.e.get(e.d);
      if (!n) { const c = Object.assign({}, e); delete c.d; this._set(c); }
      else if (n.lat !== e.lat || n.lon !== e.lon) this._set(Object.assign({}, e, { lat: n.lat, lon: n.lon }));
    }
    // dönüş yasağı: kavşak noktası yoksa sil; konum noktanınki
    for (const e of [...this.e.values()]) if (e.k === "r") {
      const n = this.e.get(e.v);
      if (!n) this._del(e.id);
      else if (n.lat !== e.lat || n.lon !== e.lon) this._set(Object.assign({}, e, { lat: n.lat, lon: n.lon }));
    }
  }
  // noktayı kullanan dönüş yasakları (gelinen kol a, kavşak v, gidilen kol b)
  yasaklar(nid) { return [...(this.rn.get(nid) || [])].map(id => this.e.get(id)).filter(Boolean); }
  // yasak hâlâ anlamlı mı: a ve b, v'nin bir yoldaki komşusu
  yasakGecerli(r) {
    const kom = x => this.parents(r.v).some(w => w.n.some((id, i) => id === r.v && (w.n[i - 1] === x || w.n[i + 1] === x)));
    return this.e.has(r.v) && kom(r.a) && kom(r.b);
  }
  // ortalama hız başlangıcının bitiş(ler)i
  bitisler(aId) { return [...(this.es.get(aId) || [])].map(id => this.e.get(id)).filter(Boolean); }
  // noktaya bağlı uyarı/tabelalar
  attached(nid) { return [...(this.ek.get(nid) || [])].map(id => this.e.get(id)).filter(Boolean); }

  /* ---------- düşük seviye: dizinleri güncel tutarak koy / kaldır ---------- */
  _set(e, deferWay) {
    const old = this.e.get(e.id);
    if (old) this._unidx(old);
    if (e.k === "a") { // zemin alanı: merkatör köşeler ve sınır kutusu
      delete e.yol; delete e.yolO;
      if (e.n) { // köşeleri yol noktalarına bağlı alan (kavşak alanı): konum noktalardan
        const N = e.n.map(id => this.e.get(id)); if (N.every(n => n && n.k === "n")) e.p = N.map(n => [n.lat, n.lon]);
        for (const id of e.n) { let st = this.an.get(id); if (!st) this.an.set(id, st = new Set()); st.add(e.id); }
      }
      e.m = e.p.map(([la, lo]) => [mx(lo), my(la)]); const xs = e.m.map(q => q[0]), ys = e.m.map(q => q[1]);
      e.b = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; this.e.set(e.id, e); this.alanlar.add(e.id); return;
    }
    if (e.k === "n" || e.k === "u" || e.k === "l" || e.k === "o" || e.k === "r") { e.x = mx(e.lon); e.y = my(e.lat); }
    this.e.set(e.id, e);
    if (e.k === "y") {
      for (const n of e.n) { const a = this.par.get(n); if (a) { if (!a.includes(e.id)) a.push(e.id); } else this.par.set(n, [e.id]); }
      if (!deferWay) this._idxWay(e);
    } else if (e.k === "u" || e.k === "l" || e.k === "o") { this._gridAdd(this.pgrid, e.x, e.y, e.id); if (e.d != null) { let s = this.ek.get(e.d); if (!s) this.ek.set(e.d, s = new Set()); s.add(e.id); } if (e.a != null) { let s = this.es.get(e.a); if (!s) this.es.set(e.a, s = new Set()); s.add(e.id); } }
    else if (e.k === "r") { for (const x of new Set([e.a, e.v, e.b])) { let st = this.rn.get(x); if (!st) this.rn.set(x, st = new Set()); st.add(e.id); } }
    else if (e.k === "n" && old && (old.x !== e.x || old.y !== e.y)) for (const w of this.par.get(e.id) || []) this._idxWay(this.e.get(w));
    if (e.k === "n" && old && (old.x !== e.x || old.y !== e.y)) for (const aid of [...(this.an.get(e.id) || [])]) { if (this.tx) this.touch(aid); this._set(Object.assign({}, this.e.get(aid))); }
  }
  _del(id) {
    const old = this.e.get(id); if (!old) return; this._unidx(old); this.e.delete(id);
    // silinen nokta bir kavşak alanının köşesiyse köşe çıkar; 3'ten az kalırsa alan da silinir
    if (old.k === "n") for (const aid of [...(this.an.get(id) || [])]) {
      const a = this.e.get(aid); if (!a) continue; if (this.tx) this.touch(aid);
      const n = a.n.filter(x => x !== id); if (n.length < 3) this._del(aid); else this._set(Object.assign({}, a, { n }));
    }
  }
  _unidx(e) {
    if (e.k === "a") { this.alanlar.delete(e.id); for (const id of e.n || []) { const st = this.an.get(id); if (st) { st.delete(e.id); if (!st.size) this.an.delete(id); } } return; }
    if (e.k === "r") { for (const x of new Set([e.a, e.v, e.b])) { const st = this.rn.get(x); if (st) { st.delete(e.id); if (!st.size) this.rn.delete(x); } } return; }
    if (e.k === "y") {
      for (const n of e.n) { const a = this.par.get(n); if (!a) continue; const i = a.indexOf(e.id); if (i >= 0) a.splice(i, 1); if (!a.length) this.par.delete(n); }
      for (const c of this.wcell.get(e.id) || []) { const s = this.wgrid.get(c); if (s) { s.delete(e.id); if (!s.size) this.wgrid.delete(c); } }
      this.wcell.delete(e.id);
    } else if (e.k === "u" || e.k === "l" || e.k === "o") { this._gridDel(this.pgrid, e.x, e.y, e.id); if (e.d != null) { const s = this.ek.get(e.d); if (s) { s.delete(e.id); if (!s.size) this.ek.delete(e.d); } } if (e.a != null) { const s = this.es.get(e.a); if (s) { s.delete(e.id); if (!s.size) this.es.delete(e.a); } } }
  }
  _gridAdd(g, x, y, id) { const k = ck(Math.floor(x / CELL), Math.floor(y / CELL)); let s = g.get(k); if (!s) g.set(k, s = new Set()); s.add(id); }
  _gridDel(g, x, y, id) { const k = ck(Math.floor(x / CELL), Math.floor(y / CELL)); const s = g.get(k); if (s) { s.delete(id); if (!s.size) g.delete(k); } }
  _idxWay(w) {
    if (!w || w.k !== "y") return;
    for (const c of this.wcell.get(w.id) || []) { const s = this.wgrid.get(c); if (s) { s.delete(w.id); if (!s.size) this.wgrid.delete(c); } }
    let x0 = 2, y0 = 2, x1 = -1, y1 = -1;
    for (const id of w.n) { const n = this.e.get(id); if (!n) continue; if (n.x < x0) x0 = n.x; if (n.x > x1) x1 = n.x; if (n.y < y0) y0 = n.y; if (n.y > y1) y1 = n.y; }
    w.bb = [x0, y0, x1, y1];
    const cells = [];
    if (x1 >= x0) for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) for (let cy = Math.floor(y0 / CELL); cy <= Math.floor(y1 / CELL); cy++) {
      const k = ck(cx, cy); let s = this.wgrid.get(k); if (!s) this.wgrid.set(k, s = new Set()); s.add(w.id); cells.push(k);
    }
    this.wcell.set(w.id, cells);
  }

  /* ---------- sorgular ---------- */
  waysIn(x0, y0, x1, y1) {
    const out = new Set();
    for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) for (let cy = Math.floor(y0 / CELL); cy <= Math.floor(y1 / CELL); cy++) {
      const s = this.wgrid.get(ck(cx, cy)); if (!s) continue;
      for (const id of s) { const w = this.e.get(id); const b = w.bb; if (b[2] >= x0 && b[0] <= x1 && b[3] >= y0 && b[1] <= y1) out.add(w); }
    }
    return out;
  }
  pointsIn(x0, y0, x1, y1) {
    const out = [];
    for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) for (let cy = Math.floor(y0 / CELL); cy <= Math.floor(y1 / CELL); cy++) {
      const s = this.pgrid.get(ck(cx, cy)); if (!s) continue;
      for (const id of s) { const p = this.e.get(id); if (p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1) out.push(p); }
    }
    return out;
  }
  parents(nid) { return (this.par.get(nid) || []).map(id => this.e.get(id)); }
  // noktanın kaç yol ucunda/içinde geçtiği (kavşak mı?)
  useCount(nid) { let c = 0; for (const w of this.parents(nid)) for (const n of w.n) if (n === nid) c++; return c; }
  isJunction(nid) { const p = this.par.get(nid); return !!p && p.length > 1; }

  /* ---------- işlemler (geri alınabilir) ---------- */
  begin(label) { if (this.tx) this.commit(); this.tx = { label, before: new Map() }; }
  touch(id) {
    const cur = this.e.get(id); const snap = cur ? clone(cur) : null;
    if (this.tx && !this.tx.before.has(id)) this.tx.before.set(id, snap);
    if (!this.orig.has(id)) this.orig.set(id, snap);
  }
  put(e) { this.touch(e.id); this._set(e); return e; }
  remove(id) { if (!this.e.has(id)) return; this.touch(id); this._del(id); }
  moveNode(id, lat, lon) {
    const n = this.e.get(id); this.touch(id); this._set(Object.assign({}, n, { lat: r6(lat), lon: r6(lon) }));
    for (const p of this.attached(id)) { this.touch(p.id); this._set(Object.assign({}, p, { lat: r6(lat), lon: r6(lon) })); }
  }
  movePoint(id, lat, lon) { const p = this.e.get(id); this.touch(id); this._set(Object.assign({}, p, { lat: r6(lat), lon: r6(lon) })); }
  commit() {
    if (this.tx && this.onKapat) { try { this.onKapat(this.tx); } catch (e) { console.error(e); } }
    const tx = this.tx; this.tx = null; if (!tx) return false;
    const after = new Map(); let changed = false;
    for (const [id, b] of tx.before) { const a = this.e.get(id); const s = a ? clone(a) : null; after.set(id, s); if (!same(b, s)) changed = true; }
    if (!changed) return false;
    this.undoS.push({ label: tx.label, before: tx.before, after }); this.redoS.length = 0;
    if (this.undoS.length > 300) this.undoS.shift();
    this.onChange(); return true;
  }
  // son n işlemi tek işlem yap (çizim adımları -> "Yol çizildi")
  mergeLast(n, label) {
    if (n <= 0) return;
    const L = this.undoS.splice(-n, n), before = new Map(), after = new Map();
    for (const h of L) { for (const [id, s] of h.before) if (!before.has(id)) before.set(id, s); for (const [id, s] of h.after) after.set(id, s); }
    this.undoS.push({ label, before, after }); this.onChange();
  }
  cancel() { const tx = this.tx; this.tx = null; if (!tx) return; this._apply(tx.before); this.onChange(); }
  _apply(m) {
    // önce yollar kaldırılsın, sonra noktalar konsun, sonra yollar (dizin tutarlı kalsın)
    const ent = [...m.entries()];
    for (const [id, s] of ent) if (!s) this._del(id);
    for (const [id, s] of ent) if (s && s.k !== "y") this._set(clone(s));
    for (const [id, s] of ent) if (s && s.k === "y") this._set(clone(s));
  }
  // açık işlemi iptal et (hiçbir şey değişmemiş gibi)
  undo() { if (this.tx) this.commit(); const h = this.undoS.pop(); if (!h) return null; this._apply(h.before); this.redoS.push(h); this.onChange(); return h; }
  redo() { const h = this.redoS.pop(); if (!h) return null; this._apply(h.after); this.undoS.push(h); this.onChange(); return h; }

  /* ---------- değişiklik özeti ---------- */
  changes() {
    const out = { eklenen: 0, degisen: 0, silinen: 0, ids: [] };
    for (const [id, o] of this.orig) {
      const c = this.e.get(id) || null; if (same(o, c ? clone(c) : null)) continue;
      out.ids.push(id); if (!o) out.eklenen++; else if (!c) out.silinen++; else out.degisen++;
    }
    out.toplam = out.ids.length; return out;
  }
  // yüklemeden beri yapılan her şeyi tek (geri alınabilir) işlemle geri çevir
  revertAll(label) {
    this.begin(label); const m = new Map(this.orig);
    for (const id of m.keys()) this.touch(id);
    this._apply(m); return this.commit();
  }
  // tabelanın kolu: kolun ilk noktasının konumu (Caradar rota eşleştirmesi için; kaydederken hesaplanır)
  _hl(e) { const n = e.h != null && this.e.get(e.h); return n && n.k === "n" ? [n.lat, n.lon] : undefined; }
  // kaydedilecek meta: zemin renk seçimleri dahil
  metaOut(extra) {
    const r = (this.e.get(-1) || {}).renk || {}, m = Object.assign({}, this.meta, extra);
    if (Object.keys(r).length) m.alanRenk = Object.fromEntries(Object.keys(r).sort().map(k => [k, r[k]])); else delete m.alanRenk;
    return m;
  }
  // (x, y) merkatör noktası alanın içinde mi
  alanIcinde(a, x, y) {
    if (x < a.b[0] || x > a.b[2] || y < a.b[1] || y > a.b[3]) return false;
    let ic = false; const m = a.m;
    for (let i = 0, j = m.length - 1; i < m.length; j = i++) if ((m[i][1] > y) !== (m[j][1] > y) && x < (m[j][0] - m[i][0]) * (y - m[i][1]) / (m[j][1] - m[i][1]) + m[i][0]) ic = !ic;
    return ic;
  }
  resetBase() { this.orig.clear(); this.undoS.length = 0; this.redoS.length = 0; this.onChange(); }

  /* ---------- karolara böl ve yaz ---------- */
  tileKey(lat, lon) { const m = this.meta; return Math.floor((lat - m.kutu[0]) / m.karo) + "_" + Math.floor((lon - m.kutu[1]) / m.karo); }
  serializeAll() {
    const T = new Map(); const g = k => { let t = T.get(k); if (!t) T.set(k, t = { n: [], y: [], u: [], l: [], o: [], r: [], a: [] }); return t; };
    for (const e of this.e.values()) {
      if (e.k === "n") g(this.tileKey(e.lat, e.lon)).n.push(e);
      else if (e.k === "y") { const f = this.e.get(e.n[0]); if (f) g(this.tileKey(f.lat, f.lon)).y.push(e); }
      else if (e.k === "u") g(this.tileKey(e.lat, e.lon)).u.push(e);
      else if (e.k === "l") g(this.tileKey(e.lat, e.lon)).l.push(e);
      else if (e.k === "o") g(this.tileKey(e.lat, e.lon)).o.push(e);
      else if (e.k === "a") g(this.tileKey(e.p[0][0], e.p[0][1])).a.push(e);
      else if (e.k === "r" && this.yasakGecerli(e)) { const n = this.e.get(e.v); g(this.tileKey(n.lat, n.lon)).r.push(e); }
    }
    const out = new Map(); const byId = (a, b) => a.id - b.id;
    for (const [k, t] of T) {
      t.n.sort(byId); t.y.sort(byId); t.u.sort(byId); t.l.sort(byId); t.o.sort(byId); t.r.sort(byId); t.a.sort(byId);
      const n = t.n.map(e => JSON.stringify([e.id, e.lat, e.lon]));
      const y = t.y.map(e => { const o = { id: e.id, n: e.n }; for (const k of TAG_ORDER) if (e.tg[k] != null && e.tg[k] !== "") o[k] = e.tg[k]; for (const k of Object.keys(e.tg).sort()) if (!(k in o) && e.tg[k] != null && e.tg[k] !== "") o[k] = e.tg[k]; return JSON.stringify(o); });
      // bilinen alanlar sabit sırada, sonra bu sürümün tanımadığı alanlar (ileride eklenenler) aynen korunur
      const u = t.u.map(e => JSON.stringify(pick(e, ["id", "t", "lat", "lon", "d", "yon", "hiz", "a", "m", "tm", "not"])));
      const l = t.l.map(e => JSON.stringify(pick(Object.assign({}, e, { r: e.r && e.r.map(x => pick(x, ["t", "a", "z", "lg", "lv"])), hl: this._hl(e) }), ["id", "lat", "lon", "d", "yon", "h", "hl", "c", "r", "not"])));
      const o = t.o.map(e => JSON.stringify(pick(e, ["id", "t", "lat", "lon", "ad", "lg", "s", "tip", "uc", "izin", "kap", "yuk", "giris", "ait", "not"])));
      const r = t.r.map(e => { const n = this.e.get(e.v); return JSON.stringify(pick(Object.assign({}, e, { lat: n.lat, lon: n.lon }), ["id", "a", "v", "b", "lat", "lon"])); });
      out.set(k, `{"n":[\n${n.join(",\n")}\n],"y":[\n${y.join(",\n")}\n],"u":[\n${u.join(",\n")}\n],"l":[\n${l.join(",\n")}\n]${o.length ? `,"o":[\n${o.join(",\n")}\n]` : ""}${r.length ? `,"r":[\n${r.join(",\n")}\n]` : ""}${t.a.length ? `,"a":[\n${t.a.map(e => JSON.stringify(pick(e, ["id", "t", "ad", "p", "n"]))).join(",\n")}\n]` : ""}}\n`);
    }
    return out;
  }
}

// editörün kendi iç alanları (dosyaya yazılmaz)
const IC = new Set(["k", "x", "y", "bb", "m", "b", "yol", "yolO"]);
function pick(e, keys) {
  const o = {}; for (const k of keys) if (e[k] != null && e[k] !== "") o[k] = e[k];
  for (const k of Object.keys(e).sort()) if (!(k in o) && !IC.has(k) && !keys.includes(k) && e[k] != null && e[k] !== "") o[k] = e[k];
  return o;
}
export function clone(e) {
  if (!e) return null;
  const o = Object.assign({}, e);
  delete o.bb;
  if (o.n) o.n = o.n.slice();
  if (o.p) o.p = o.p.slice();
  if (o.tg) o.tg = Object.assign({}, o.tg);
  if (o.r) o.r = o.r.map(r => Object.assign({}, r));
  return o;
}
export function same(a, b) {
  if (a === b) return true; if (!a || !b) return false;
  return JSON.stringify(strip(a)) === JSON.stringify(strip(b));
}
function strip(e) {
  const o = {};
  for (const k of Object.keys(e).sort()) if (k !== "x" && k !== "y" && k !== "bb" && k !== "m" && k !== "b" && k !== "yol" && k !== "yolO") o[k] = k === "tg" ? strip(e[k]) : e[k];
  return o;
}

// metin karması (karo değişti mi?)
export function hash(s) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16) + (h1 >>> 0).toString(16);
}
