/* Kutunun dışındaki bir güzergâhı (ör. Ankara–Ordu) OSM'den bir kez alınmış ham veriden haritaya ekler.
   Kullanım: node araclar/v51_yol_ekle.mjs <ham klasörü> <rota1.json> [<rota2.json>] --koy=enlem,boylam,yarıçap --ad="Ankara – Topluca" [--yaz]
   Var olan hiçbir kayıt değiştirilmez; yalnız yeni nokta, yol ve uyarı eklenir. Bir güzergâh için bir kez çalıştırılır. */
import fs from "fs"; import path from "path"; import { fileURLToPath } from "url";
const kok = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), HD = path.join(kok, "harita");
const { Veri, dist, brg, r6 } = await import(path.join(kok, "js/veri.js")); const { tekGidis } = await import(path.join(kok, "js/yon.js"));
const { araIndex } = await import(path.join(kok, "js/ara.js"));
const arg = process.argv.slice(2), opt = Object.fromEntries(arg.filter(a => a.startsWith("--")).map(a => { const [k, ...x] = a.slice(2).split("="); return [k, x.join("=") || true]; })), [ham, ...rotalar] = arg.filter(a => !a.startsWith("--"));
const KOY = opt.koy.split(",").map(Number), SERIT = 90, AL = 130, KIRP = 400; // m: kapsam yarıçapı, yola bu kadar yakın yollar alınır, yan yollar bu uzaklıkta kesilir
/* ---------- var olan harita ---------- */
const meta = JSON.parse(fs.readFileSync(path.join(HD, "meta.json"), "utf8")), v = new Veri(); v.meta = meta; const K = meta.kutu;
const dos = k => path.join(HD, "karo", k + ".json"), eski = new Map();
for (const k of meta.karolar) { const t = fs.readFileSync(dos(k), "utf8"); eski.set(k, t); v.loadTile(JSON.parse(t)); }
v.finishLoad(); for (const [k, t] of v.serializeAll()) if (eski.get(k) !== t) throw new Error("karo değişmeden yazılamıyor: " + k);
let sira = 0; const eskiN = [...v.e.values()].filter(e => e.k === "n"); for (const id of v.e.keys()) if (id < 1e12 && id > sira) sira = id;
const yeniYol = new Set(), yeniId = () => ++sira;
/* ---------- güzergâh ---------- */
const kutuda = (a, b) => a >= K[0] && a <= K[2] && b >= K[1] && b <= K[3];
const uz = (p, a, b) => { const kx = Math.cos(p[0] * Math.PI / 180) * 111320, ax = (a[1] - p[1]) * kx, ay = (a[0] - p[0]) * 110540, vx = (b[1] - a[1]) * kx, vy = (b[0] - a[0]) * 110540, L = vx * vx + vy * vy, u = L ? Math.max(0, Math.min(1, -(ax * vx + ay * vy) / L)) : 0; return [Math.hypot(ax + u * vx, ay + u * vy), u]; };
const ince = (P, e) => { const tut = new Uint8Array(P.length); tut[0] = tut[P.length - 1] = 1; const S = [[0, P.length - 1]]; while (S.length) { const [a, b] = S.pop(); let m = 0, mi = -1; for (let i = a + 1; i < b; i++) { const d = uz(P[i], P[a], P[b])[0]; if (d > m) { m = d; mi = i; } } if (m > e) { tut[mi] = 1; S.push([a, mi], [mi, b]); } } return P.filter((_, i) => tut[i]); };
const izgara = L => { const G = new Map(), g = 0.01; for (const [a, b] of L) for (let x = Math.floor((Math.min(a[0], b[0]) - .006) / g); x <= Math.floor((Math.max(a[0], b[0]) + .006) / g); x++) for (let y = Math.floor((Math.min(a[1], b[1]) - .006) / g); y <= Math.floor((Math.max(a[1], b[1]) + .006) / g); y++) { const c = x + "_" + y; (G.get(c) || G.set(c, []).get(c)).push([a, b]); } return p => { let m = 1e9; for (const [a, b] of G.get(Math.floor(p[0] / g) + "_" + Math.floor(p[1] / g)) || []) m = Math.min(m, uz(p, a, b)[0]); return m; }; };
const R = rotalar.map(f => JSON.parse(fs.readFileSync(f, "utf8")).map(q => [r6(q[1]), r6(q[0])])), ROTA = R.map(P => ince(P, 4)); if (!R.length) throw new Error("rota yok");
const uzak = izgara(ROTA.flatMap(P => P.slice(1).map((q, i) => [P[i], q]))), koyde = p => dist(p[0], p[1], KOY[0], KOY[1]) <= KOY[2];
/* ---------- ham OSM ---------- */
const W = new Map(), N = new Map(), nk = new Map();
for (const f of fs.readdirSync(ham)) for (const e of JSON.parse(fs.readFileSync(path.join(ham, f), "utf8")).elements) {
  if (e.type === "way" && e.geometry && !W.has(e.id)) { W.set(e.id, e); e.nodes.forEach((n, i) => nk.set(n, [r6(e.geometry[i].lat), r6(e.geometry[i].lon)])); } else if (e.type === "node" && e.tags) N.set(e.id, e); }
const HW = { motorway: "otoyol", trunk: "sehirlerarasi", primary: "anacadde", secondary: "cadde", tertiary: "cadde", unclassified: "sokak", residential: "sokak", living_street: "sokak", service: "icyol", track: "toprak" };
const KOTU = new Set(["parking_aisle", "driveway", "drive-through", "emergency_access"]);
const sayi = s => { const m = /^\s*(\d+(?:[.,]\d+)?)\s*(m|km\/h|kmh)?\s*$/.exec(s || ""); const x = m ? +m[1].replace(",", ".") : 0; return x > 0 ? x : null; };
// var olan haritanın kenarındaki noktalar: aynı yerdeki OSM noktası onun yerine geçer (yollar birbirine bağlansın)
const yer = new Map(); for (const n of eskiN) if (!kutuda(n.lat, n.lon) || Math.min(n.lat - K[0], K[2] - n.lat, n.lon - K[1], K[3] - n.lon) < .03) yer.set(n.lat + "," + n.lon, n.id);
const kimlik = new Map(); let bagli = 0;
const nokta = o => { let id = kimlik.get(o); if (id) return id; const [a, b] = nk.get(o); id = yer.get(a + "," + b); if (id) bagli++; else { id = yeniId(); v._set({ id, k: "n", lat: a, lon: b }); } kimlik.set(o, id); return id; };
const yeni = { yol: 0, uyari: {} }; let km = 0;
for (const w of [...W.values()].sort((a, b) => a.id - b.id)) {
  const t = w.tags || {}, h = t.highway.replace(/_link$/, ""), tur = HW[h]; if (!tur || t.area === "yes" || KOTU.has(t.service) || ["private", "no"].includes(t.access)) continue;
  const g = w.nodes.map(n => nk.get(n)); if (g.some(q => kutuda(q[0], q[1]))) continue; // Ankara haritasında zaten var
  const kd = g.map(koyde), ud = g.map(uzak); if ((tur === "icyol" || tur === "toprak") && !kd.some(Boolean)) continue;
  const yakin = kd.some(Boolean) || g.some((q, i) => ud[i] <= AL || (i && uzakSeg(g[i - 1], q) <= AL)); if (!yakin) continue;
  // yan yolun uzağı alınmaz: şeritteki (ya da köydeki) parçaları, birer nokta fazlasıyla
  const ic = g.map((q, i) => kd[i] || ud[i] <= KIRP), P = []; let c = null;
  for (let i = 0; i < g.length; i++) { if (ic[i] || ic[i - 1] || ic[i + 1] || (i && uzakSeg(g[i - 1], g[i]) <= AL) || (i + 1 < g.length && uzakSeg(g[i], g[i + 1]) <= AL)) (c || P.push(c = []), c).push(w.nodes[i]); else c = null; }
  for (const p of P) {
    if (p.length < 2) continue; const n = p.map(nokta).filter((x, i, a) => x !== a[i - 1]); if (n.length < 2) continue;
    const tg = { tur }; if (/_link$/.test(t.highway)) tg.bag = 1; if (t.name) tg.ad = t.name; if (t.ref) tg.no = t.ref;
    let x = sayi(t.lanes); if (x) tg.serit = Math.round(x); x = sayi(t.maxspeed); if (x) tg.hiz = Math.round(x); x = sayi(t.width); if (x) tg.gen = x;
    if (["yes", "1", "true"].includes(t.oneway) || (t.junction === "roundabout" && t.oneway !== "no") || (h === "motorway" && !t.oneway)) tg.tek = 1; else if (t.oneway === "-1") tg.tek = -1;
    if (t.junction === "roundabout") tg.donel = 1; if (t.bridge && t.bridge !== "no") tg.kopru = 1; if (t.tunnel && t.tunnel !== "no") tg.tunel = 1;
    const id = yeniId(); v._set({ id, k: "y", n, tg }); v._idxWay(v.e.get(id)); yeni.yol++; yeniYol.add(id);
    for (let i = 1; i < n.length; i++) { const a = v.e.get(n[i - 1]), b = v.e.get(n[i]); km += dist(a.lat, a.lon, b.lat, b.lon) / 1000; }
  }
}
function uzakSeg(a, b) { const s = Math.max(1, Math.ceil(dist(a[0], a[1], b[0], b[1]) / 60)); let m = 1e9; for (let i = 0; i <= s; i++) m = Math.min(m, uzak([a[0] + (b[0] - a[0]) * i / s, a[1] + (b[1] - a[1]) * i / s])); return m; }
/* ---------- uyarılar: radar, ışık, kasis (yol noktasına bağlı) ---------- */
let atla = 0;
for (const e of [...N.values()].sort((a, b) => a.id - b.id)) {
  const t = e.tags, tur = t.highway === "speed_camera" ? "radar" : t.highway === "traffic_signals" ? "isik" : t.traffic_calming ? "kasis" : null; if (!tur || kutuda(e.lat, e.lon)) continue;
  let d = kimlik.get(e.id), la = r6(e.lat), lo = r6(e.lon);
  if (!d || !v.parents(d).length) { // yolun kenarındaki kamera: 25 m içindeki en yakın yeni yola
    let m = 25, H = null; const X = v.e; for (const w of v.waysIn(...(() => { const n = new Veri(); n._set({ id: 1, k: "n", lat: la, lon: lo }); const q = n.e.get(1), s = 1e-6; return [q.x - s, q.y - s, q.x + s, q.y + s]; })())) if (HW_ARAC(w)) for (let i = 1; i < w.n.length; i++) { const a = X.get(w.n[i - 1]), b = X.get(w.n[i]), [q, u] = uz([la, lo], [a.lat, a.lon], [b.lat, b.lon]); if (q < m) { m = q; H = [w, i, u, a, b]; } }
    if (!H || !yeniYol.has(H[0].id)) { atla++; continue; }
    const [w, i, u, a, b] = H, na = dist(la, lo, a.lat, a.lon), nb = dist(la, lo, b.lat, b.lon), dl = dist(a.lat, a.lon, b.lat, b.lon);
    if (u * dl < 3) d = a.id; else if ((1 - u) * dl < 3) d = b.id; else { d = yeniId(); v._set({ id: d, k: "n", lat: r6(a.lat + (b.lat - a.lat) * u), lon: r6(a.lon + (b.lon - a.lon) * u) }); const n = w.n.slice(); n.splice(i, 0, d); v._set({ id: w.id, k: "y", n, tg: w.tg }); v._idxWay(v.e.get(w.id)); }
  }
  const n = v.e.get(d), u = { id: yeniId(), k: "u", t: tur, lat: n.lat, lon: n.lon, d }; let g = tekGidis(v, d);
  if (g == null) { // çift yönlü yol: OSM'de yön yazıyorsa
    const y = t["traffic_signals:direction"] || t["camera:direction"] || t.direction, w = [...W.values()].find(w => w.nodes.includes(e.id));
    if (/^\d+$/.test(y || "") && tur === "radar") g = +y % 360; else if (w && (y === "forward" || y === "backward")) { const i = w.nodes.indexOf(e.id), a = nk.get(w.nodes[Math.max(0, i - 1)]), b = nk.get(w.nodes[Math.min(w.nodes.length - 1, i + 1)]); g = Math.round(brg(a[0], a[1], b[0], b[1]) + (y === "backward" ? 180 : 0)) % 360; } }
  if (g != null) u.yon = g; const hz = tur === "radar" && sayi(t.maxspeed); if (hz) u.hiz = Math.round(hz);
  v._set(u); yeni.uyari[tur] = (yeni.uyari[tur] || 0) + 1;
}
function HW_ARAC(w) { return !["icyol", "ozelicyol", "yaya", "toprak"].includes(w.tg.tur); }
/* ---------- yaz ---------- */
const out = v.serializeAll(), say = { yeniKaro: 0, buyuyen: 0 }; let eskiB = 0, yeniB = 0;
const satir = t => new Set(t.split("\n").map(x => x.replace(/,$/, "")));
for (const [k, t] of eski) { const y = out.get(k); if (!y) throw new Error("karo kayboldu " + k); eskiB += t.length; if (y === t) continue; const S = satir(y); for (const x of satir(t)) if (!S.has(x) && !/^[\]\[}{]/.test(x)) throw new Error("var olan kayıt değişti: " + k + " " + x); say.buyuyen++; }
for (const [k, t] of out) { yeniB += Buffer.byteLength(t); if (!eski.has(k)) say.yeniKaro++; }
const kf = path.join(HD, "kapsam.json"), kap = fs.existsSync(kf) ? JSON.parse(fs.readFileSync(kf, "utf8")) : { surum: 1, k: [] };
ROTA.forEach((P, i) => { const L = []; let c = null; ince(R[i], 8).forEach((q, j, A) => { const dis = x => x && !kutuda(x[0], x[1]); if (dis(q) || dis(A[j - 1]) || dis(A[j + 1])) (c || L.push(c = []), c).push(q); else c = null; }); for (const p of L) kap.k.push({ ad: opt.ad || "", r: SERIT, p }); });
kap.k.push({ ad: opt.ad || "", r: KOY[2] - 100, p: [[KOY[0], KOY[1]]] });
const kt = JSON.stringify(kap), ara = araIndex(v);
console.log({ yol: yeni.yol, km: Math.round(km), uyari: yeni.uyari, atlanan: atla, kenardaBagli: bagli, ...say, eskiMB: eskiB / 1e6, yeniMB: yeniB / 1e6, kapsamKB: kt.length / 1e3, araMB: ara.length / 1e6 });
if (opt.yaz) { for (const [k, t] of out) if (eski.get(k) !== t) fs.writeFileSync(dos(k), t); fs.writeFileSync(kf, kt); fs.writeFileSync(path.join(HD, "ara.json"), ara);
  const m = Object.assign({}, meta, { karolar: [...out.keys()].sort(), guncelleme: new Date().toISOString().replace(/\.\d+Z$/, "Z") }); fs.writeFileSync(path.join(HD, "meta.json"), JSON.stringify(m, null, 1) + "\n"); console.log("yazıldı"); }
