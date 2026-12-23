/* Bir ilçenin tamamını (yollar, zemin alanları, yerler, uyarılar, binalar) OSM'den bir kez alınmış ham veriden haritaya ekler.
   Kullanım: node araclar/v52_ilce_ekle.mjs <ham klasörü> <ilk aktarımın harita klasörü> --ad=Altınordu [--yaz]
   Ham klasör: sinir.json, yol.json, alan.json, yer.json, uyari.json, binalar.json (Overpass "out geom" / "out center tags").
   Yalnız ekler. İlk aktarımda zaten gelen yol parçaları (sonradan düzeltilmiş ya da silinmiş olsa da) yeniden eklenmez. */
import fs from "fs"; import path from "path"; import { fileURLToPath } from "url";
const kok = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), HD = path.join(kok, "harita");
const { Veri, dist, brg, r6 } = await import(path.join(kok, "js/veri.js")); const { tekGidis } = await import(path.join(kok, "js/yon.js")); const { araIndex } = await import(path.join(kok, "js/ara.js"));
const { NESNE } = await import(path.join(kok, "js/nesneler.js")); const { ALAN } = await import(path.join(kok, "js/alanlar.js"));
const [ham, ilk] = process.argv.slice(2).filter(a => !a.startsWith("--")), YAZ = process.argv.includes("--yaz"), AD = (process.argv.find(a => a.startsWith("--ad=")) || "--ad=").slice(5);
const oku = f => { try { return JSON.parse(fs.readFileSync(path.join(ham, f + ".json"), "utf8")).elements; } catch (e) { throw new Error(f + ".json okunamadı"); } };
const meta = JSON.parse(fs.readFileSync(path.join(HD, "meta.json"), "utf8")), v = new Veri(); v.meta = meta;
const dos = k => path.join(HD, "karo", k + ".json"), eski = new Map();
for (const k of meta.karolar) { const t = fs.readFileSync(dos(k), "utf8"); eski.set(k, t); v.loadTile(JSON.parse(t)); }
v.finishLoad(); for (const [k, t] of v.serializeAll()) if (eski.get(k) !== t) throw new Error("karo değişmeden yazılamıyor: " + k);
let sira = 0; for (const id of v.e.keys()) if (id < 1e12 && id > sira) sira = id;
/* ---------- ilk aktarım: hangi yol parçaları, noktalar ve uyarılar zaten gelmişti ---------- */
const kn = (a, b) => a + "," + b, ilkN = new Map(), ilkK = new Set(), ilkU = new Set(), km = JSON.parse(fs.readFileSync(path.join(ilk, "meta.json"), "utf8")), iw = [], iP = new Map();
for (const k of km.karolar) { const j = JSON.parse(fs.readFileSync(path.join(ilk, "karo", k + ".json"), "utf8")); for (const [id, a, b] of j.n) { iP.set(id, kn(a, b)); ilkN.set(kn(a, b), id); if (id > sira && id < 1e12) sira = id; } iw.push(...j.y); for (const u of j.u) { ilkU.add(u.t + kn(u.lat, u.lon)); if (u.id > sira && u.id < 1e12) sira = u.id; } for (const x of [...j.y, ...(j.o || []), ...(j.a || [])]) if (x.id > sira && x.id < 1e12) sira = x.id; }
const kenar = (p, q) => p < q ? p + "|" + q : q + "|" + p;
for (const y of iw) for (let i = 1; i < y.n.length; i++) ilkK.add(kenar(iP.get(y.n[i - 1]), iP.get(y.n[i])));
const bl = JSON.parse(fs.readFileSync(path.join(HD, "bina/liste.json"), "utf8")); // yeni numaralar binaların numaralarıyla da çakışmasın
for (const k of bl.karolar) for (const b of JSON.parse(fs.readFileSync(path.join(HD, "bina", k + ".json"), "utf8")).b) if (b[0] < 1e12 && b[0] > sira) sira = b[0];
const yeniId = () => ++sira;
/* ---------- ilçe sınırı ---------- */
const parca = oku("sinir")[0].members.filter(m => m.type === "way" && m.role === "outer").map(m => m.geometry.map(p => [r6(p.lat), r6(p.lon)]));
function halkalar(L) { const P = L.filter(p => p.length > 1).map(p => p.slice()), R = [], e = (a, b) => a[0] === b[0] && a[1] === b[1];
  while (P.length) { let h = P.pop(); for (;;) { if (e(h[0], h[h.length - 1])) break; const s = h[h.length - 1], i = P.findIndex(q => e(q[0], s) || e(q[q.length - 1], s)); if (i < 0) break; const q = P.splice(i, 1)[0]; h = h.concat((e(q[0], s) ? q : q.reverse()).slice(1)); } if (h.length > 3 && e(h[0], h[h.length - 1])) R.push(h); } return R; }
const kx = Math.cos(40.9 * Math.PI / 180) * 111320, uz = (p, a, b) => { const ax = (a[1] - p[1]) * kx, ay = (a[0] - p[0]) * 110540, vx = (b[1] - a[1]) * kx, vy = (b[0] - a[0]) * 110540, L = vx * vx + vy * vy, u = L ? Math.max(0, Math.min(1, -(ax * vx + ay * vy) / L)) : 0; return [Math.hypot(ax + u * vx, ay + u * vy), u]; };
const dp = (P, e) => { const t = new Uint8Array(P.length); t[0] = t[P.length - 1] = 1; const S = [[0, P.length - 1]]; while (S.length) { const [a, b] = S.pop(); let m = 0, mi = -1; for (let i = a + 1; i < b; i++) { const d = uz(P[i], P[a], P[b])[0]; if (d > m) { m = d; mi = i; } } if (m > e) { t[mi] = 1; S.push([a, mi], [mi, b]); } } return P.filter((_, i) => t[i]); };
const halkaSade = (h, e) => { let f = 0, m = 0; h.forEach((q, i) => { const d = dist(h[0][0], h[0][1], q[0], q[1]); if (d > m) { m = d; f = i; } }); return dp(h.slice(0, f + 1), e).slice(0, -1).concat(dp(h.slice(f), e)); }; // kapalı (son = ilk)
const m2 = h => { let s = 0; for (let i = 1; i < h.length; i++) s += (h[i - 1][1] - h[0][1]) * (h[i][0] - h[0][0]) - (h[i][1] - h[0][1]) * (h[i - 1][0] - h[0][0]); return Math.abs(s) * kx * 110540 / 2; };
const SINIR = halkalar(parca).sort((a, b) => m2(b) - m2(a)); if (!SINIR.length) throw new Error("sınır kapanmıyor");
const pip = (h, a, b) => { let c = false; for (let i = 1; i < h.length; i++) { const [y1, x1] = h[i - 1], [y2, x2] = h[i]; if ((y1 > a) !== (y2 > a) && b < (x2 - x1) * (a - y1) / (y2 - y1) + x1) c = !c; } return c; };
const icte = (a, b) => SINIR.some(h => pip(h, a, b)), say = {}, art = k => { say[k] = (say[k] || 0) + 1; };
/* ---------- yollar ---------- */
const HW = { motorway: "otoyol", trunk: "sehirlerarasi", primary: "anacadde", secondary: "cadde", tertiary: "cadde", unclassified: "sokak", residential: "sokak", living_street: "sokak", service: "icyol", track: "toprak", pedestrian: "yaya", footway: "yaya", path: "yaya", steps: "yaya" };
const sayi = s => { const m = /^\s*(\d+(?:[.,]\d+)?)\s*(m|km\/h|kmh)?\s*$/.exec(s || ""); const x = m ? +m[1].replace(",", ".") : 0; return x > 0 ? x : null; };
const kimlik = new Map(), osmK = new Map(), nokta = p => { let id = kimlik.get(p); if (id) return id; const e = ilkN.get(p); if (e && v.e.has(e)) id = e; else { const [a, b] = p.split(",").map(Number); id = yeniId(); v._set({ id, k: "n", lat: a, lon: b }); } kimlik.set(p, id); return id; };
const elle = [...v.e.values()].filter(e => e.k === "y" && e.id > 1e12); let atlaEl = 0, km_ = 0; const yeniYol = new Set();
const W = oku("yol"); // kullanıcının kendi çizdiği yolun üstüne ikinci kez çizme
const elVar = (p, q) => { const o = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; for (const w of elle) for (let i = 1; i < w.n.length; i++) { const a = v.e.get(w.n[i - 1]), b = v.e.get(w.n[i]); if (!a || !b || Math.abs(a.lat - o[0]) > .01) continue; if ([p, o, q].every(x => uz(x, [a.lat, a.lon], [b.lat, b.lon])[0] < 8)) return true; } return false; };
for (const w of W.sort((a, b) => a.id - b.id)) {
  const t = w.tags, h = t.highway.replace(/_link$/, ""); let tur = HW[h]; if (!tur || t.area === "yes" || ["parking_aisle", "driveway", "drive-through", "emergency_access"].includes(t.service)) continue;
  if (["private", "no"].includes(t.access)) { if (tur === "toprak" || tur === "yaya") continue; tur = "ozelicyol"; }
  const G = w.geometry.map(p => [r6(p.lat), r6(p.lon)]), S = G.map(q => kn(q[0], q[1])); w.nodes.forEach((n, i) => osmK.set(n, S[i])); const ic = G.map(q => icte(q[0], q[1])); let c = null; const P = [];
  for (let i = 1; i < G.length; i++) { let al = (ic[i] || ic[i - 1]) && S[i] !== S[i - 1] && !ilkK.has(kenar(S[i - 1], S[i])); if (al && elle.length && elVar(G[i - 1], G[i])) { al = false; atlaEl++; } if (al) { if (!c) P.push(c = [S[i - 1]]); c.push(S[i]); } else if (S[i] !== S[i - 1]) c = null; }
  for (const p of P) { const n = p.map(nokta), tg = { tur }; if (/_link$/.test(t.highway)) tg.bag = 1; if (t.name) tg.ad = t.name; if (t.ref) tg.no = t.ref;
    let x = sayi(t.lanes); if (x) tg.serit = Math.round(x); x = sayi(t.maxspeed); if (x) tg.hiz = Math.round(x); x = sayi(t.width); if (x) tg.gen = x;
    if (tur !== "yaya") { if (["yes", "1", "true"].includes(t.oneway) || (t.junction === "roundabout" && t.oneway !== "no")) tg.tek = 1; else if (t.oneway === "-1") tg.tek = -1; }
    if (t.junction === "roundabout") tg.donel = 1; if (t.bridge && t.bridge !== "no") tg.kopru = 1; if (t.tunnel && t.tunnel !== "no") tg.tunel = 1;
    const id = yeniId(); v._set({ id, k: "y", n, tg }); v._idxWay(v.e.get(id)); yeniYol.add(id); art("yol " + tur); for (let i = 1; i < n.length; i++) { const a = v.e.get(n[i - 1]), b = v.e.get(n[i]); km_ += dist(a.lat, a.lon, b.lat, b.lon) / 1000; } }
}
/* ---------- uyarılar ---------- */
for (const e of oku("uyari")) {
  const t = e.tags, tur = t.highway === "speed_camera" ? "radar" : t.highway === "traffic_signals" ? "isik" : t.traffic_calming ? "kasis" : null, p = kn(r6(e.lat), r6(e.lon)); if (!tur || !icte(e.lat, e.lon)) continue;
  if (ilkU.has(tur + p)) { art("uyarı zaten var"); continue; } const d = kimlik.get(p) || (v.e.has(ilkN.get(p)) ? ilkN.get(p) : null); if (!d || !v.parents(d).length) { art("uyarı yolsuz"); continue; }
  if ([...v.attached(d)].some(x => x.t === tur)) continue; const n = v.e.get(d), u = { id: yeniId(), k: "u", t: tur, lat: n.lat, lon: n.lon, d }; let g = tekGidis(v, d);
  const y = t["traffic_signals:direction"] || t.direction; if (g == null && (y === "forward" || y === "backward")) { const w = W.find(w => w.nodes.includes(e.id)); if (w) { const i = w.nodes.indexOf(e.id), a = w.geometry[Math.max(0, i - 1)], b = w.geometry[Math.min(w.nodes.length - 1, i + 1)]; g = Math.round(brg(a.lat, a.lon, b.lat, b.lon) + (y === "backward" ? 180 : 0)) % 360; } }
  if (g != null) u.yon = g; const hz = tur === "radar" && sayi(t.maxspeed); if (hz) u.hiz = Math.round(hz); v._set(u); art("uyarı " + tur);
}
/* ---------- zemin alanları ---------- */
const eskiMi = t => Object.keys(t).some(k => /^(disused:|abandoned:|was:|construction)/.test(k));
const alanTur = t => { if (eskiMi(t)) return null; const { leisure: le, landuse: lu, natural: na, amenity: am } = t;
  if (na === "water" || ["reservoir", "basin"].includes(lu) || t.waterway === "riverbank") return "su"; if (["park", "garden"].includes(le)) return "park"; if (["pitch", "stadium", "sports_centre", "golf_course", "track"].includes(le)) return "spor";
  if (lu === "cemetery" || am === "grave_yard") return "mezarlik"; if (["school", "university", "college", "kindergarten"].includes(am)) return "egitim"; if (am === "hospital") return "saglik"; if (am === "parking") return "otopark"; if (lu === "military") return "askeri"; if (lu === "industrial") return "sanayi"; if (["commercial", "retail"].includes(lu)) return "ticari";
  if (lu === "forest" || ["wood", "scrub"].includes(na)) return "orman"; if (["grass", "meadow", "recreation_ground", "village_green", "orchard", "farmland"].includes(lu)) return "tarla"; return null; };
const gor = new Set(), ad = t => (t["name:tr"] || t.name || "").trim();
for (const e of oku("alan")) { const t = e.tags || {}, tur = alanTur(t); if (!tur) continue; const geo = g => (g || []).map(p => [r6(p.lat), r6(p.lon)]);
  const R = e.type === "way" ? [geo(e.geometry)].filter(h => h.length > 3 && kn(...h[0]) === kn(...h[h.length - 1])) : t.type === "multipolygon" ? halkalar(e.members.filter(m => m.type === "way" && ["outer", ""].includes(m.role)).map(m => geo(m.geometry))) : [];
  for (let h of R) { if (m2(h) < 150) continue; h = halkaSade(h, 2.5).slice(0, -1); if (h.length < 3) continue; const i = h.findIndex(q => icte(q[0], q[1])); if (i < 0) continue; h = h.slice(i).concat(h.slice(0, i)); const k = tur + h.map(q => kn(...q)).sort().join(); if (gor.has(k)) continue; gor.add(k);
    const a = { id: yeniId(), k: "a", t: tur, p: h }; if (ad(t)) a.ad = ad(t); if (!ALAN[tur]) throw new Error(tur); v._set(a); art("alan " + tur); } }
/* ---------- yerler ---------- */
const kucuk = s => s.toLocaleLowerCase("tr"), AM = { fuel: "akaryakit", pharmacy: "eczane", police: "polis", restaurant: "restoran", cafe: "kafe", fast_food: "fastfood", bank: "banka", atm: "atm", post_office: "ptt", taxi: "taksi", cinema: "sinema", theatre: "tiyatro", library: "kutuphane", university: "universite", kindergarten: "anaokulu", fire_station: "itfaiye", charging_station: "sarj", vehicle_inspection: "muayene", car_wash: "yikama", courthouse: "adliye", waste_disposal: "cop" };
const SH = { supermarket: "supermarket", convenience: "minimarket", clothes: "giyim", bakery: "firin", pastry: "pastane", furniture: "mobilya", shoes: "ayakkabi", jewelry: "kuyumcu", electronics: "elektronik", doityourself: "yapimarket", hardware: "yapimarket", stationery: "kirtasiye", books: "kitapci", greengrocer: "manav", butcher: "kasap", sports: "sporgiyim", car_repair: "servis", tyres: "lastik", mall: "avm" };
function yerTur(t) { if (eskiMi(t)) return null; const a = t.amenity, n = kucuk(ad(t)), s = /^özel | özel |kolej/.test(n) ? "o" : null;
  if (a === "hospital" || a === "clinic") { if (/ağız|diş/.test(n)) return ["adsm"]; if (/aile sağlığı/.test(n)) return ["asm"]; if (/diyaliz/.test(n)) return ["diyaliz"]; if (/şehir hastanesi/.test(n)) return ["sehirhast"]; if (/eğitim ve araştırma/.test(n)) return ["egitimhast"]; if (/devlet hastanesi/.test(n)) return ["devlethast"]; if (/tıp merkezi|poliklinik/.test(n)) return ["tipmerkezi"]; if (/üniversite/.test(n)) return ["univhast"]; if (/özel|medical|medikal park/.test(n)) return ["ozelhast"]; return a === "hospital" && n ? ["hastane"] : null; }
  if (a === "school") { if (!n) return null; const i = /ilkokul/.test(n), o = /ortaokul/.test(n), l = /lise/.test(n); if (/anaokul|kreş/.test(n)) return ["anaokulu", s]; return [l && !i && !o ? "lise" : o && !i && !l ? "ortaokul" : i && !o && !l ? "ilkokul" : "okul", s]; }
  if (a === "place_of_worship") return t.religion === "muslim" ? [/mesci[dt]/.test(n) ? "mescit" : "cami"] : t.religion === "christian" ? ["kilise"] : null;
  if (a === "police" && /noktası/.test(n)) return null; if (a === "police") return [/jandarma/.test(n) ? "jandarma" : "polis"]; if (a === "bus_station") return n ? [/durak|durağı/.test(n) ? "durak" : "otogar"] : null; if (a === "parking") return ["private", "no"].includes(t.access) ? null : ["otopark"];
  if (a === "townhall") return n ? [/muhtar/.test(n) ? "muhtarlik" : /kaymakam/.test(n) ? "kaymakamlik" : /valili/.test(n) ? "valilik" : /belediye başkanlığı|^(altınordu|ordu büyükşehir) belediyesi$/.test(n) ? "belediye" : "belhizmet"] : null;
  if (a === "university" && !/üniversite/.test(n)) return n ? [/fakülte/.test(n) ? "fakulte" : /enstitü/.test(n) ? "enstitu" : "universite"] : null; if (AM[a]) return [AM[a]]; if (SH[t.shop]) return [SH[t.shop]];
  if (t.tourism === "hotel") return ["otel"]; if (t.tourism === "hostel") return ["hostel"]; if (["guest_house", "apartment", "motel"].includes(t.tourism)) return ["apart"]; if (t.tourism === "museum") return ["muze"]; if (t.tourism === "gallery") return ["galeri"]; if (t.historic === "memorial" || t.historic === "monument") return ["anit"]; if (t.tourism === "artwork") return ["heykel"];
  if (t.leisure === "park") return [/çocuk park/.test(n) ? "cocukpark" : "park"]; if (t.leisure === "playground") return ["cocukpark"]; if (t.leisure === "stadium") return ["stadyum"]; if (t.leisure === "fitness_centre") return ["fitness"]; if (t.leisure === "sports_centre") return n ? ["sporsalonu"] : null; if (t.office === "notary") return ["noter"]; if (t.office === "lawyer") return ["avukat"]; if (t.office === "insurance") return ["sigorta"];
  if (t.office === "government" && n) { for (const [r, k] of [[/valiliği$/, "valilik"], [/kaymakam/, "kaymakamlik"], [/huzurevi|çocuk yuvası/, "bakanliktasra"], [/lojman|^eski /, null], [/kütüphane/, "kutuphane"], [/kur.an kursu/, "kurankursu"], [/^noter/, "noter"], [/adliye|adalet sarayı/, "adliye"], [/nüfus/, "nufus"], [/vergi/, "vergi"], [/sgk|sosyal güvenlik/, "sgk"], [/muhtar/, "muhtarlik"], [/belediye/, "belhizmet"], [/müdürlüğü/, "bakanliktasra"]]) if (r.test(n)) return k ? [k] : null; return null; }
  if (t.railway === "station") return ["tren"]; if (t.aeroway === "aerodrome") return n ? ["havalimani"] : null; return null; }
const yerler = [...v.e.values()].filter(e => e.k === "o" && icte(e.lat, e.lon)), L = [];
for (const e of oku("yer")) { const c = e.center || e, t = e.tags || {}, r = yerTur(t); if (!r || !c.lat || !icte(c.lat, c.lon)) continue; if (!NESNE[r[0]]) throw new Error("tür yok " + r[0]); L.push([e, r6(c.lat), r6(c.lon), t, r]); }
for (const [, la, lo, t, [tur, s]] of L.sort((a, b) => !ad(a[3]) - !ad(b[3]) || (a[0].type !== "node") - (b[0].type !== "node") || a[0].id - b[0].id)) {
  const n = ad(t); if (yerler.some(p => p.t === tur && dist(p.lat, p.lon, la, lo) < (tur === "otopark" || tur === "atm" || tur === "cop" ? 20 : 60) && (!n || !p.ad || p.ad === n))) { art("yer tekrar"); continue; }
  const o = { id: yeniId(), k: "o", t: tur, lat: la, lon: lo }; if (n) o.ad = n; if (s && (NESNE[tur].so || "").includes(s)) o.s = s;
  if (tur === "otopark") { const tip = { surface: "acik", "multi-storey": "katli", underground: "yeralti", street_side: "yol", lane: "yol" }[t.parking]; if (tip) o.tip = tip; if (t.access === "customers") o.uc = "mus"; else if (t.fee === "yes") o.uc = "var"; else if (t.fee === "no") o.uc = "yok"; const k = parseInt(t.capacity, 10); if (k > 0) o.kap = k; }
  v._set(o); yerler.push(o); art("yer"); say["yer:" + tur] = (say["yer:" + tur] || 0) + 1; }
/* ---------- binalar: harita/bina (biçim v35_bina.py ile aynı) ---------- */
const BK = new Map(); let bn = 0;
for (const e of oku("binalar")) { let h = (e.geometry || []).map(p => [r6(p.lat), r6(p.lon)]); if (h.length < 4 || kn(...h[0]) !== kn(...h[h.length - 1]) || !icte(...h[0]) || m2(h) < 12) continue; if (h.length > 5) h = halkaSade(h, .5); h = h.slice(0, -1); if (h.length < 3) continue; const k = v.tileKey(...h[0]), q = [yeniId()]; let a = 0, b = 0; for (const [x, y] of h) { const X = Math.round(x * 1e6), Y = Math.round(y * 1e6); q.push(X - a, Y - b); a = X; b = Y; } (BK.get(k) || BK.set(k, []).get(k)).push(q); bn++; }
for (const k of BK.keys()) if (bl.karolar.includes(k)) throw new Error("bina karosu zaten var " + k);
/* ---------- yaz ---------- */
const out = v.serializeAll(), satir = t => new Set(t.split("\n").map(x => x.replace(/,$/, ""))); let eB = 0, yB = 0, yK = 0;
for (const [k, t] of eski) { const y = out.get(k); if (!y) throw new Error("karo kayboldu " + k); eB += Buffer.byteLength(t); if (y === t) continue; const S = satir(y); for (const x of satir(t)) if (!S.has(x) && !/^[\]\[}{]/.test(x)) throw new Error("var olan kayıt değişti: " + k + " " + x); }
for (const [k, t] of out) { yB += Buffer.byteLength(t); if (!eski.has(k)) yK++; }
const kf = path.join(HD, "kapsam.json"), kap = JSON.parse(fs.readFileSync(kf, "utf8")); kap.a = (kap.a || []).filter(x => x.ad !== AD).concat(SINIR.map(h => ({ ad: AD, p: halkaSade(h, 20).slice(0, -1) })));
const bt = new Map([...BK].map(([k, L]) => [k, '{"b":[\n' + L.map(q => JSON.stringify(q)).join(",\n") + "\n]}\n"])), ara = araIndex(v);
console.log(JSON.stringify(say), { yolKm: Math.round(km_), elleCizilenleCakisan: atlaEl, sinirKm2: Math.round(m2(SINIR[0]) / 1e6), sinirNokta: kap.a.map(x => x.p.length), yeniKaro: yK, eskiMB: eB / 1e6, yeniMB: yB / 1e6, bina: bn, binaKaro: BK.size, binaMB: [...bt.values()].reduce((s, t) => s + t.length, 0) / 1e6, araMB: Buffer.byteLength(ara) / 1e6 });
if (YAZ) { for (const [k, t] of out) if (eski.get(k) !== t) fs.writeFileSync(dos(k), t); fs.writeFileSync(kf, JSON.stringify(kap)); fs.writeFileSync(path.join(HD, "ara.json"), ara); for (const [k, t] of bt) fs.writeFileSync(path.join(HD, "bina", k + ".json"), t);
  bl.karolar = bl.karolar.concat([...bt.keys()]).sort(); fs.writeFileSync(path.join(HD, "bina/liste.json"), JSON.stringify(bl, null, 1) + "\n"); fs.writeFileSync(path.join(HD, "meta.json"), JSON.stringify(Object.assign({}, meta, { karolar: [...out.keys()].sort(), guncelleme: new Date().toISOString().replace(/\.\d+Z$/, "Z") }), null, 1) + "\n"); console.log("yazıldı"); }
