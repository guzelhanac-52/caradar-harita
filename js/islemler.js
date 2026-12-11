/* Düzenleme işlemleri. Her biri açık bir işlem (v.begin) içinde çağrılır. */
import { clone } from "./veri.js";

// Yolun i. ve i+1. noktası arasına yeni nokta ekle
export function insertOnSegment(v, wid, i, lat, lon) {
  const id = v.newId();
  v.put({ id, k: "n", lat, lon });
  const w = clone(v.e.get(wid)); yasakAraya(v, w.n[i], w.n[i + 1], id); w.n.splice(i + 1, 0, id); v.put(w);
  return id;
}
// x-y parçasının arasına m girince: x'te y yönündeki (ve y'de x yönündeki) dönüş yasakları artık m'yi gösterir
function yasakAraya(v, x, y, m) {
  for (const r of v.yasaklar(x).concat(v.yasaklar(y))) {
    const c = Object.assign({}, r);
    if (r.v === x) { if (r.a === y) c.a = m; if (r.b === y) c.b = m; }
    if (r.v === y) { if (r.a === x) c.a = m; if (r.b === x) c.b = m; }
    if (c.a !== r.a || c.b !== r.b) v.put(c);
  }
}
// Var olan noktayı bir yolun kenarına ekle (kavşak oluşur)
export function addNodeToSegment(v, wid, i, nid) {
  const w = clone(v.e.get(wid)); if (w.n[i] === nid || w.n[i + 1] === nid) return; yasakAraya(v, w.n[i], w.n[i + 1], nid); w.n.splice(i + 1, 0, nid); v.put(w);
}

// a noktasını b noktasına kat: a'yı kullanan her yol artık b'yi kullanır
export function mergeNodes(v, a, b) {
  if (a === b) return;
  for (const w0 of v.parents(a)) {
    const w = clone(w0);
    w.n = w.n.map(x => x === a ? b : x).filter((x, i, arr) => i === 0 || x !== arr[i - 1]);
    if (w.n.length < 2) v.remove(w.id); else v.put(w);
  }
  for (const p of v.attached(a)) v.put(Object.assign({}, p, { d: b, lat: v.e.get(b).lat, lon: v.e.get(b).lon }));
  for (const r of v.yasaklar(a)) { const c = Object.assign({}, r); for (const k of ["a", "v", "b"]) if (c[k] === a) c[k] = b; if (c.a === c.v || c.b === c.v) v.remove(r.id); else v.put(c); }
  v.remove(a);
}

// Noktanın yol(lar)ın iç noktası olduğu yerlerden bölünebilir mi?
export function canSplit(v, nid) {
  return v.parents(nid).some(w => { const i = w.n.indexOf(nid); const closed = w.n[0] === w.n[w.n.length - 1];
    return closed ? w.n.length > 3 : i > 0 && i < w.n.length - 1; });
}
// Böl: yolu bu noktada ikiye ayır (yeni yol aynı etiketleri alır). onlyWay verilirse yalnız o yol.
export function split(v, nid, onlyWay) {
  const made = [];
  for (const w0 of v.parents(nid)) {
    if (onlyWay && w0.id !== onlyWay) continue;
    const n = w0.n, closed = n[0] === n[n.length - 1];
    if (closed) {
      // kapalı yol: bu noktadan başlayıp bu noktada biten açık yola çevir, sonra karşı noktadan böl
      const k = n.indexOf(nid); if (k < 0 || n.length < 4) continue;
      const ring = n.slice(0, -1), rot = ring.slice(k).concat(ring.slice(0, k));
      const mid = Math.floor(rot.length / 2);
      const a = clone(w0); a.n = rot.slice(0, mid + 1); v.put(a);
      const b = { id: v.newId(), k: "y", n: rot.slice(mid).concat([nid]), tg: Object.assign({}, w0.tg) }; v.put(b); made.push(b.id);
      continue;
    }
    const i = n.indexOf(nid); if (i <= 0 || i >= n.length - 1) continue;
    const a = clone(w0); a.n = n.slice(0, i + 1); v.put(a);
    const b = { id: v.newId(), k: "y", n: n.slice(i), tg: Object.assign({}, w0.tg) }; v.put(b); made.push(b.id);
  }
  return made;
}

// Ayır: kavşaktaki ortak noktayı kopar. Her yol kendi noktasını alır (aynı yerde; sonra sürükleyerek ayır).
export function canDisconnect(v, nid) { return (v.par.get(nid) || []).length > 1; }
export function disconnect(v, nid, onlyWay) {
  const n = v.e.get(nid), made = [], ws = v.parents(nid);
  const targets = onlyWay ? ws.filter(w => w.id === onlyWay) : ws.slice(1);
  for (const w0 of targets) {
    const id = v.newId(); v.put({ id, k: "n", lat: n.lat, lon: n.lon }); made.push(id);
    const w = clone(w0); w.n = w.n.map(x => x === nid ? id : x); v.put(w);
  }
  return made;
}
// Yolu bütün kavşaklarından kopar
export function disconnectWay(v, wid) {
  const w = v.e.get(wid); let c = 0;
  for (const nid of new Set(w.n)) if (v.parents(nid).length > 1) { disconnect(v, nid, wid); c++; }
  return c;
}

// Noktayı sil: yollardan çıkar, 2 noktadan kısa kalan yolu sil
export function deleteNode(v, nid) {
  // komşu kol noktası silinirse yasak kolun bir sonraki noktasını gösterir; kavşak silinirse yasak gider
  for (const r of v.yasaklar(nid)) {
    if (r.v === nid) { v.remove(r.id); continue; }
    const c = Object.assign({}, r);
    for (const k of ["a", "b"]) if (c[k] === nid) for (const w of v.parents(nid)) w.n.forEach((id, i) => { if (id === nid && (w.n[i - 1] === r.v || w.n[i + 1] === r.v)) { const o = w.n[i - 1] === r.v ? w.n[i + 1] : w.n[i - 1]; if (o != null && o !== r.v) c[k] = o; } });
    if (c.a === nid || c.b === nid) v.remove(r.id); else v.put(c);
  }
  for (const w0 of v.parents(nid)) {
    const w = clone(w0); const closed = w.n[0] === w.n[w.n.length - 1];
    w.n = w.n.filter(x => x !== nid).filter((x, i, a) => i === 0 || x !== a[i - 1]);
    if (closed && w.n.length > 2 && w.n[0] !== w.n[w.n.length - 1]) w.n.push(w.n[0]);
    if (w.n.length < 2 || (closed && w.n.length < 4)) deleteWay(v, w.id, nid); else v.put(w);
  }
  for (const p of v.attached(nid)) v.remove(p.id);
  v.remove(nid);
}
// Yolu sil: yalnız bu yola ait noktalar da silinir
export function deleteWay(v, wid, skip) {
  const w = v.e.get(wid); if (!w) return;
  const ns = new Set(w.n);
  v.remove(wid);
  for (const nid of ns) if (nid !== skip && !(v.par.get(nid) || []).length) { for (const p of v.attached(nid)) v.remove(p.id); for (const r of v.yasaklar(nid)) v.remove(r.id); v.remove(nid); }
}
export function reverseWay(v, wid) {
  const w = clone(v.e.get(wid)); w.n.reverse();
  if (w.tg.tek === 1) w.tg.tek = -1; else if (w.tg.tek === -1) w.tg.tek = 1;
  v.put(w);
}
// İki yolu ortak uçtan birleştir (etiketler birincinin)
export function canJoin(v, a, b) {
  const A = v.e.get(a), B = v.e.get(b); if (!A || !B || a === b) return false;
  const ea = [A.n[0], A.n[A.n.length - 1]], eb = [B.n[0], B.n[B.n.length - 1]];
  return ea.some(x => eb.includes(x));
}
export function join(v, a, b) {
  const A = clone(v.e.get(a)), B = v.e.get(b);
  let an = A.n, bn = B.n.slice();
  if (an[an.length - 1] === bn[0]) an = an.concat(bn.slice(1));
  else if (an[an.length - 1] === bn[bn.length - 1]) an = an.concat(bn.reverse().slice(1));
  else if (an[0] === bn[bn.length - 1]) an = bn.concat(an.slice(1));
  else if (an[0] === bn[0]) an = bn.reverse().concat(an.slice(1));
  else return false;
  for (const [k, val] of Object.entries(B.tg)) if (A.tg[k] == null) A.tg[k] = val;
  A.n = an; v.remove(b); v.put(A); return true;
}

// silinince birlikte gidecek uyarı/tabela sayısı
export function lostWithNode(v, nid) { return v.attached(nid).length; }
export function lostWithWay(v, wid) {
  const w = v.e.get(wid); if (!w) return 0; let c = 0;
  for (const nid of new Set(w.n)) if ((v.par.get(nid) || []).length === 1) c += v.attached(nid).length;
  return c;
}

// Yola kavis ver: var olan noktalar yerinde kalır (kavşaklar, bağlı uyarılar bozulmaz),
// kıvrılan parçaların arasına yumuşak eğri üzerinde ara noktalar eklenir. Eklenen nokta sayısını döndürür.
export function kavisVer(v, wid) {
  const w0 = v.e.get(wid); if (!w0 || w0.n.length < 3) return 0;
  const kapali = w0.n[0] === w0.n[w0.n.length - 1], N = w0.n.map(id => v.e.get(id)); if (N.some(n => !n)) return 0;
  const k = Math.cos(N[0].lat * Math.PI / 180), P = N.map(n => [n.lon * 111320 * k, n.lat * 110540]);
  const L = P.length, at = i => kapali ? P[((i % (L - 1)) + (L - 1)) % (L - 1)] : P[Math.max(0, Math.min(L - 1, i))];
  const ac = (a, b, c) => { const u = Math.atan2(b[1] - a[1], b[0] - a[0]), t = Math.atan2(c[1] - b[1], c[0] - b[0]); return Math.abs(((t - u) * 180 / Math.PI + 540) % 360 - 180); };
  const yeni = [w0.n[0]]; let eklenen = 0;
  for (let i = 0; i < L - 1; i++) {
    const p1 = P[i], p2 = P[i + 1], len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    let p0 = (i > 0 || kapali) ? at(i - 1) : null, p3 = (i < L - 2 || kapali) ? at(i + 2) : null;
    const d1 = p0 ? ac(p0, p1, p2) : 0, d2 = p3 ? ac(p1, p2, p3) : 0;
    if (!p0) p0 = [2 * p1[0] - p2[0], 2 * p1[1] - p2[1]]; if (!p3) p3 = [2 * p2[0] - p1[0], 2 * p2[1] - p1[1]];
    const say = len < 12 || (d1 < 8 && d2 < 8) || d1 > 120 || d2 > 120 ? 0 : Math.min(6, Math.floor(len / 10));
    for (let s = 1; s <= say; s++) {
      const q = catmull(p0, p1, p2, p3, s / (say + 1));
      // düz çizgiden 0,6 m'den az sapan nokta gereksiz
      if (Math.abs((p2[0] - p1[0]) * (q[1] - p1[1]) - (p2[1] - p1[1]) * (q[0] - p1[0])) / len < 0.6) continue;
      const id = v.newId(); v.put({ id, k: "n", lat: Math.round(q[1] / 110540 * 1e6) / 1e6, lon: Math.round(q[0] / (111320 * k) * 1e6) / 1e6 });
      yeni.push(id); eklenen++;
    }
    yeni.push(w0.n[i + 1]);
  }
  if (eklenen) { const w = clone(w0); w.n = yeni; v.put(w); }
  return eklenen;
}
// merkezcil Catmull-Rom: p1 ile p2 arasında t (0..1) noktası
function catmull(p0, p1, p2, p3, t) {
  const d = (a, b) => Math.max(1e-6, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])));
  const t0 = 0, t1 = t0 + d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3), u = t1 + (t2 - t1) * t;
  const L = (a, b, ta, tb) => [0, 1].map(j => ((tb - u) * a[j] + (u - ta) * b[j]) / (tb - ta));
  const A1 = L(p0, p1, t0, t1), A2 = L(p1, p2, t1, t2), A3 = L(p2, p3, t2, t3);
  const B1 = L(A1, A2, t0, t2), B2 = L(A2, A3, t1, t3);
  return L(B1, B2, t1, t2);
}
