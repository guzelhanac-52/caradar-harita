/* Caradar ME Düzenleyici — ana uygulama */
import { Veri, TUR, clone, r6, hash, dist, brg, mx, my, latOf, lonOf } from "./veri.js";
import { Harita, HIZ_RENK, KAYNAK, UYARI, uyariSvg, svgImg, nesneSvg, katalog } from "./harita.js";
import { araIndex } from "./ara.js";
import { NESNE, nesneListesi, kategoriListesi, KATEGORI, SAHIP, LOGO, poiSvg, yerSvg, OTO_TIP, OTO_UC, OTO_ALAN } from "./nesneler.js";
import { ALAN, STIL_ID, alanRenk } from "./alanlar.js";

const SURUM = "v0.53";
const BICIM_SURUM = 1; // harita biçimi: yalnız eski veriyi bozan bir değişiklikte artar (eklemeler artırmaz)
import { Depo, YerelDepo } from "./github.js";
import * as op from "./islemler.js";
import * as yon from "./yon.js";
import { esc, signSvg, signMini, SGCOL, SGARR, sgArrow, SGLOGO, logoSvg, tekOk } from "./ikonlar.js";

const $ = id => document.getElementById(id);
const store = {
  get(k, d) { try { const v = localStorage.getItem("hd." + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem("hd." + k, JSON.stringify(v)); } catch (e) { } }
};
const isTouch = matchMedia("(pointer: coarse)").matches;
const narrow = () => innerWidth <= 760;

/* ---------- durum ---------- */
const DEF_CFG = { owner: "guzelhanac-52", repo: "caradar-harita", hedef: "caradar", branch: "main", path: "harita", token: "" };
let cfg = Object.assign({}, DEF_CFG, store.get("cfg", {}));
const YEREL = new URLSearchParams(location.search).has("yerel");
let depo = YEREL ? new YerelDepo(cfg) : new Depo(cfg);
const v = new Veri();
const H = new Harita($("harita"), v);
let yuklu = { sha: null, base: new Map(), hashes: new Map() }; // yüklenen sürüm
let mode = "gez", esle = null, secilen = null, sel = null, draw = null, aramaTxt = "", turAcik = false;

/* ---------- küçük yardımcılar ---------- */
let toastT;
function toast(t, hata) { const el = $("toast"); el.textContent = t; el.className = "on" + (hata ? " hata" : ""); clearTimeout(toastT); toastT = setTimeout(() => el.className = "", hata ? 6000 : 2600); }
const trLow = s => String(s || "").toLocaleLowerCase("tr");
const fmtM = m => m < 1000 ? Math.round(m) + " m" : (m / 1000).toFixed(2).replace(".", ",") + " km";
function wayLen(w) { let L = 0; for (let i = 0; i < w.n.length - 1; i++) { const a = v.e.get(w.n[i]), b = v.e.get(w.n[i + 1]); if (a && b) L += dist(a.lat, a.lon, b.lat, b.lon); } return L; }
function turAd(w) { const T = TUR[w.tg.tur] || TUR.sokak; return (w.tg.tur === "ozelicyol" && w.tg.izin ? "Özel iç yol (giriş iznim var)" : T.ad) + (w.tg.bag ? " – rampa" : ""); }
function wayTitle(w) { return w.tg.ad || w.tg.no || turAd(w); }
const swatch = tur => { const T = TUR[tur] || TUR.sokak; return `<span class="renk" style="background:${T.renk};border-color:${T.kenar}"></span>`; };
const svgData = s => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s.includes("xmlns=") ? s : s.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" '));

/* ---------- seçim ---------- */
let ayriOk = false; // tabelada her satıra ayrı ok (panel durumu)
let donusGel = null; // kavşakta dönüşleri gösterilen gelinen kol (komşu nokta id)
function syncState() {
  const st = H.st;
  st.selWays = new Set(sel && sel.k === "y" ? [sel.id] : []);
  st.selNode = sel && sel.k === "n" ? sel.id : null;
  st.selPoint = sel && (sel.k === "u" || sel.k === "l") ? sel.id : null;
  st.selAlan = sel && sel.k === "a" ? sel.id : null; if (!st.selAlan) st.alanKose = null;
  const sp = st.selPoint ? v.e.get(st.selPoint) : null;
  const kt = sp && sp.k === "l" ? kavsakTabela(sp) : null;
  st.tabKav = kt ? { v: sp.d, gel: kt.g ? kt.g.h : null, cik: kt.C.map(k => k.h), sec: kt.cik ? kt.cik.h : null, kol: kt.K.map(k => [k.h, k.no]) } : null;
  st.abWay = !kt && sp && sp.d != null ? (anaYol(sp.d)?.id ?? null) : null;
  st.oto = sel && sel.k === "o" && poiF && poiF.id === sel.id && poiF.t === "otopark" ? { id: sel.id, giris: poiF.giris, ait: poiF.ait, uc: poiF.uc, alan: otoparkAlani(v.e.get(sel.id)).map(a => a.id) } : null;
  st.drawWay = draw ? draw.wayId : null;
  const dd = sel && sel.k === "n" ? donusDurum(sel.id) : null;
  st.donus = dd && dd.g ? { v: sel.id, gel: dd.g.h, cik: dd.C.map(k => k.h), yasak: dd.yas } : null;
  H.redraw();
}
function select(s, opt = {}) {
  if (s && !v.e.has(s.id)) s = null;
  const changed = JSON.stringify(s) !== JSON.stringify(sel);
  if (changed && poiYeni != null && sel && sel.id === poiYeni) { const id = poiYeni; poiYeni = null; if (v.e.has(id)) edit("POI eklenmedi", () => v.remove(id)); }
  sel = s; if (changed) { poiF = null; poiAcik = null; turAcik = !!opt.turAc; ayriOk = false; donusGel = null; }
  closeMenu(); renderSide(); syncState(); if (changed && narrow()) sheet(s ? "acik" : "kapali");
}
function validateSel() { if (sel && !v.e.has(sel.id)) sel = null; }
function fitBox(x0, y0, x1, y1, maxZ = 18) {
  const r = H.el.getBoundingClientRect(); const pad = 60;
  const sx = (r.width - pad * 2) / Math.max(1e-9, (x1 - x0) * 256), sy = (r.height - pad * 2 - (narrow() ? r.height * 0.45 : 0)) / Math.max(1e-9, (y1 - y0) * 256);
  const z = Math.min(maxZ, Math.log2(Math.max(1e-9, Math.min(sx, sy))));
  H.cx = (x0 + x1) / 2; H.cy = (y0 + y1) / 2; H.z = Math.max(12, z);
  if (narrow()) H.cy += (r.height * 0.22) / H.scale;
  H.redraw(); onView();
}
function zoomTo(e) {
  if (e.k === "y") { v._idxWay(e); const b = e.bb; fitBox(b[0], b[1], b[2], b[3]); }
  else fitBox(e.x, e.y, e.x, e.y, 18);
}

/* ---------- işlem yardımcıları ---------- */
function edit(label, fn) { v.begin(label); let r; try { r = fn(); } catch (e) { v.cancel(); console.error(e); toast("İşlem yapılamadı: " + e.message, true); return; } v.commit(); return r; }
function setTag(id, k, val) {
  const w = v.e.get(id); if (!w) return;
  const nw = clone(w); if (val == null || val === "" || (typeof val === "number" && isNaN(val))) delete nw.tg[k]; else nw.tg[k] = val;
  edit("Yol bilgisi değişti", () => v.put(nw));
}
function setPoint(id, patch, label) {
  const p = v.e.get(id); if (!p) return;
  const np = Object.assign(clone(p), patch); for (const k of Object.keys(patch)) if (patch[k] == null || patch[k] === "") delete np[k];
  edit(label || "Değişti", () => v.put(np));
}

// İşlemler (yan panel + sağ tık menüsü + kısayollar)
function ops() {
  if (!sel) return [];
  const L = [];
  if (sel.k === "a") { L.push({ id: "sil", ad: "Alanı sil", ic: "i-sil", key: "Del", ok: true, run: () => { const id = sel.id; select(null); edit("Alan silindi", () => v.remove(id)); } }); return L; }
  if (sel.k === "n") {
    const pars = v.parents(sel.id);
    const ends = pars.filter(w => w.n[0] === sel.id || w.n[w.n.length - 1] === sel.id);
    const acikUc = ends.find(w => w.n[0] !== w.n[w.n.length - 1]);
    const ortada = pars.some(w => w.n.indexOf(sel.id) > 0 && w.n.lastIndexOf(sel.id) < w.n.length - 1) || op.canSplit(v, sel.id);
    if (acikUc) L.push({ id: "devam", ad: "Devam ettir", ic: "i-cizgi", key: "A", ok: true, ipucu: "Yolu bu uçtan uzatmaya devam et",
      run: () => devamEttir(acikUc.id, sel.id) });
    if (ortada) L.push({ id: "bol", ad: "Böl", ic: "i-bol", key: "X", ok: op.canSplit(v, sel.id), ipucu: "Yolu bu noktada ikiye ayırır",
      run: () => { const m = edit("Yol bölündü", () => op.split(v, sel.id)); toast(`Yol bölündü (${(m || []).length} yeni parça)`); } });
    if (op.canDisconnect(v, sel.id)) L.push({ id: "ayir", ad: "Ayır", ic: "i-ayir", key: "D", ok: true, ipucu: "Kavşaktaki ortak noktayı koparır",
      run: () => { edit("Kavşak ayrıldı", () => op.disconnect(v, sel.id)); toast("Kavşak ayrıldı. Noktaları sürükleyerek uzaklaştırabilirsin."); } });
    if (pars.length === 2 && ends.length === 2 && op.canJoin(v, pars[0].id, pars[1].id)) L.push({ id: "birles", ad: "Birleştir", ic: "i-birlestir", key: "C", ok: true, ipucu: "Bu noktada uç uca gelen iki yolu tek yol yapar",
      run: () => { const a = pars[0].id; edit("Yollar birleştirildi", () => op.join(v, a, pars[1].id)); select({ k: "y", id: a }); } });
    L.push({ id: "uekle", ad: "Uyarı ekle", ic: "i-uyari", key: "U", ok: true, ipucu: "Bu noktaya uyarı ekle", run: () => noktayaEkle("u", sel.id) });
    L.push({ id: "lekle", ad: "Tabela ekle", ic: "i-tabela", key: "T", ok: true, ipucu: "Bu noktaya yön tabelası ekle", run: () => noktayaEkle("l", sel.id) });
    const kv = kavsakBul(sel.id);
    if (kv) L.push({ id: "kavsak", ad: "Kavşak alanını doldur", ic: "i-alan", key: "K", ok: true, ipucu: "Bu noktanın içinde olduğu kavşağın ortasını yol rengine boyar (ortası açık, büyük kavşaklar için)", run: () => { const id = edit("Kavşak alanı eklendi", () => { const id = v.newId(); v.put({ id, k: "a", t: "kavsak", n: kv, p: [] }); return id; }); select({ k: "a", id }); } });
    L.push({ id: "sil", ad: "Noktayı sil", ic: "i-sil", key: "Del", ok: true, run: () => { edit("Nokta silindi", () => op.deleteNode(v, sel.id)); select(null); } });
  } else if (sel.k === "y") {
    const w = v.e.get(sel.id);
    const shared = w ? w.n.some(n => (v.par.get(n) || []).length > 1) : false;
    L.push({ id: "ters", ad: "Ters çevir", ic: "i-ters", key: "V", ok: true, ipucu: "Yolun yönünü çevirir (tek yön de döner)", run: () => edit("Yol ters çevrildi", () => op.reverseWay(v, sel.id)) });
    L.push({ id: "ayir", ad: "Kavşaklardan ayır", ic: "i-ayir", key: "D", ok: shared, ipucu: "Yolu bağlı olduğu bütün yollardan koparır",
      run: () => { const c = edit("Yol ayrıldı", () => op.disconnectWay(v, sel.id)); toast(`${c} kavşaktan ayrıldı`); } });
    L.push({ id: "sil", ad: "Sil", ic: "i-sil", key: "Del", ok: true, run: () => { edit("Yol silindi", () => op.deleteWay(v, sel.id)); select(null); } });
  } else {
    L.push({ id: "sil", ad: "Sil", ic: "i-sil", key: "Del", ok: true, run: () => {
      const e = v.e.get(sel.id);
      edit(sel.k === "u" ? "Uyarı silindi" : sel.k === "o" ? "POI silindi" : "Tabela silindi", () => {
        v.remove(sel.id);
        // son trafik ışığı silinince o noktadaki ihlal kamerası da gider
        if (e.t === "isik" && e.d != null && !v.attached(e.d).some(p => p.t === "isik")) for (const p of v.attached(e.d)) if (p.t === "edsRed") v.remove(p.id);
      });
      select(null);
    } });
  }
  return L;
}
function runOp(id) { const o = ops().find(o => o.id === id); if (!o) { if (sel && sel.k === "n") toast("Bu noktada yapılamaz"); return; } if (!o.ok) { toast(o.ad + " burada yapılamaz"); return; } if (H.z < 16 && sel && (sel.k === "n" || sel.k === "y") && o.id !== "sil") { toast("Önce yakınlaştır"); return; }
  if (o.id === "sil" && sel && (sel.k === "n" || sel.k === "y")) { const c = sel.k === "n" ? op.lostWithNode(v, sel.id) : op.lostWithWay(v, sel.id); if (c && !confirm(`Bu ${sel.k === "n" ? "noktada" : "yolda"} ${c} uyarı/tabela var. Onlar da silinsin mi?`)) return; }
  o.run(); }

/* ---------- bağlam menüsü ---------- */
function openMenu(x, y) {
  const L = ops(); if (!L.length) return;
  const m = $("menu");
  m.innerHTML = L.map(o => `<button data-op="${o.id}" ${o.ok ? "" : "disabled"} title="${esc(o.ipucu || "")}"><svg><use href="#${o.ic}"/></svg>${o.ad}<kbd>${o.key}</kbd></button>`).join("");
  m.hidden = false;
  const r = $("merkez").getBoundingClientRect(), hr = H.el.getBoundingClientRect();
  const mw = m.offsetWidth, mh = m.offsetHeight;
  m.style.left = Math.min(r.width - mw - 8, x + 12) + "px"; m.style.top = Math.min(r.height - mh - 8, y + (hr.top - r.top) + 8) + "px";
  m.onclick = e => { const b = e.target.closest("[data-op]"); if (!b) return; closeMenu(); runOp(b.dataset.op); };
}
function closeMenu() { $("menu").hidden = true; }

/* ---------- modlar ---------- */
function setMode(m) {
  if (draw && m !== "cizgi") finishDraw();
  if (mode === "sec" && m === "gez" && sel && narrow()) sheet("acik"); // haritadan seçim bitti ya da vazgeçildi: panele dön
  mode = m;
  $("mCizgi").classList.toggle("on", m === "cizgi"); $("cPoi").classList.toggle("on", m === "nesne"); $("cAlan").classList.toggle("on", m === "alan");
  H.st.alanTaslak = m === "alan" ? [] : null; H.st.alanImlec = null;
  H.el.classList.toggle("ciz", m !== "gez");
  $("cizBar").hidden = m === "gez";
  $("cizBitir").hidden = m !== "cizgi" && m !== "alan";
  $("cizTxt").textContent = m === "cizgi" ? "Yolun ilk noktasını koy (var olan yola tıklarsan bağlanır)" : m === "uyari" ? "Uyarının yerine tıkla" : m === "tabela" ? "Tabelanın yerine tıkla" : m === "nesne" ? "POI'nin yerine tıkla" : m === "alan" ? "Alanın köşelerine sırayla tıkla, bitirmek için ilk noktaya tıkla ya da Bitir'e bas" : m === "esle" ? "Ortalama hız bitişinin yerine tıkla (yolun üstüne)" : m === "sec" ? (secilen.ne === "giris" ? "Otoparkın girişine tıkla (yolun üstüne)" : "Otopark kimin? Haritada o yere tıkla (hastane, AVM…)") : "";
  if (m !== "esle") esle = null; if (m !== "sec") secilen = null;
  if (m === "sec") { if (narrow()) sheet("kapali"); } // panel ve taslağı açık kalır
  else if (m !== "gez") { select(null); if (H.z < (m === "alan" ? 14 : 16)) toast("Eklemek için önce yakınlaştır"); }
  H.st.preview = null; H.st.snap = null; H.st.cursorDot = null; H.redraw();
}
function devamEttir(wid, nid) {
  if (H.z < 16) { toast("Önce yakınlaştır"); return; }
  setMode("cizgi");
  const w = v.e.get(wid);
  draw = { wayId: wid, nodes: [nid], made: [], steps: 0, bas: w.n[0] === nid && w.n[w.n.length - 1] !== nid };
  $("cizTxt").textContent = "Yeni noktaları koy, bitince son noktaya tıkla";
  syncState();
}
function drawClick(t, x, y) {
  if (H.z < 16) { toast("Yol çizmek için yakınlaştır"); return; }
  if (!draw) draw = { wayId: null, nodes: [], made: [], steps: 0 };
  const last = draw.nodes[draw.nodes.length - 1];
  if (t && t.k === "vertex") {
    if (t.id === last) { finishDraw(); return; }
    if (draw.nodes.length >= 2 && t.id === draw.nodes[0]) { step(() => t.id); finishDraw(); return; }
    if (draw.nodes.includes(t.id)) return;
  }
  step(() => {
    if (t && t.k === "vertex") return t.id;
    if (t && t.k === "way" && t.id !== draw.wayId) return op.insertOnSegment(v, t.id, t.i, r6(t.lat), r6(t.lon));
    const l = H.ll(x, y), id = v.newId(); v.put({ id, k: "n", lat: r6(l.lat), lon: r6(l.lon) }); return id;
  });
  $("cizTxt").textContent = draw.nodes.length < 2 ? "Sonraki noktayı koy" : "Devam et, ya da son noktaya tıklayıp bitir";
}
function step(fn) {
  v.begin("Çizim adımı");
  const nid = fn();
  draw.nodes.push(nid);
  if (draw.nodes.length === 2 && !draw.wayId) { const id = v.newId(); v.put({ id, k: "y", n: draw.nodes.slice(), tg: { tur: "sokak" } }); draw.wayId = id; }
  else if (draw.wayId) { const w = clone(v.e.get(draw.wayId)); if (draw.bas) w.n.unshift(nid); else w.n.push(nid); v.put(w); }
  const ok = v.commit(); draw.made.push(ok); if (ok) draw.steps++; syncState(); updateTop();
}
function undoStep() {
  if (!draw || !draw.nodes.length) return;
  draw.nodes.pop(); if (draw.made.pop()) { v.undo(); v.redoS.length = 0; draw.steps--; }
  if (draw.wayId && !v.e.has(draw.wayId)) draw.wayId = null;
  if (!draw.nodes.length) draw = null;
  H.st.preview = null; syncState(); updateTop();
}
function finishDraw() {
  const d = draw; draw = null; if (!d) return;
  if (d.wayId && v.e.has(d.wayId) && d.bas != null) { v.mergeLast(d.steps, "Yol uzatıldı"); setMode("gez"); select({ k: "y", id: d.wayId }); if (d.steps) toast("Yol uzatıldı"); return; }
  if (d.wayId && v.e.has(d.wayId)) { v.mergeLast(d.steps, "Yol çizildi"); setMode("gez"); select({ k: "y", id: d.wayId }, { turAc: true }); toast("Yol eklendi. Soldan türünü ve bilgilerini seç."); }
  else { for (let i = 0; i < d.steps; i++) v.undo(); v.redoS.length = 0; syncState(); }
}
// yol noktası yardımcıları
// noktanın ana yolu, yolun açısı ve tek yönlü yolda gidiş yönü (kurallar yon.js'te)
const anaYol = nid => yon.anaYol(v, nid), yolAci = (nid, w) => yon.yolAci(v, nid, w), gidisAci = (nid, w) => yon.gidisAci(v, nid, w);
// yön, yeni yola göre en yakın (A→B ya da B→A) açıya hizalanır
function hizala(yon, a) { if (yon == null || a == null) return yon; const df = Math.abs(((yon - a) % 360 + 540) % 360 - 180); return df <= 90 ? a : (a + 180) % 360; }
function noktayaEkle(k, nid) {
  const n = v.e.get(nid); if (!n) return;
  const w = anaYol(nid), g = gidisAci(nid, w), yon = g != null ? g : w ? yolAci(nid, w) : null, id = v.newId();
  let t = store.get("sonUyari", "isik"); if (!UYARI[t] || EKLENMEZ.has(t)) t = "isik";
  const e = k === "u" ? { id, k: "u", t, lat: n.lat, lon: n.lon, d: nid } : { id, k: "l", lat: n.lat, lon: n.lon, d: nid, c: "b", r: [{ t: "", a: "u" }] };
  if (yon != null) e.yon = yon;
  edit(k === "u" ? "Uyarı eklendi" : "Tabela eklendi", () => v.put(e));
  select({ k, id }, { turAc: k === "u" });
  if (k === "l") setTimeout(() => { const i = document.querySelector(".tsatir textarea"); i && i.focus(); }, 50);
}
// bağsız uyarı/tabelayı en yakın yola bağla
function yolaBagla(p) {
  const r = H.hit(H.sx(p.x), H.sy(p.y), { tol: 40, points: false, mids: false, anyVertex: true });
  if (!r || (r.k !== "vertex" && r.k !== "way")) { toast("Yakında yol yok (yakınlaştırıp tekrar dene ya da sürükleyip yola bırak)"); return; }
  edit("Yola bağlandı", () => {
    const nid = r.k === "vertex" ? r.id : op.insertOnSegment(v, r.id, r.i, r6(r.lat), r6(r.lon)); const n = v.e.get(nid);
    v.put(Object.assign({}, v.e.get(p.id), { d: nid, lat: n.lat, lon: n.lon }));
  });
}
/* ---------- nesneler (türler sistemde tanımlı: js/nesneler.js) ---------- */
function placeObject(x, y) {
  const keys = Object.keys(NESNE); if (!keys.length) { setMode("gez"); return; }
  if (H.z < 15) { toast("Eklemek için yakınlaştır"); return; }
  const l = H.ll(x, y), id = v.newId(), last = store.get("sonTur", null);
  edit("POI eklendi", () => v.put({ id, k: "o", t: NESNE[last] ? last : "diger", lat: r6(l.lat), lon: r6(l.lon) }));
  setMode("gez"); select({ k: "o", id }); poiYeni = id;
  // yeni yer: tür önceki eklenenden (yoksa seçilsin)
  poiF = { id, t: NESNE[last] ? last : null, ad: "", s: null, kat: NESNE[last] ? NESNE[last].kat : null, ...otoAl({}) }; poiAcik = NESNE[last] ? null : "kat"; renderSide(); syncState();
}
/* ---------- zemin alanları ---------- */
function alanTik(x, y) {
  const T = H.st.alanTaslak || (H.st.alanTaslak = []);
  if (T.length >= 3 && Math.hypot(H.sx(mx(T[0][1])) - x, H.sy(my(T[0][0])) - y) < 14) return alanBitir();
  const l = H.ll(x, y); T.push([r6(l.lat), r6(l.lon)]); H.redraw();
}
function alanBitir() {
  const T = H.st.alanTaslak || [];
  if (T.length < 3) { toast("Alan için en az 3 köşe gerekli"); return; }
  const s0 = store.get("sonAlan", "park"), t = ALAN[s0] ? s0 : "park";
  const id = edit("Alan çizildi", () => { const id = v.newId(); v.put({ id, k: "a", t, p: T.slice() }); return id; });
  setMode("gez"); select({ k: "a", id }); if (t === "otopark") otoparkP(id);
}
function alanKoseSil(i) {
  const a = sel && sel.k === "a" ? clone(v.e.get(sel.id)) : null; if (!a || i == null) return;
  if (a.p.length <= 3) { toast("Alanın en az 3 köşesi olmalı"); return; }
  a.p.splice(i, 1); H.st.alanKose = null; edit("Alan köşesi silindi", () => v.put(a)); renderSide();
}
function alanM2(a) { const k = Math.cos(a.p[0][0] * Math.PI / 180); let s = 0; a.p.forEach(([la, lo], i) => { const [lb, lp] = a.p[(i + 1) % a.p.length]; s += lo * k * 111320 * lb * 110540 - lp * k * 111320 * la * 110540; }); return Math.abs(s / 2); }
const kare = c => `<i class="kare" style="background:${c}"></i>`;
// kavşak noktasından başlayıp kısa yol parçalarıyla geri dönen en küçük halka (ortası açık kavşağın kenarları)
function kavsakBul(nid) {
  if (v.parents(nid).length < 2) return null;
  // komşular: [nokta, yol] (döner kavşak halkası gibi kapalı yollar ve rampalar hariç)
  const kom = id => { const L = []; for (const w of v.parents(id)) { if (w.n[0] === w.n[w.n.length - 1] || w.tg.bag) continue; w.n.forEach((x, i) => { if (x !== id) return; if (i > 0) L.push([w.n[i - 1], w]); if (i < w.n.length - 1) L.push([w.n[i + 1], w]); }); } return L.filter(([x]) => x !== id); };
  let best = null, bestA = Infinity; const yol = [nid], kenar = [];
  const git = u => {
    if (yol.length > 6) return;
    const a = v.e.get(u);
    for (const [x, w] of kom(u)) {
      const b = v.e.get(x); if (!b || dist(a.lat, a.lon, b.lat, b.lon) > 150) continue;
      if (x === nid) {
        if (yol.length < 3) continue;
        // her kenar, halkanın dışına da uzanan bir yolun parçası olmalı (kavşağı kesen ana yollar);
        // yalnız halkanın içinde kalan kısa bağlantı (sağa dönüş cebi, üçgen ada) varsa bu bir kavşak kutusu değil
        const H = new Set(yol), K = [...kenar, w];
        if (!K.every(k => k.n.some(z => !H.has(z)))) continue;
        if (!yol.every(z => v.parents(z).length >= 2)) continue;
        const A = alanM2({ p: yol.map(i => [v.e.get(i).lat, v.e.get(i).lon]) }); if (A > 30 && A < bestA) { bestA = A; best = yol.slice(); }
        continue;
      }
      if (yol.includes(x)) continue;
      yol.push(x); kenar.push(w); git(x); yol.pop(); kenar.pop();
    }
  };
  git(nid);
  if (!best || bestA > 12000) return null;
  const ayni = [...(v.an.get(nid) || [])].some(id => { const e = v.e.get(id); return e && e.n.length === best.length && best.every(x => e.n.includes(x)); });
  return ayni ? null : best;
}
function sideAlan(a) {
  if (a.t === "kavsak") return head("Kavşak alanı", `<svg class="ic"><use href="#i-alan"/></svg>`) + `<div class="yan-ic">
    <p class="not">Kavşağın ortası, kavşaktaki en büyük yolun renginde dolu çizilir. Köşeleri kavşak noktalarına bağlı: yolları taşıdıkça kendiliğinden uyar. Navigasyonu etkilemez, yalnız görünüştür.</p>
    <div class="satir"><button class="btn kirmizi" data-act="alansil"><svg><use href="#i-sil"/></svg>Kavşak alanını kaldır</button></div>
    <div class="kunye">${a.n.length} köşe · ${Math.round(alanM2(a)).toLocaleString("tr")} m² · #${a.id}</div>
  </div>`;
  const T = ALAN[a.t], m2 = alanM2(a), ks = H.st.alanKose, P = a.t === "otopark" ? alandakiP(a) : [];
  return head(a.ad || (T ? T.ad : "Alan"), kare(alanRenk(v, a.t))) + `<div class="yan-ic">
    <div class="alan">Tür</div>
    <div class="turler">${Object.entries(ALAN).map(([k, t]) => `<button data-at="${k}" class="${k === a.t ? "sec" : ""}">${kare(alanRenk(v, k))}${esc(t.ad)}</button>`).join("")}</div>
    ${a.t === "otopark" ? `<div class="alan">Otopark bilgileri<small class="ipucu">Ad, ücret, giriş ve kime ait olduğu P simgesinde durur.</small></div>
    ${P.length ? `<ul class="sonuc">${P.map(p => `<li data-psec="${p.id}"><img class="mini" alt="" src="${svgData(yerSvg(p))}"><span>${esc(p.ad || "Otopark")}<small>${esc([OTO_TIP[p.tip], OTO_UC[p.uc]?.ad].filter(Boolean).join(" · ") || "bilgisi girilmedi")}</small></span></li>`).join("")}</ul>` : `<button class="btn" data-act="otop">P simgesi ekle</button>`}`
      : `<label class="alan">Ad<input type="text" data-k="ad" value="${esc(a.ad || "")}" placeholder="isteğe bağlı, ör. Gençlik Parkı"></label>`}
    <div class="alan">Köşeler<small class="ipucu">Köşeyi sürükle: taşı. Kenar ortasındaki küçük noktayı sürükle ya da tıkla: yeni köşe. Köşeye sağ tık ya da köşeyi seçip aşağıdaki düğme: köşeyi sil.</small></div>
    <div class="satir">${ks != null ? `<button class="btn" data-act="kosesil">Seçili köşeyi sil</button>` : ""}<button class="btn kirmizi" data-act="alansil"><svg><use href="#i-sil"/></svg>Alanı sil</button></div>
    <div class="kunye">${a.p.length} köşe · ${m2 >= 10000 ? (m2 / 10000).toFixed(1).replace(".", ",") + " hektar" : Math.round(m2).toLocaleString("tr") + " m²"} · #${a.id}<br>Renkleri değiştirmek için: Harita verisi (F) → Zemin renkleri</div>
  </div>`;
}
/* POI paneli bir form: seçimler önce taslakta (poiF) durur, "Kaydet" ile haritaya geçer; X (ya da Esc) kaydetmeden çıkar.
   Yeni eklenen POI hiç kaydedilmeden çıkılırsa haritadan kalkar. Logo ve renk türden gelir (sabit). */
let poiF = null, poiAcik = null, poiYeni = null;
const katSatir = k => `<span class="renk" style="background:${esc(k.renk)}"></span>${esc(k.ad)}`;
const turSatir = t => `<img alt="" src="${svgData(poiSvg(t))}">${esc(t.ad)}`;
const otoAl = o => { const x = {}; for (const k of OTO_ALAN) x[k] = o[k] ?? null; if (x.kap != null) x.kap = String(x.kap); return x; };
// otopark alanının içindeki P simgeleri
function alandakiP(a) { const L = []; for (const e of v.e.values()) if (e.k === "o" && e.t === "otopark" && v.alanIcinde(a, e.x, e.y)) L.push(e); return L; }
// P simgesinin içinde durduğu otopark alanı
function otoparkAlani(p) { const L = []; if (p) for (const id of v.alanlar) { const a = v.e.get(id); if (a && a.t === "otopark" && v.alanIcinde(a, p.x, p.y)) L.push(a); } return L; }
// otopark alanına P simgesi: yoksa ortasına ekler, sonra bilgilerini açar
function otoparkP(aid) {
  const a = v.e.get(aid); if (!a) return; let p = alandakiP(a)[0];
  if (!p) {
    let A = 0, la = 0, lo = 0; const [o0, o1] = a.p[0];
    a.p.forEach(([y1, x1], i) => { const [y2, x2] = a.p[(i + 1) % a.p.length], c = (x1 - o1) * (y2 - o0) - (x2 - o1) * (y1 - o0); A += c; la += (y1 + y2 - 2 * o0) * c; lo += (x1 + x2 - 2 * o1) * c; });
    const lat = r6(o0 + (A ? la / (3 * A) : 0)), lon = r6(o1 + (A ? lo / (3 * A) : 0)), id = v.newId();
    edit("Otopark simgesi eklendi", () => v.put({ id, k: "o", t: "otopark", lat, lon, tip: "acik" })); p = v.e.get(id);
  }
  select({ k: "o", id: p.id });
}
const secHtml = (ad, L, cur) => `<div class="secim">${L.map(([k, a, renk]) => `<button data-${ad}="${k}" class="${cur === k ? "sec" : ""}">${renk ? `<span class="renk" style="background:${renk}"></span>` : ""}${esc(a)}</button>`).join("")}</div>`;
function otoHtml(f) {
  const A = (f.ait || []).map(id => v.e.get(id)).filter(Boolean);
  const al = otoparkAlani(v.e.get(f.id))[0];
  return `<div class="alan">Otopark türü</div>${secHtml("ouc", Object.entries(OTO_UC).map(([k, x]) => [k, x.ad, x.renk]), f.uc)}
    ${f.uc === "per" ? `<div class="secim"><button data-oizin="1" class="${f.izin ? "sec" : ""}" aria-pressed="${!!f.izin}">${f.izin ? "✓ " : ""}Ben kullanabiliyorum</button></div><small class="ipucu">${f.izin ? "Caradar bu otoparkı sana önerir." : "İşaretlemezsen Caradar bu otoparkı önermez."}</small>` : ""}
    <div class="alan">Yapısı</div>${secHtml("otip", Object.entries(OTO_TIP), f.tip)}
    ${al ? `<div class="alan">Alan<small class="ipucu">${Math.round(alanM2(al)).toLocaleString("tr")} m², haritada mavi çizgili. Köşelerini değiştirmek için önce Kaydet'e bas, sonra alanın içine dokun.${H.goster.alan === false ? " Zemin alanları kapalı olduğu için alan kaydedince gizlenir; görmek için Harita verisi (F) → Zemin alanları'nı aç." : ""}</small></div>` : ""}
    <div class="alan">Giriş<small class="ipucu">${f.giris ? "Haritada mavi G ile gösteriliyor. Caradar seni buraya götürecek." : "Otoparka yoldan girilen nokta. Boş bırakırsan en yakın yola gidilir."}</small></div>
    <div class="satir"><button class="btn" data-osec="giris">${f.giris ? "Girişi değiştir" : "Girişi seç"}</button>${f.giris ? `<button class="btn" data-act="girissil">Kaldır</button>` : ""}</div>
    <div class="alan">Kime ait?<small class="ipucu">${A.length ? "Bu yerlere giderken kendi otoparkı olarak önerilir." : "Bir hastanenin, AVM'nin… kendi otoparkıysa o yeri seç. Genel otoparksa boş bırak."}</small></div>
    ${A.map(p => `<div class="oto-ait"><img alt="" src="${svgData(yerSvg(p))}"><span>${esc(p.ad || NESNE[p.t]?.ad || "Yer")}</span><button data-aitsil="${p.id}" title="Kaldır"><svg><use href="#i-kapat"/></svg></button></div>`).join("")}
    <div class="satir"><button class="btn" data-osec="ait">${A.length ? "+ Başka yer ekle" : "Haritadan yeri seç"}</button></div>
    <label class="alan">Kapasite <small>(araç)</small><input type="text" inputmode="numeric" data-f="kap" value="${esc(f.kap || "")}" placeholder="ör. 250"></label>`;
}
// bu yere bağlı otoparklar (yerin panelinde)
function yerinOtoparki(o) {
  const L = []; for (const e of v.e.values()) if (e.k === "o" && e.ait && e.ait.includes(o.id)) L.push(e);
  return L.length ? `<div class="alan">Kendi otoparkı</div><ul class="sonuc">${L.map(p => `<li data-psec="${p.id}"><img class="mini" alt="" src="${svgData(yerSvg(p))}"><span>${esc(p.ad || "Otopark")}</span></li>`).join("")}</ul>` : "";
}
// giriş noktası ya da ait olduğu yer haritadan seçilir; panelin taslağına yazılır
function secTik(t) {
  if (!secilen || !poiF || !v.e.has(secilen.id)) { setMode("gez"); return; }
  if (secilen.ne === "giris") {
    const n = t && t.k === "vertex" ? v.e.get(t.id) : t && t.k === "way" ? t : null; if (!n) { toast("Yolun üstüne tıkla"); return; }
    poiF.giris = [r6(n.lat), r6(n.lon)];
  } else {
    const p = t && t.k === "point" ? v.e.get(t.id) : null;
    if (!p || p.k !== "o" || p.t === "otopark") { toast("Haritadaki bir yer simgesine tıkla. Yer yoksa önce onu POI olarak ekle."); return; }
    poiF.ait = [...new Set([...(poiF.ait || []), p.id])];
  }
  setMode("gez"); renderSide(); syncState(); $("toast").className = "";
}
function sideObject(o) {
  if (!poiF || poiF.id !== o.id) poiF = { id: o.id, t: NESNE[o.t] ? o.t : null, ad: o.ad || "", s: o.s || null, kat: NESNE[o.t] ? NESNE[o.t].kat : null, ...otoAl(o) };
  const f = poiF, t = f.t && NESNE[f.t], K = f.kat && KATEGORI[f.kat];
  const katL = kategoriListesi(), turL = f.kat ? nesneListesi().filter(x => x.kat === f.kat) : [];
  const sahip = t && t.so ? `<div class="alan">İşletme</div><div class="secim">${[["", "Devlet / belirtilmemiş"], ["o", SAHIP.o]].concat(t.so.includes("v") ? [["v", SAHIP.v]] : []).map(([k, a]) => `<button data-fsahip="${k || "-"}" class="${(f.s || "") === k ? "sec" : ""}">${esc(a)}</button>`).join("")}</div>` : "";
  return head(f.ad || (t ? t.ad : "Yeni yer"), `<img class="ikon" alt="" src="${svgData(t ? yerSvg(f) : poiSvg(t))}">`) + `<div class="yan-ic poi-form">
    <div class="alan">Ana kategori</div>
    <button class="acilir ${poiAcik === "kat" ? "acik" : ""}" data-pac="kat">${K ? katSatir(K) : "<span class=\"bos\">Seç</span>"}<svg><use href="#i-asagi"/></svg></button>
    ${poiAcik === "kat" ? `<div class="acilir-liste">${katL.map(k => `<button data-fkat="${esc(k.id)}" class="${k.id === f.kat ? "sec" : ""}">${katSatir(k)}</button>`).join("")}</div>` : ""}
    <div class="alan">Alt kategori</div>
    <button class="acilir ${poiAcik === "tur" ? "acik" : ""}" data-pac="tur" ${f.kat ? "" : "disabled"}>${t ? turSatir(Object.assign({ id: f.t }, t)) : `<span class="bos">${f.kat ? "Seç" : "Önce ana kategoriyi seç"}</span>`}<svg><use href="#i-asagi"/></svg></button>
    ${poiAcik === "tur" ? `<div class="acilir-liste">${turL.map(x => `<button data-ftur="${esc(x.id)}" class="${x.id === f.t ? "sec" : ""}">${turSatir(x)}</button>`).join("")}</div>` : ""}
    ${sahip}
    <label class="alan">Ad <small>(isteğe bağlı)</small><input type="text" data-f="ad" value="${esc(f.ad)}" placeholder="ör. Şehir Hastanesi"></label>
    ${f.t === "otopark" ? otoHtml(f) : yerinOtoparki(o)}
    <button class="btn pri genis" data-act="poikaydet">Kaydet</button>
    ${poiYeni === o.id ? "" : opsHtml()}
    <div class="kunye">Sürükleyerek taşı. ${o.lat.toFixed(6)}, ${o.lon.toFixed(6)} · #${o.id}</div>
  </div>`;
}
function poiKaydet() {
  const f = poiF, e0 = f && v.e.get(f.id); if (!e0) return;
  if (!f.t) { toast("Alt kategoriyi seç", true); poiAcik = f.kat ? "tur" : "kat"; return renderSide(); }
  const so = NESNE[f.t].so || "", s = f.s && so.includes(f.s === "v" ? "v" : "o") ? f.s : null;
  const oto = Object.fromEntries(OTO_ALAN.map(k => [k, null]));
  if (f.t === "otopark") {
    const kap = f.kap ? parseInt(String(f.kap).replace(/\D/g, ""), 10) : null;
    if (f.kap && !(kap > 0)) { toast("Kapasiteyi sayı olarak yaz, ör. 250", true); return; }
    const ait = (f.ait || []).filter(id => v.e.has(id));
    Object.assign(oto, { tip: f.tip, uc: f.uc, izin: f.uc === "per" && f.izin ? 1 : null, kap, giris: f.giris, ait: ait.length ? ait : null });
  }
  poiYeni = null; store.set("sonTur", f.t);
  setPoint(e0.id, { ...oto, t: f.t, ad: f.ad.trim() || null, s, lg: null }, "POI kaydedildi");
  select(null); toast("Yer kaydedildi. Haritayı depoya yazmak için üstteki Kaydet.");
}
// konuma en yakın yol parçasının yönü (derece)
function roadBearing(lat, lon, ters) {
  let best = null, bd = 1e9;
  for (const w of H._vis || []) for (let i = 0; i < w.n.length - 1; i++) {
    const a = v.e.get(w.n[i]), b = v.e.get(w.n[i + 1]); if (!a || !b) continue;
    const mlat = (a.lat + b.lat) / 2, mlon = (a.lon + b.lon) / 2; const d = dist(lat, lon, mlat, mlon);
    if (d < bd) { bd = d; best = [a, b]; }
  }
  if (!best || bd > 80) return null;
  let y = Math.round(brg(best[0].lat, best[0].lon, best[1].lat, best[1].lon)); if (ters) y = (y + 180) % 360; return y;
}

/* ---------- fare / dokunmatik ---------- */
const fg = H.fg;
const ptrs = new Map(); let g = null, pinch = null, lastTap = null, pressT = null;
const pos = e => { const r = fg.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
fg.addEventListener("contextmenu", e => e.preventDefault());
fg.addEventListener("pointerdown", e => {
  const p = pos(e); ptrs.set(e.pointerId, p); closeMenu();
  try { fg.setPointerCapture(e.pointerId); } catch (_) { }
  clearTimeout(pressT);
  if (ptrs.size === 2) {
    if (g && (g.type === "node" || g.type === "point" || g.type === "akose")) endDrag(true);
    const [a, b] = [...ptrs.values()];
    pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: H.z, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; g = null; return;
  }
  if (ptrs.size > 2) return;
  const touch = e.pointerType !== "mouse";
  const t = H.hit(p.x, p.y, Object.assign({ tol: touch ? 16 : 7, anyVertex: mode === "cizgi" || mode === "esle" || mode === "sec" }, mode !== "sec" ? null : secilen.ne === "giris" ? { points: false, mids: false, alan: false } : { vertices: false, mids: false, ways: false, alan: false }));
  if (e.button === 2) { if (mode === "gez") { if (t && t.k === "akose") return alanKoseSil(t.i); if (t && (t.k === "alan" || t.k === "aorta")) return clickSelect(t); clickSelect(t); if (sel) openMenu(p.x, p.y); } return; }
  g = { type: "bekle", x0: p.x, y0: p.y, x: p.x, y: p.y, t, touch, alt: e.altKey };
  if (touch && mode === "gez") pressT = setTimeout(() => { if (g && g.type === "bekle") { clickSelect(g.t); if (sel) openMenu(g.x, g.y); g = null; } }, 550);
});
fg.addEventListener("pointermove", e => {
  const p = pos(e);
  if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, p);
  if (pinch && ptrs.size >= 2) {
    const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
    H.panBy(cx - pinch.mx, cy - pinch.my); H.zoomAt(pinch.z + Math.log2(d / pinch.d), cx, cy); pinch.mx = cx; pinch.my = cy; return;
  }
  if (!g) { hover(p, e); return; }
  const dx = p.x - g.x, dy = p.y - g.y; g.x = p.x; g.y = p.y; g.alt = e.altKey;
  if (g.type === "bekle") {
    if (Math.hypot(p.x - g.x0, p.y - g.y0) < (g.touch ? 9 : 4)) return;
    clearTimeout(pressT);
    const t = g.t, ed = H.z >= 16;
    if (mode === "gez" && ed && t && t.k === "vertex" && (!g.touch || isActiveVertex(t.id))) startNodeDrag(t.id);
    else if (mode === "gez" && ed && t && t.k === "mid") { const w = v.e.get(t.wid), a = v.e.get(w.n[t.i]), b = v.e.get(w.n[t.i + 1]); v.begin("Nokta eklendi"); const id = op.insertOnSegment(v, t.wid, t.i, r6((a.lat + b.lat) / 2), r6((a.lon + b.lon) / 2)); g.type = "node"; g.id = id; g.label = "Nokta eklendi"; H.st.selNode = null; }
    else if (mode === "gez" && t && (t.k === "akose" || t.k === "aorta") && sel && sel.k === "a") {
      v.begin(t.k === "aorta" ? "Alana köşe eklendi" : "Alan köşesi taşındı");
      if (t.k === "aorta") { const a = clone(v.e.get(sel.id)), p1 = a.p[t.i], p2 = a.p[(t.i + 1) % a.p.length]; a.p.splice(t.i + 1, 0, [r6((p1[0] + p2[0]) / 2), r6((p1[1] + p2[1]) / 2)]); v.put(a); g.i = t.i + 1; }
      else g.i = t.i;
      g.type = "akose"; g.id = sel.id; H.st.alanKose = g.i;
    }
    else if (mode === "gez" && H.z >= 15 && t && t.k === "point" && (!g.touch || (sel && sel.id === t.id))) { v.begin("Taşındı"); g.type = "point"; g.id = t.id; select({ k: v.e.get(t.id).k, id: t.id }); }
    else { g.type = "pan"; H.el.classList.add("pan"); H.panBy(p.x - g.x0, p.y - g.y0); return; }
  }
  if (g.type === "pan") H.panBy(dx, dy);
  else if (g.type === "node") dragNode(p);
  else if (g.type === "point") dragPoint(p);
  else if (g.type === "akose") { const a = clone(v.e.get(g.id)), l = H.ll(p.x, p.y); a.p[g.i] = [r6(l.lat), r6(l.lon)]; v.put(a); H.redraw(); }
});
function dragPoint(p) {
  const e = v.e.get(g.id);
  if (e.k === "o") { const l = H.ll(p.x, p.y); v.movePoint(g.id, l.lat, l.lon); H.redraw(); return; }
  const r = H.hit(p.x, p.y, { tol: g.touch ? 16 : 10, points: false, mids: false, anyVertex: true });
  const s = r && (r.k === "vertex" || r.k === "way") ? r : null; H.st.snap = s;
  const l = s ? (s.k === "vertex" ? v.e.get(s.id) : s) : H.ll(p.x, p.y);
  v.movePoint(g.id, l.lat, l.lon); H.redraw();
}
function isActiveVertex(id) { return (sel && sel.k === "n" && sel.id === id) || (sel && sel.k === "y" && v.e.get(sel.id)?.n.includes(id)) || (sel && sel.k === "n" && v.parents(sel.id).some(w => w.n.includes(id))); }
function startNodeDrag(id) { v.begin("Nokta taşındı"); g.type = "node"; g.id = id; g.label = "Nokta taşındı"; H.el.classList.add("tasi"); }
function dragNode(p) {
  const id = g.id; let snap = null;
  if (!g.alt) {
    const ex = new Set([id]);
    snap = H.hit(p.x, p.y, { tol: g.touch ? 14 : 9, exclNode: id, exclNodes: ex, points: false, mids: false, anyVertex: true });
  }
  H.st.snap = snap;
  if (snap && snap.k === "vertex") { const n = v.e.get(snap.id); v.moveNode(id, n.lat, n.lon); }
  else if (snap && snap.k === "way") v.moveNode(id, snap.lat, snap.lon);
  else { const l = H.ll(p.x, p.y); v.moveNode(id, l.lat, l.lon); }
  H.redraw();
}
function endDrag(cancel) {
  const gg = g; g = null; H.el.classList.remove("pan", "tasi");
  if (!gg) return;
  if (gg.type === "akose") { if (cancel) v.cancel(); else v.commit(); renderSide(); H.redraw(); return; }
  if (gg.type === "node") {
    const s = H.st.snap; H.st.snap = null;
    if (!cancel && s && s.k === "vertex" && v.e.has(s.id)) { op.mergeNodes(v, gg.id, s.id); gg.label = "Noktalar birleştirildi"; v.tx.label = gg.label; v.commit(); select({ k: "n", id: s.id }); toast("Kavşak oluşturuldu"); return; }
    if (!cancel && s && s.k === "way" && v.e.has(s.id)) { op.addNodeToSegment(v, s.id, s.i, gg.id); v.tx.label = "Yola bağlandı"; v.commit(); select({ k: "n", id: gg.id }); toast("Yola bağlandı (kavşak)"); return; }
    v.tx && (v.tx.label = gg.label); v.commit(); if (gg.label === "Nokta eklendi") select({ k: "n", id: gg.id }); else renderSide(); H.redraw();
  } else if (gg.type === "point") {
    const e = v.e.get(gg.id), s = H.st.snap; H.st.snap = null;
    if (e.k === "o") { v.commit(); renderSide(); return; }
    if (cancel || !s || !v.e.has(s.id)) { v.cancel(); syncState(); renderSide(); if (!cancel) toast("Yolun üstüne bırak"); return; }
    const nid = s.k === "vertex" ? s.id : op.insertOnSegment(v, s.id, s.i, r6(s.lat), r6(s.lon)); const n = v.e.get(nid);
    const w = anaYol(nid);
    const g = gidisAci(nid, w);
    v.put(Object.assign({}, e, { d: nid, lat: n.lat, lon: n.lon, yon: g != null ? g : hizala(e.yon, w ? yolAci(nid, w) : null) }));
    ortMesafeYenile(v.e.get(gg.id));
    v.tx.label = "Taşındı"; v.commit(); syncState(); renderSide();
  }
}
fg.addEventListener("pointerup", e => {
  const p = pos(e); ptrs.delete(e.pointerId); clearTimeout(pressT);
  if (pinch) { if (ptrs.size < 2) pinch = null; return; }
  if (!g) return;
  if (g.type === "bekle") { const gg = g; g = null; tap(gg, p); return; }
  endDrag(false);
});
fg.addEventListener("pointercancel", e => { ptrs.delete(e.pointerId); clearTimeout(pressT); if (ptrs.size < 2) pinch = null; if (g) endDrag(true); });
fg.addEventListener("pointerleave", e => { if (e.pointerType === "mouse" && !g) { H.st.hoverWay = H.st.hoverNode = H.st.hoverPoint = H.st.hoverMid = null; H.st.preview = null; H.redraw(); } });
fg.addEventListener("wheel", e => {
  e.preventDefault(); const p = pos(e);
  let d = e.deltaY; if (e.deltaMode === 1) d *= 30; if (e.deltaMode === 2) d *= 300;
  if (e.ctrlKey && !e.deltaMode) d *= 4; // dokunmatik yüzey kıstırma
  H.zoomAt(H.z - d * 0.0022, p.x, p.y);
}, { passive: false });

function tap(gg, p) {
  const now = Date.now();
  const dbl = lastTap && now - lastTap.t < 330 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 24;
  lastTap = dbl ? null : { t: now, x: p.x, y: p.y };
  const t = gg.t;
  if (mode === "cizgi") { drawClick(t, p.x, p.y); return; }
  if (mode === "nesne") { placeObject(p.x, p.y); return; }
  if (mode === "alan") { alanTik(p.x, p.y); return; }
  if (mode === "esle") { esleTik(t); return; }
  if (mode === "sec") { secTik(t); return; }
  if (dbl) {
    if (t && t.k === "way" && H.z >= 16) { const id = edit("Nokta eklendi", () => op.insertOnSegment(v, t.id, t.i, r6(t.lat), r6(t.lon))); select({ k: "n", id }); return; }
    if (!t) { H.zoomAt(Math.round(H.z) + 1, p.x, p.y); return; }
  }
  if (t && t.k === "aorta" && sel && sel.k === "a") {
    const a = clone(v.e.get(sel.id)), p1 = a.p[t.i], p2 = a.p[(t.i + 1) % a.p.length]; a.p.splice(t.i + 1, 0, [r6((p1[0] + p2[0]) / 2), r6((p1[1] + p2[1]) / 2)]);
    edit("Alana köşe eklendi", () => v.put(a)); H.st.alanKose = t.i + 1; renderSide(); return;
  }
  if (t && t.k === "mid") {
    if (H.z < 16) return;
    const w = v.e.get(t.wid), a = v.e.get(w.n[t.i]), b = v.e.get(w.n[t.i + 1]);
    const id = edit("Nokta eklendi", () => op.insertOnSegment(v, t.wid, t.i, r6((a.lat + b.lat) / 2), r6((a.lon + b.lon) / 2)));
    select({ k: "n", id }); return;
  }
  clickSelect(t);
}
function clickSelect(t) {
  if (!t) return select(null);
  if (t.k === "bildirim") { H.st.bildirimSec = t.path; if ($("pBildirim").hidden) togglePane("pBildirim"); bildirimGoster(); document.querySelector(`#bildirimListe [data-bil="${CSS.escape(t.path)}"]`)?.scrollIntoView({ block: "nearest" }); return; }
  if (t.k === "alan") { if (!sel || sel.id !== t.id) H.st.alanKose = null; return select({ k: "a", id: t.id }); }
  if (t.k === "akose") { H.st.alanKose = t.i; renderSide(); H.redraw(); return; }
  if (t.k === "aorta") return;
  if (t.k === "point") return select({ k: v.e.get(t.id).k, id: t.id });
  if (t.k === "vertex") return select({ k: "n", id: t.id });
  if (t.k === "way") return select({ k: "y", id: t.id });
}
function hover(p, e) {
  if (e.pointerType !== "mouse") return;
  const st = H.st;
  if (mode === "cizgi") {
    const t = H.z >= 16 ? H.hit(p.x, p.y, { tol: 9, points: false, mids: false, anyVertex: true }) : null;
    st.snap = t && t.k !== "mid" ? t : null;
    st.preview = draw && draw.nodes.length ? { from: draw.nodes[draw.nodes.length - 1], x: t && t.k === "vertex" ? H.sx(v.e.get(t.id).x) : t && t.k === "way" ? t.x : p.x, y: t && t.k === "vertex" ? H.sy(v.e.get(t.id).y) : t && t.k === "way" ? t.y : p.y } : null;
    H.redraw(); return;
  }
  if (mode === "alan") { st.alanImlec = { x: p.x, y: p.y }; H.redraw(); return; }
  if (mode !== "gez") return;
  const t = H.hit(p.x, p.y, { tol: 7 });
  const hw = t && t.k === "way" ? t.id : null, hn = t && t.k === "vertex" ? t.id : null, hp = t && t.k === "point" ? t.id : null, hm = t && t.k === "mid" ? t : null;
  if (hw !== st.hoverWay || hn !== st.hoverNode || hp !== st.hoverPoint || JSON.stringify(hm) !== JSON.stringify(st.hoverMid)) {
    st.hoverWay = hw; st.hoverNode = hn; st.hoverPoint = hp; st.hoverMid = hm; H.redraw();
  }
  H.el.classList.toggle("uzerinde", !!t);
  const l = H.ll(p.x, p.y); $("koord").textContent = `${l.lat.toFixed(5)}, ${l.lon.toFixed(5)}`;
}

/* ---------- klavye ---------- */
addEventListener("keydown", e => {
  const tag = (e.target.tagName || "").toLowerCase();
  if (tag === "input" || tag === "textarea" || tag === "select") { if (e.key === "Escape") e.target.blur(); return; }
  if (!$("modal").hidden) { if (e.key === "Escape") closeModal(); return; }
  const k = e.key, mod = e.ctrlKey || e.metaKey;
  if (mod && (k === "z" || k === "Z")) { e.preventDefault(); e.shiftKey ? doRedo() : doUndo(); return; }
  if (mod && (k === "y" || k === "Y")) { e.preventDefault(); doRedo(); return; }
  if (mod && (k === "s" || k === "S")) { e.preventDefault(); openSave(); return; }
  if (mod) return;
  if (k === "Enter" && mode === "alan") { alanBitir(); return; }
  if (k === "Escape") { closeMenu(); if (mode !== "gez") { draw ? finishDraw() : setMode("gez"); } else select(null); return; }
  if (k === "Enter" && draw) { finishDraw(); return; }
  if ((k === "Backspace" || k === "Delete") && draw) { e.preventDefault(); undoStep(); return; }
  if (k === "Delete" || k === "Backspace") { e.preventDefault(); runOp("sil"); return; }
  const lk = k.toLowerCase();
  if (k === "2") setMode(mode === "cizgi" ? "gez" : "cizgi");
  else if (k === "5" && Object.keys(NESNE).length) setMode(mode === "nesne" ? "gez" : "nesne");
  else if (k === "6") setMode(mode === "alan" ? "gez" : "alan");
  else if (lk === "x") runOp("bol");
  else if (lk === "n") togglePane("pBildirim");
  else if (lk === "k") runOp("kavsak");
  else if (lk === "a") runOp("devam");
  else if (lk === "u") runOp("uekle");
  else if (lk === "t") runOp("lekle");
  else if (e.key === "/") { e.preventDefault(); togglePane("pAra"); }
  else if (lk === "d") runOp("ayir");
  else if (lk === "c") runOp("birles");
  else if (lk === "v") runOp("ters");
  else if (lk === "p") $("cOnizle").click();
  else if (lk === "j") $("cHiz").click();
  else if (lk === "w") { H.goster.tel = !H.goster.tel; store.set("goster", H.goster); renderGoster(); H.redraw(); }
  else if (lk === "b") togglePane("pArka");
  else if (lk === "f") togglePane("pVeri");
  else if (lk === "h" || k === "?") togglePane("pYardim");
  else if (k === "+" || k === "=") H.zoomAt(H.z + 1, H.w / 2, H.h / 2);
  else if (k === "-" || k === "_") H.zoomAt(H.z - 1, H.w / 2, H.h / 2);
  else if (k.startsWith("Arrow")) { const s = e.shiftKey ? 300 : 80; H.panBy(k === "ArrowLeft" ? s : k === "ArrowRight" ? -s : 0, k === "ArrowUp" ? s : k === "ArrowDown" ? -s : 0); }
});
function doUndo() { if (draw) { undoStep(); return; } const h = v.undo(); if (h) toast("Geri alındı: " + h.label); }
function doRedo() { if (draw) return; const h = v.redo(); if (h) toast("Yinelendi: " + h.label); }

/* ---------- yan panel ---------- */
// yan panel açılıp kapanınca harita yerinden oynamasın
function yanGoster(on) {
  const y = $("yan"); if (y.hidden === !on) return;
  const r0 = H.el.getBoundingClientRect(); y.hidden = !on; const r1 = H.el.getBoundingClientRect();
  const s = H.scale; H.cx += (r1.left - r0.left + (r1.width - r0.width) / 2) / s; H.cy += (r1.top - r0.top + (r1.height - r0.height) / 2) / s;
  H.resize();
}
function renderSide() {
  const el = $("yanIc"); const a = document.activeElement; const keep = a && el.contains(a) && a.dataset.k ? a.dataset.k : null;
  const gel = el.querySelector("details.gelismis")?.open;
  validateSel();
  yanGoster(!!sel);
  if (!sel) el.innerHTML = sideSearch();
  else if (sel.k === "y") el.innerHTML = sideWay(v.e.get(sel.id));
  else if (sel.k === "n") el.innerHTML = sideNode(v.e.get(sel.id));
  else if (sel.k === "u") el.innerHTML = sideAlert(v.e.get(sel.id));
  else if (sel.k === "l") el.innerHTML = sideSign(v.e.get(sel.id));
  else if (sel.k === "o") el.innerHTML = sideObject(v.e.get(sel.id));
  else if (sel.k === "a") el.innerHTML = sideAlan(v.e.get(sel.id));
  bindSide(el);
  if (gel) { const g = el.querySelector("details.gelismis"); if (g) g.open = true; }
  if (keep) { const i = el.querySelector(`[data-k="${keep}"]`); if (i && i.type !== "button") i.focus(); }
  $("merkez").classList.toggle("yanacik", !!sel && narrow());
}
const head = (title, icon) => `<div class="yan-bas">${icon || ""}<h2>${esc(title)}</h2><button class="kapat" data-act="kapat" title="Kapat (Esc)"><svg><use href="#i-kapat"/></svg></button></div>`;
const opsHtml = () => `<h3>İşlemler</h3><div class="islem">${ops().map(o => `<button class="btn ${o.id === "sil" ? "kirmizi" : ""}" data-op="${o.id}" ${o.ok ? "" : "disabled"} title="${esc(o.ipucu || "")} (${o.key})"><svg><use href="#${o.ic}"/></svg>${o.ad}</button>`).join("")}</div>`;

function sideSearch() { return ""; }
function aramaSonuc() {
  let res = "";
  const q = trLow(aramaTxt.trim());
  if (q.length >= 2) {
    const m = q.match(/^(-?\d+[.,]\d+)\s*[, ]\s*(-?\d+[.,]\d+)$/);
    if (m) res = `<ul class="sonuc"><li data-git="${m[1].replace(",", ".")},${m[2].replace(",", ".")}">Koordinata git: ${esc(m[1])}, ${esc(m[2])}</li></ul>`;
    else {
      const seen = new Map();
      for (const e of v.e.values()) {
        if (e.k !== "y" || !e.tg.ad) continue;
        const ad = trLow(e.tg.ad); if (!ad.includes(q)) continue;
        const key = ad + "|" + e.tg.tur; if (!seen.has(key)) seen.set(key, e);
        if (seen.size >= 60) break;
      }
      const list = [...seen.values()].sort((a, b) => (trLow(a.tg.ad).startsWith(q) ? 0 : 1) - (trLow(b.tg.ad).startsWith(q) ? 0 : 1) || (TUR[b.tg.tur]?.sira || 0) - (TUR[a.tg.tur]?.sira || 0));
      res = list.length ? `<ul class="sonuc">${list.map(e => `<li data-sec="${e.id}">${swatch(e.tg.tur)}<span>${esc(e.tg.ad)}</span><small>${esc(turAd(e))}</small></li>`).join("")}</ul>` : `<div class="bos">Sonuç yok.</div>`;
    }
  }
  $("araSonuc").innerHTML = res || `<p class="ipucu">Yol adının en az 2 harfini ya da "39.92, 32.85" gibi bir koordinat yaz.</p>
    <p class="ipucu">${v.e.size ? `${countKind("y").toLocaleString("tr")} yol · ${countKind("u").toLocaleString("tr")} uyarı · ${countKind("l").toLocaleString("tr")} tabela` : ""}</p>`;
}
$("araInp").oninput = () => { aramaTxt = $("araInp").value; aramaSonuc(); };
$("araSonuc").onclick = e => {
  const b = e.target.closest("li[data-sec], li[data-git]"); if (!b) return;
  if (b.dataset.git) { const [a, c] = b.dataset.git.split(",").map(Number); H.setCenter(a, c, 18); }
  else { const w = v.e.get(+b.dataset.sec); if (!w) return; select({ k: "y", id: w.id }); zoomTo(w); }
  if (narrow()) togglePane(null);
};
let kindCount = null;
function countKind(k) { if (!kindCount) { kindCount = { n: 0, y: 0, u: 0, l: 0 }; for (const e of v.e.values()) kindCount[e.k]++; } return kindCount[k]; }

const TUR_SIRA = ["otoyol", "sehirlerarasi", "anacadde", "cadde", "sokak", "icyol", "otoparkyolu", "ozelicyol", "toprak", "yaya"];
const YOL_HIZ = [20, 30, 50, 70, 82, 90, 110, 120, 130, 140];
const NOLU = { otoyol: 1, sehirlerarasi: 1 };
function sideWay(w) {
  const tg = w.tg;
  const turList = turAcik ? `<div class="turler">${TUR_SIRA.filter(k => TUR[k]).map(k => `<button data-tur="${k}" class="${k === tg.tur ? "sec" : ""}">${swatch(k)}${esc(TUR[k].ad)}</button>`).join("")}</div>
    <label class="cb"><input type="checkbox" data-k="bag" ${tg.bag ? "checked" : ""}> Rampa / giriş-çıkış yolu</label>` : "";
  const disi = tg.hiz != null && !YOL_HIZ.includes(tg.hiz);
  const tags = Object.entries(tg).map(([k, val]) => `${k}=${val}`).join("\n");
  const yapi = tg.kopru ? "kopru" : tg.tunel ? "tunel" : "";
  return head(wayTitle(w)) + `<div class="yan-ic">
    <div class="alan">Tür<button class="onayar" data-act="tur">${swatch(tg.tur)}<b>${esc(turAd(w))}</b><small>${turAcik ? "Kapat" : "Değiştir"}</small></button></div>
    ${turList}
    ${tg.tur === "ozelicyol" ? `<label class="cb izin"><input type="checkbox" data-k="izin" ${tg.izin ? "checked" : ""}> Giriş iznim var <small class="ipucu">İşaretlersen navigasyon bu yoldan geçebilir (ör. site, kampüs, iş yeri). Haritada yeşil kenarlı görünür.</small></label>` : ""}
    <label class="alan">Ad<input type="text" data-k="ad" value="${esc(tg.ad || "")}" placeholder="ör. Atatürk Bulvarı"></label>
    ${NOLU[tg.tur] ? `<label class="alan">Yol numarası<input type="text" data-k="no" value="${esc(tg.no || "")}" placeholder="ör. O-20, D200"></label>` : ""}
    <div class="alan">Şerit sayısı (toplam)<div class="adim"><button data-adim="serit,-1">−</button><input type="number" min="1" max="12" data-k="serit" value="${tg.serit || ""}" placeholder="?"><button data-adim="serit,1">+</button></div></div>
    <div class="alan">Hız sınırı (km/s)${disi ? ` <span class="disi">liste dışı: ${esc(String(tg.hiz))}</span>` : ""}
      <div class="hizlar">${YOL_HIZ.map(h => `<button data-hiz="${h}" class="${tg.hiz === h ? "sec" : ""}">${h}</button>`).join("")}${tg.hiz != null ? `<button data-hiz="" class="sil">Kaldır</button>` : ""}</div></div>
    <div class="alan">Yön<div class="seg"><button data-yontip="cift" class="${tg.tek ? "" : "sec"}">Çift yön</button><button data-yontip="tek" class="${tg.tek ? "sec" : ""}">Tek yön</button></div>
      ${tg.tek ? `<div class="seg ikinci"><button data-tek="1" class="${tg.tek === 1 ? "sec" : ""}">A → B</button><button data-tek="-1" class="${tg.tek === -1 ? "sec" : ""}">B → A</button></div><small class="ipucu">A ve B, haritada yolun uçlarında yazıyor.</small>` : ""}</div>
    <div class="alan">Köprü / Tünel<div class="seg">${[["", "Yok"], ["kopru", "Köprü"], ["tunel", "Tünel"]].map(([k, ad]) => `<button data-yapi="${k}" class="${yapi === k ? "sec" : ""}">${ad}</button>`).join("")}</div></div>
    <p class="ipucu harita-ipucu">Böl, ayır, ters çevir, sil: haritada sağ tık (telefonda basılı tut).</p>
    <details class="gelismis"><summary>Gelişmiş (tüm bilgiler)</summary>
    <textarea rows="${Math.min(10, Object.keys(tg).length + 1)}" data-act="etiket" spellcheck="false">${esc(tags)}</textarea></details>
    <div class="kunye">${fmtM(wayLen(w))} · ${w.n.length} nokta · #${w.id}</div>
  </div>`;
}
/* ---------- dönüş yasakları ---------- */
// kavşağın kolları: komşu nokta h, yol w, girer (h → kavşak gidilebilir), cikar (kavşak → h), aci (kavşaktan kola, ~30 m ileriye göre)
function kolSay(nid) {
  const a = v.e.get(nid), out = [], seen = new Set(); if (!a) return out;
  for (const w of v.parents(nid)) {
    if (w.tg.tur === "yaya") continue;
    w.n.forEach((id, i) => {
      if (id !== nid) return;
      for (const ad of [1, -1]) {
        const h = w.n[i + ad]; if (h == null || h === nid || seen.has(h) || !v.e.get(h)) continue; seen.add(h);
        const ileri = ad === 1, cikar = !w.tg.tek || (w.tg.tek === 1) === ileri, girer = !w.tg.tek || (w.tg.tek === 1) !== ileri;
        const b = ileriNokta(w, i, ad, 30); out.push({ h, w, girer, cikar, aci: brg(a.lat, a.lon, b.lat, b.lon) });
      }
    });
  }
  return out;
}
const PUSULA = ["Kuzeyden", "Kuzeydoğudan", "Doğudan", "Güneydoğudan", "Güneyden", "Güneybatıdan", "Batıdan", "Kuzeybatıdan"];
const pusulaDan = a => PUSULA[Math.round(a / 45) % 8];
const PUSULA_YA = ["Kuzeye", "Kuzeydoğuya", "Doğuya", "Güneydoğuya", "Güneye", "Güneybatıya", "Batıya", "Kuzeybatıya"];
const pusulaYa = a => PUSULA_YA[Math.round(a / 45) % 8];
// kavşaktaki tabela: kollar (numaralı), gelinen kol g (tabelanın yönünden), gidilebilen kollar C
function kavsakTabela(l) {
  if (!l || l.d == null) return null;
  const K = kolSay(l.d); if (K.length < 3) return null;
  K.sort((x, y) => x.aci - y.aci).forEach((k, i) => k.no = i + 1);
  const G = K.filter(k => k.girer); if (!G.length) return null;
  let g = null;
  if (l.yon != null) for (const k of G) { const df = Math.abs(((k.aci + 180 - l.yon) % 360 + 540) % 360 - 180); if (df < 60 && (!g || df < g.fark)) g = Object.assign({}, k, { fark: df }); }
  const C = g ? K.filter(k => k.cikar && k.h !== g.h).map(k => Object.assign({}, k, donusAd(g, k))).sort((x, y) => x.df - y.df) : [];
  const cik = C.find(k => k.h === l.h) || null;
  return { K, G, g, C, cik };
}
const kolNo = n => `<b class="kolno">${n}</b>`;
function kavsakHtml(l, t) {
  const { K, G, g, C, cik } = t;
  const ozet = !g ? "Kavşağa her yönden gelenler görür." : `<b>${esc(pusulaDan(g.aci))}</b> (${g.no}) gelip ${cik ? `<b>${esc(cik.ad.toLocaleLowerCase("tr"))}</b> → ${esc(pusulaYa(cik.aci).toLocaleLowerCase("tr"))} (${cik.no}) gidenler görür.` : "<b>hangi yöne gidecek olursa olsun</b> herkes görür."}`;
  return `<h3>Kavşak · ${K.length} kol</h3>
    <div class="alan">1 · Nereden gelenler görsün?<div class="kollar kavsak">
      <button data-tgel="" class="${!g ? "sec" : ""}"><span>Her yönden gelenler</span></button>
      ${K.map(k => k.girer ? `<button data-tgel="${k.h}" class="gel ${g && g.h === k.h ? "sec" : ""}">${kolNo(k.no)}<span>${esc(pusulaDan(k.aci))} gelenler</span><small>${esc(wayTitle(k.w))}</small></button>`
        : `<button disabled class="kapali">${kolNo(k.no)}<span>${esc(pusulaDan(k.aci))}: giriş yok</span><small>${esc(wayTitle(k.w))} · tek yön</small></button>`).join("")}
    </div></div>
    ${g ? `<div class="alan">2 · Nereye gidenler görsün?<div class="kollar kavsak">
      <button data-tcik="" class="${!cik ? "sec" : ""}"><span>Hepsi (hangi yöne giderse)</span></button>
      ${C.map(k => `<button data-tcik="${k.h}" class="cik ${cik && cik.h === k.h ? "sec" : ""}">${kolNo(k.no)}<span>${k.ok ? arrSvg(k.ok) : ""}${esc(k.ad)} · ${esc(pusulaYa(k.aci))}</span><small>${esc(wayTitle(k.w))}</small></button>`).join("")}
    </div></div>` : ""}
    <div class="kavsak-ozet">${ozet}</div>
    <small class="ipucu">Haritada kollar numaralı. Mavi ok: gelinen yol, yeşil ok: gidilen yol.</small>
    <div class="satir"><button class="btn" data-noktagit>Bu noktayı seç (başka ekle)</button></div>`;
}
function donusAd(g, k) {
  if (k.h === g.h) return { ad: "Geri dönüş", ok: null, df: 999 };
  const df = ((k.aci - (g.aci + 180)) % 360 + 540) % 360 - 180, a = Math.abs(df);
  if (a <= 25) return { ad: "Düz", ok: "u", df };
  if (a > 150) return { ad: df > 0 ? "Keskin sağa" : "Keskin sola", ok: df > 0 ? "r" : "l", df };
  return a <= 60 ? { ad: df > 0 ? "Hafif sağa" : "Hafif sola", ok: df > 0 ? "ur" : "ul", df } : { ad: df > 0 ? "Sağa" : "Sola", ok: df > 0 ? "r" : "l", df };
}
// seçili kavşağın durumu: gelinen kol g, gidilebilen kollar C, yasak olanlar (b id) yas
function donusDurum(nid) {
  const K = kolSay(nid); if (K.length < 3) return null;
  const G = K.filter(k => k.girer); if (!G.length) return null;
  const g = G.find(k => k.h === donusGel) || G[0];
  const yas = new Set(v.yasaklar(nid).filter(r => r.v === nid && r.a === g.h).map(r => r.b));
  const C = K.filter(k => k.cikar).map(k => Object.assign({}, k, donusAd(g, k))).sort((x, y) => x.df - y.df);
  return { K, G, g, C, yas };
}
function donusHtml(n) {
  const d = donusDurum(n.id); if (!d) return "";
  donusGel = d.g.h;
  return `<h3>Dönüşler</h3>
    <div class="alan">Nereden gelince<div class="kollar">${d.G.map(k => `<button data-dgel="${k.h}" class="${k.h === d.g.h ? "sec" : ""}"><span>${esc(pusulaDan(k.aci))} gelen</span><small>${esc(wayTitle(k.w))}</small></button>`).join("")}</div></div>
    <div class="alan">Nereye dönebilir<div class="donusler">${d.C.map(k => { const y = d.yas.has(k.h); return `<button data-dyas="${d.g.h},${k.h}" class="${y ? "yasak" : "serbest"}">${k.ok ? arrSvg(k.ok) : '<svg viewBox="-12 -12 24 24"><path d="M5 10V-2a5 5 0 0 0-10 0v4" fill="none" stroke="currentColor" stroke-width="3"/><path d="M-10 0l5 6 5-6z" fill="currentColor"/></svg>'}<span>${esc(k.ad)}<small>${esc(wayTitle(k.w))}</small></span><b>${y ? "Yasak" : "Serbest"}</b></button>`; }).join("")}</div>
    <small class="ipucu">Dokununca serbest ↔ yasak değişir. Haritada mavi: gelinen yol, yeşil: dönülebilir, kırmızı: yasak.</small></div>`;
}
function sideNode(n) {
  const pars = v.parents(n.id);
  return head(pars.length > 1 ? "Kavşak noktası" : "Yol noktası") + `<div class="yan-ic">
    <p class="not">${pars.length > 1 ? `${pars.length} yol bu noktayı paylaşıyor. Sürükleyince hepsi birlikte gelir.` : "Sürükleyerek taşı. Başka bir yolun üzerine bırakırsan kavşak olur."}</p>
    <h3>Bu noktaya ekle</h3>
    <div class="satir"><button class="btn" data-ekle="u"><svg><use href="#i-uyari"/></svg>Uyarı</button><button class="btn" data-ekle="l"><svg><use href="#i-tabela"/></svg>Tabela</button></div>
    ${(() => { const a = v.attached(n.id); return a.length ? `<h3>Bu noktada olanlar</h3><ul class="sonuc">${a.map(p => `<li data-psec="${p.id}"><img class="mini" alt="" src="${svgData(p.k === "u" ? uyariSvg(p) : signMini(p))}"><span>${esc(p.k === "u" ? (UYARI[p.t]?.ad || p.t) : "Yön tabelası")}</span></li>`).join("")}</ul>` : ""; })()}
    ${pars.length > 1 && kavsakBul(n.id) ? `<h3>Kavşak</h3><div class="satir"><button class="btn" data-op="kavsak"><svg><use href="#i-alan"/></svg>Kavşak alanını doldur</button></div><p class="ipucu">Ortası açık büyük kavşaklarda ortayı yol rengine boyar (yalnız görünüş).</p>` : ""}
    ${donusHtml(n)}
    <h3>Bağlı yollar</h3>
    <ul class="sonuc">${pars.map(w => `<li data-sec="${w.id}">${swatch(w.tg.tur)}<span>${esc(wayTitle(w))}</span><small>${w.n[0] === n.id || w.n[w.n.length - 1] === n.id ? "uç" : "ara"}</small></li>`).join("")}</ul>
    <p class="ipucu harita-ipucu">Böl, ayır, ters çevir, sil: haritada sağ tık (telefonda basılı tut).</p>
    <div class="kunye">${n.lat.toFixed(6)}, ${n.lon.toFixed(6)} · #${n.id}</div>
  </div>`;
}
function yonHtml(p) {
  const ne = p.k === "u" ? "uyarı" : "tabela";
  if (p.d == null) return `<div class="bagsiz">Bu ${ne} bir yola bağlı değil. <button class="btn" data-bagla>Yola bağla</button></div>`;
  const w = anaYol(p.d), a = w ? yolAci(p.d, w) : null, g = gidisAci(p.d, w);
  if (g != null) {
    // birden çok yönden gelinebilen nokta: yön seçilmezse herkes görür (seçmek isteğe bağlı)
    const uyumsuz = p.yon !== g, karma = yon.tekGidis(v, p.d) == null, ters = !karma && yon.tersMi(p.yon, g);
    return `<div class="alan">Yön <small class="yolad">${esc(wayTitle(w))}</small>
      <p class="ipucu">${ters ? "Yönü yolun tersine bakıyor. Karşı şeridinse sürükleyip o yola bırak; bu yolunsa çevir." : karma && uyumsuz ? "Burada yollar birleşiyor: " + (p.yon == null ? "her yönden gelen görür." : "yalnız seçili yönden gelenler görür.") : `Tek yönlü yol: bu yoldan geçen her araç görür (${w.tg.tek === -1 ? "B → A" : "A → B"}).`}</p>
      ${uyumsuz ? `<button class="btn" data-gidis>${ters ? "Yolun yönüne çevir" : "Yalnız bu yoldan gelenler görsün"}</button>` : ""}</div>
      <div class="satir"><button class="btn" data-noktagit>Bu noktayı seç (başka ekle)</button></div>`;
  }
  let cur = "iki"; if (p.yon != null) cur = a == null ? "ab" : (Math.abs(((p.yon - a) % 360 + 540) % 360 - 180) <= 90 ? "ab" : "ba");
  return `<div class="alan">Yön${w ? ` <small class="yolad">${esc(wayTitle(w))}</small>` : ""}<div class="seg">${[["ab", "A → B"], ["ba", "B → A"], ["iki", "İki yön"]].map(([k, ad]) => `<button data-pyon="${k}" class="${cur === k ? "sec" : ""}">${ad}</button>`).join("")}</div>
    <small class="ipucu">${cur === "ab" ? "A'dan B'ye giden sürücüler görür." : cur === "ba" ? "B'den A'ya giden sürücüler görür." : "İki yönden gelen sürücüler de görür."} A ve B haritada yolun uçlarında, koni de gidiş yönünü gösterir.</small></div>
    <div class="satir"><button class="btn" data-noktagit>Bu noktayı seç (başka ekle)</button></div>`;
}
/* ---------- ortalama hız: başlangıç → bitiş bağı ---------- */
const km = m => (m / 1000).toFixed(1).replace(".", ",") + " km";
// yol boyunca en kısa mesafe (tek yönlere uyarak), bulunamazsa null
function yolMesafe(from, to, max) { const r = yolBul(from, to, max); return r ? r.m : null; }
// en kısa yol: { m: metre, yol: [nokta id...] }
function yolBul(from, to, max = 60000) {
  if (from == null || to == null) return null; if (from === to) return { m: 0, yol: [from] };
  const D = new Map([[from, 0]]), P = new Map(), done = new Set(), h = [[0, from]];
  const push = (d, n) => { h.push([d, n]); let i = h.length - 1; while (i > 0) { const q = (i - 1) >> 1; if (h[q][0] <= h[i][0]) break; [h[q], h[i]] = [h[i], h[q]]; i = q; } };
  const pop = () => { const top = h[0], last = h.pop(); if (h.length) { h[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < h.length && h[l][0] < h[m][0]) m = l; if (r < h.length && h[r][0] < h[m][0]) m = r; if (m === i) break; [h[m], h[i]] = [h[i], h[m]]; i = m; } } return top; };
  while (h.length) {
    const [d, n] = pop(); if (done.has(n)) continue; done.add(n);
    if (n === to) { const yol = [n]; let k = n; while (P.has(k)) { k = P.get(k); yol.push(k); } return { m: Math.round(d), yol: yol.reverse() }; }
    if (d > max) return null;
    const a = v.e.get(n); if (!a) continue;
    const rel = m => { if (done.has(m)) return; const b = v.e.get(m); if (!b) return; const nd = d + dist(a.lat, a.lon, b.lat, b.lon); if (nd < (D.get(m) ?? Infinity)) { D.set(m, nd); P.set(m, n); push(nd, m); } };
    for (const w of v.parents(n)) {
      if (w.tg.tur === "yaya") continue;
      for (let i = 0; i < w.n.length; i++) if (w.n[i] === n) { if (i + 1 < w.n.length && w.tg.tek !== -1) rel(w.n[i + 1]); if (i > 0 && w.tg.tek !== 1) rel(w.n[i - 1]); }
    }
  }
  return null;
}
function ortHtml(u) {
  if (u.t === "avgA") {
    const b = v.bitisler(u.id)[0];
    const tabela = tabelaKutu(u, b);
    if (!b) return tabela + `<div class="bagsiz">Bu ölçümün bitişi yok.<br><button class="btn" data-bitissec>Bitiş noktasını seç</button></div>`;
    return tabela + `<div class="alan">Bitiş<p class="ipucu">${b.m != null ? `Yol boyunca ${km(b.m)}` : `Yol boyunca bağlantı bulunamadı (düz ${km(dist(u.lat, u.lon, b.lat, b.lon))}). Yönleri kontrol et.`}</p>
      <div class="satir"><button class="btn" data-psec="${b.id}">Bitişi göster</button><button class="btn" data-bitissec>Bitişi taşı</button></div></div>`;
  }
  const a = u.a != null ? v.e.get(u.a) : null;
  if (!a || a.t !== "avgA") return `<div class="bagsiz">Bu bitişin başlangıcı yok. Ortalama hız ölçümü başlangıçtan eklenir; bu bitişi silip başlangıcın panelinden "Bitiş noktasını seç" ile yeniden ekle.</div>`;
  return tabelaKutu(a, u) + `<div class="alan">Başlangıç<p class="ipucu">${u.m != null ? `Yol boyunca ${km(u.m)} geride` : `Yol boyunca bağlantı bulunamadı. Yönleri kontrol et.`}${a.hiz ? ` · hız sınırı ${a.hiz}` : ""}</p>
    <div class="satir"><button class="btn" data-psec="${a.id}">Başlangıcı göster</button></div></div>`;
}
// tabeladaki mesafe: başlangıçta tutulur, iki panelden de girilir
function tabelaKutu(a, b) {
  const otoKm = b && b.m != null ? (b.m / 1000).toFixed(1) : "";
  return `<label class="alan">Tabeladaki mesafe (km)<input type="text" inputmode="decimal" data-tm="${a.id}" value="${a.tm != null ? (a.tm / 1000).toFixed(1).replace(".", ",") : ""}" placeholder="${otoKm ? otoKm.replace(".", ",") + " (otomatik)" : "boşsa otomatik hesaplanır"}"><small class="ipucu">${otoKm ? `Hesaplanan: yol boyunca ${otoKm.replace(".", ",")} km. ` : ""}Tabelada farklı yazıyorsa buraya onu gir; haritadaki yerler değişmez. Boşsa hesaplanan kullanılır.</small></label>`;
}
function esleTik(t) {
  const A = esle && v.e.get(esle.id); if (!A) { setMode("gez"); return; }
  if (!t || (t.k !== "vertex" && t.k !== "way")) { toast("Yolun üstüne tıkla"); return; }
  const eski = v.bitisler(A.id)[0];
  const id = edit(eski ? "Bitiş taşındı" : "Ortalama hız bitişi eklendi", () => {
    const nid = t.k === "vertex" ? t.id : op.insertOnSegment(v, t.id, t.i, r6(t.lat), r6(t.lon)); const n = v.e.get(nid), w = anaYol(nid);
    const g = gidisAci(nid, w), yon = g != null ? g : A.yon == null ? null : hizala(A.yon, w ? yolAci(nid, w) : null);
    const b = Object.assign(eski ? clone(eski) : { id: v.newId(), k: "u", t: "avgB" }, { d: nid, lat: n.lat, lon: n.lon, a: A.id });
    if (yon == null) delete b.yon; else b.yon = yon;
    const m = yolMesafe(A.d, nid); if (m == null) delete b.m; else b.m = m;
    v.put(b); return b.id;
  });
  setMode("gez"); if (id) { select({ k: "u", id }); const b = v.e.get(id); toast(b.m != null ? `Bitiş eklendi: yol boyunca ${km(b.m)}` : "Bitiş eklendi ama yol boyunca bağlantı bulunamadı; yönleri kontrol et", b.m == null); }
}
// haritada boyamak için başlangıç→bitiş yolu (değişiklik olunca yeniden bulunur)
const ortYolCache = new Map();
H.ortYol = (a, b) => { const k = a.d + ">" + b.d; if (!ortYolCache.has(k)) ortYolCache.set(k, yolBul(a.d, b.d)?.yol || null); return ortYolCache.get(k); };
// başlangıç ya da bitiş taşınınca mesafeyi yenile (açık işlemin içinde)
function ortMesafeYenile(e) {
  const ciftler = e.t === "avgA" ? v.bitisler(e.id).map(b => [e, b]) : e.t === "avgB" && e.a != null && v.e.get(e.a) ? [[v.e.get(e.a), e]] : [];
  for (const [a, b] of ciftler) { const m = yolMesafe(a.d, b.d); const nb = clone(v.e.get(b.id)); if (m == null) delete nb.m; else nb.m = m; v.put(nb); }
}
// trafik ışığındaki kırmızı ışık ihlal kamerası (aynı noktada edsRed uyarısı)
const kameraOf = u => v.attached(u.d).find(p => p.k === "u" && p.t === "edsRed");
function kameraHtml(u) {
  const k = kameraOf(u), w = anaYol(u.d), a = w ? yolAci(u.d, w) : null;
  if (gidisAci(u.d, w) != null) return `<div class="alan">Kırmızı ışık ihlal kamerası var mı?<div class="seg"><button data-kam="yok" class="${k ? "" : "sec"}">Yok</button><button data-kam="var" class="${k ? "sec" : ""}">Var</button></div></div>`;
  let cur = "yok"; if (k) cur = k.yon == null ? "iki" : a == null ? "ab" : (Math.abs(((k.yon - a) % 360 + 540) % 360 - 180) <= 90 ? "ab" : "ba");
  return `<div class="alan">Kırmızı ışık ihlal kamerası var mı?<div class="seg">${[["yok", "Yok"], ["ab", "A → B"], ["ba", "B → A"], ["iki", "İki yön"]].map(([x, ad]) => `<button data-kam="${x}" class="${cur === x ? "sec" : ""}">${ad}</button>`).join("")}</div></div>`;
}
function kameraAyarla(u, x) {
  const k = kameraOf(u), w = anaYol(u.d), a = w ? yolAci(u.d, w) : null;
  if (x === "yok") { if (k) edit("Kamera kaldırıldı", () => v.remove(k.id)); return; }
  const g = gidisAci(u.d, w);
  const yon = x === "var" ? g : x === "iki" ? null : a == null ? null : x === "ab" ? a : (a + 180) % 360;
  const n = v.e.get(u.d);
  const yeni = Object.assign(k ? clone(k) : { id: v.newId(), k: "u", t: "edsRed", d: u.d }, { lat: n.lat, lon: n.lon });
  if (yon == null) delete yeni.yon; else yeni.yon = yon;
  edit(k ? "Kamera yönü değişti" : "Kamera eklendi", () => v.put(yeni));
}
// listede çıkmayan türler: kamera ışıkla, bitiş başlangıçtan eklenir; çukur, tehlike, kırmızı ışık uyarısı istenmedi
const EKLENMEZ = new Set(["edsRed", "avgB", "cukur", "kaza", "isikU"]);
function sideAlert(u) {
  const ty = UYARI[u.t] || UYARI.kaza;
  const grid = turAcik || !UYARI[u.t] ? `<div class="turler">${Object.entries(UYARI).filter(([k]) => !EKLENMEZ.has(k) || u.t === k).map(([k, t]) => `<button data-ut="${k}" class="${k === u.t ? "sec" : ""}"><img alt="" src="${svgData(uyariSvg({ t: k }))}">${esc(t.ad)}</button>`).join("")}</div>` : "";
  return head(ty.ad, `<img class="ikon" alt="" src="${svgData(uyariSvg(u))}">`) + `<div class="yan-ic">
    <button class="onayar" data-act="tur"><img alt="" width="24" height="24" src="${svgData(uyariSvg(u))}"><b>${esc(ty.ad)}</b><small>${turAcik ? "Kapat" : "Türü değiştir"}</small></button>
    ${grid}
    ${ty.lim ? `<div class="alan">Hız sınırı (km/s)<div class="adim"><button data-padim="hiz,-10">−</button><input type="number" data-k="hiz" value="${u.hiz || ""}" placeholder="?"><button data-padim="hiz,10">+</button></div><div class="hizlar">${[30, 50, 70, 82, 90, 110, 120].map(h => `<button data-phiz="${h}" class="${u.hiz === h ? "sec" : ""}">${h}</button>`).join("")}</div></div>` : ""}
    ${yonHtml(u)}
    ${u.t === "isik" && u.d != null ? kameraHtml(u) : ""}
    ${u.t === "avgA" || u.t === "avgB" ? ortHtml(u) : ""}
    ${u.t === "edsRed" ? `<p class="ipucu">Kırmızı ışık ihlal kamerası trafik ışığına bağlıdır; ışığın panelinden açılıp kapatılır.</p>` : ""}
    ${opsHtml()}
    <div class="kunye">Sürükleyerek taşı. ${u.lat.toFixed(6)}, ${u.lon.toFixed(6)} · #${u.id}</div>
  </div>`;
}
const ARR = ["ul", "u", "ur", "l", "r", "d"];
const arrSvg = a => `<svg viewBox="-12 -12 24 24">${sgArrow(a, 0, 0, 20, "currentColor").replace('fill="currentColor"', 'fill="currentColor"')}</svg>`;
// tabelanın noktasından çıkılabilen kollar (tek yönlere uyarak, geri dönüş hariç)
const okOf = df => df == null || Math.abs(df) <= 20 ? "u" : df > 0 ? (df <= 70 ? "ur" : "r") : (df >= -70 ? "ul" : "l");
// nid'den yol boyunca (adım +1/-1) ~m metre ötedeki nokta
function ileriNokta(w, i, adim, m) { const a = v.e.get(w.n[i]); let b = a, L = 0; for (let k = i + adim; k >= 0 && k < w.n.length && L < m; k += adim) { const n = v.e.get(w.n[k]); if (!n) break; L += dist(b.lat, b.lon, n.lat, n.lon); b = n; } return b; }
function kollar(p) {
  const nid = p.d; if (nid == null) return [];
  const a = v.e.get(nid), out = [], seen = new Set(); if (!a) return out;
  // gelinen yol: bu noktaya giriş izni olan ve tabelanın yönüne en uygun kol
  let gel = null, ref = p.yon;
  if (p.yon != null) for (const w of v.parents(nid)) {
    if (w.tg.tur === "yaya") continue;
    w.n.forEach((id, i) => {
      if (id !== nid) return;
      for (const [adim, izin] of [[-1, w.tg.tek !== -1], [1, w.tg.tek !== 1]]) {
        if (!izin || w.n[i + adim] == null) continue;
        const b = ileriNokta(w, i, adim, 80), aci = brg(b.lat, b.lon, a.lat, a.lon), df = Math.abs(((aci - p.yon) % 360 + 540) % 360 - 180);
        if (df < 90 && (!gel || df < gel.df)) gel = { w, df, aci };
      }
    });
  }
  if (gel) ref = gel.aci;
  for (const w of v.parents(nid)) {
    if (w.tg.tur === "yaya") continue;
    w.n.forEach((id, i) => {
      if (id !== nid) return;
      for (const [j, ileri] of [[i + 1, true], [i - 1, false]]) {
        const h = w.n[j]; if (h == null || h === nid || seen.has(h)) continue;
        if ((w.tg.tek === 1 && !ileri) || (w.tg.tek === -1 && ileri)) continue;
        if (!v.e.get(h)) continue;
        // yön, kolun ~80 m ilerisine göre (rampalar yavaş ayrılır)
        const b = ileriNokta(w, i, ileri ? 1 : -1, 80);
        const aci = brg(a.lat, a.lon, b.lat, b.lon), df = ref == null ? null : ((aci - ref) % 360 + 540) % 360 - 180;
        if (df != null && Math.abs(df) > 135) continue;
        seen.add(h); out.push({ h, w, aci, df, ok: okOf(df) });
      }
    });
  }
  out.sort((x, y) => (x.df ?? 0) - (y.df ?? 0));
  // en düz giden "düz devam", ötekiler ona göre sağa/sola (az açıyla ayrılsa da)
  if (out.length > 1 && p.yon != null) {
    // gelinen yolun devamı düzdür; yoksa en az dönen
    const duz = (gel && out.find(k => k.w === gel.w)) || out.reduce((m, k) => Math.abs(k.df) < Math.abs(m.df) ? k : m);
    for (const k of out) {
      if (k === duz) { k.ok = "u"; k.ad = "Düz devam edenler"; continue; }
      const sag = k.df > duz.df; if (k.ok === "u") k.ok = sag ? "ur" : "ul";
      k.ad = sag ? "Sağa sapanlar" : "Sola sapanlar";
    }
  }
  for (const k of out) k.ad = k.ad || SGARR[k.ok].ad + " gidenler";
  return out;
}
function kolHtml(l) {
  if (l.d == null) return "";
  const K = kollar(l); if (K.length < 2 && l.h == null) return "";
  const cur = K.some(k => k.h === l.h) ? l.h : null;
  return `<div class="alan">Kimler görsün?<div class="kollar">
    <button data-kol="" class="${cur == null ? "sec" : ""}"><span>Bu yönden gelen herkes</span></button>
    ${K.map(k => `<button data-kol="${k.h}" class="${cur === k.h ? "sec" : ""}">${arrSvg(k.ok)}<span>${esc(k.ad)}</span><small>${esc(wayTitle(k.w))}</small></button>`).join("")}
    </div><small class="ipucu">${cur != null ? "Sadece haritada mavi okla gösterilen kola sapan sürücüler görür." : "Burası bir ayrım: bir kol seçersen tabela sadece o kola sapanlara görünür."}</small></div>`;
}
function sideSign(l) {
  const rows = l.r && l.r.length ? l.r : [{ t: "", a: "u" }];
  const ayri = ayriOk || !tekOk(rows), ok0 = rows[0].a || "u", kt = kavsakTabela(l);
  return head("Yön tabelası") + `<div class="yan-ic">
    <div class="tabela-on">${signSvg(l, 200)}</div>
    ${kt ? kavsakHtml(l, kt) + "<h3>Tabela</h3>" : ""}
    <div class="alan">Tabela zemini<div class="renkler">${["b", "g", "w", "k"].map(c => `<button data-renk="${c}" class="${l.c === c ? "sec" : ""}" style="background:${SGCOL[c].bg};color:${SGCOL[c].fg}" title="${esc(SGCOL[c].ad)}">${{ b: "Mavi", g: "Yeşil", w: "Beyaz", k: "Kahve" }[c]}</button>`).join("")}</div></div>
    <div class="alan">Ok${ayri ? "" : `<div class="oklar tek">${ARR.map(a => `<button data-tumok="${a}" class="${ok0 === a ? "sec" : ""}" title="${esc(SGARR[a].ad)}">${arrSvg(a)}</button>`).join("")}</div>`}
      <label class="kutu-sec"><input type="checkbox" data-ayriok ${ayri ? "checked" : ""}> Her satıra ayrı ok</label></div>
    <div class="alan">Satırlar</div>
    ${rows.map((r, i) => `<div class="tblok"><div class="tsatir"><textarea data-satir="${i}" rows="${Math.min(3, (r.t || "").split("\n").length)}" placeholder="ör. Kızılay" title="Alt satıra geçmek için Enter">${esc(r.t || "")}</textarea>${ayri ? `<div class="oklar">${ARR.map(a => `<button data-ok="${i},${a}" class="${(r.a || "u") === a ? "sec" : ""}" title="${esc(SGARR[a].ad)}">${arrSvg(a)}</button>`).join("")}</div>` : ""}<button class="tsil" data-satirsil="${i}" title="Satırı sil"><svg><use href="#i-kapat"/></svg></button></div>
      <div class="tsatir2"><span>Yazı zemini</span><div class="zeminler"><button data-zemin="${i}," class="yok ${!r.z ? "sec" : ""}" title="Zeminsiz (tabela rengi)">–</button>${["b", "g", "k", "w"].map(c => `<button data-zemin="${i},${c}" class="${r.z === c ? "sec" : ""}" style="background:${SGCOL[c].bg}" title="${esc(SGCOL[c].ad.split(" ")[0])}"></button>`).join("")}</div>
      ${i ? `<div class="levha-sat"><span>Levha</span><div class="zeminler levha"><button data-levha="${i}," class="yok ${!r.lv ? "sec" : ""}" title="Üstteki levhada kalsın">=</button>${["w", "b", "g", "k"].map(c => `<button data-levha="${i},${c}" class="${r.lv === c ? "sec" : ""}" style="background:${SGCOL[c].bg}" title="Ayrı levha: ${esc(SGCOL[c].ad.split(" ")[0])}"></button>`).join("")}</div><small>${r.lv ? "Ayrı levha (altta)" : "Üstteki levhada"}</small></div>` : ""}
      <select data-logo="${i}" title="Yazının sonuna logo"><option value="">Logo yok</option>${Object.entries(SGLOGO).map(([k, L]) => `<option value="${k}" ${r.lg === k ? "selected" : ""}>${esc(L.ad)}</option>`).join("")}</select></div></div>`).join("")}
    <div class="satir"><button class="btn" data-act="satirekle" ${rows.length >= 6 ? "disabled" : ""}>+ Satır ekle</button></div>
    ${kt ? "" : yonHtml(l) + kolHtml(l)}
    ${opsHtml()}
    <div class="kunye">Sürükleyerek taşı. ${l.lat.toFixed(6)}, ${l.lon.toFixed(6)} · #${l.id}</div>
  </div>`;
}

function bindSide(el) {
  const ara = el.querySelector("#araInp");
  if (ara) {
    ara.oninput = () => { aramaTxt = ara.value; const pos = ara.selectionStart; renderSide(); const i = $("araInp"); i.focus(); i.setSelectionRange(pos, pos); };
    ara.onfocus = () => { if (narrow()) sheet("acik"); };
  }
  el.onclick = e => {
    const b = e.target.closest("button, li[data-sec], li[data-git], li[data-psec]"); if (!b) return;
    const d = b.dataset;
    if (d.act === "kapat") return select(null);
    if (d.at && sel && sel.k === "a") { store.set("sonAlan", d.at); const id = sel.id; setPoint(id, { t: d.at }, "Alan türü değişti"); if (d.at === "otopark") otoparkP(id); return; }
    if (d.act === "otop" && sel && sel.k === "a") return otoparkP(sel.id);
    if (d.act === "alansil" && sel && sel.k === "a") { const id = sel.id; select(null); edit("Alan silindi", () => v.remove(id)); return; }
    if (d.act === "kosesil") return alanKoseSil(H.st.alanKose);
    if (d.act === "tur") { turAcik = !turAcik; return renderSide(); }
    if (d.sec) { const w = v.e.get(+d.sec); if (!w) return; const araydi = !sel; select({ k: "y", id: w.id }); if (araydi) zoomTo(w); return; }
    if (d.git) { const [a, c] = d.git.split(",").map(Number); H.setCenter(a, c, 18); return; }
    if (d.op) return runOp(d.op);
    if (d.psec) { const p = v.e.get(+d.psec); if (p) { select({ k: p.k, id: p.id }); const x = H.sx(p.x), y = H.sy(p.y); if (x < 0 || y < 0 || x > H.w || y > H.h) H.setCenter(p.lat, p.lon); } return; }
    const e0 = sel && v.e.get(sel.id); if (!e0) return;
    if (d.ekle) return noktayaEkle(d.ekle, e0.id);
    if ("noktagit" in d) return select({ k: "n", id: e0.d });
    if ("bagla" in d) return yolaBagla(e0);
    if (d.kam) return kameraAyarla(e0, d.kam);
    if ("bitissec" in d) { if (H.z < 15) { toast("Önce yakınlaştır"); return; } const id = e0.id; setMode("esle"); esle = { id }; toast("Bitişin yerine tıkla (Esc: vazgeç)"); return; }
    if ("gidis" in d) { const g = gidisAci(e0.d, anaYol(e0.d)); if (g != null) setPoint(e0.id, { yon: g }, "Yön değişti"); return; }
    if (d.pyon) { const w = anaYol(e0.d), a = w ? yolAci(e0.d, w) : null; const y = d.pyon === "iki" ? null : a == null ? e0.yon : d.pyon === "ab" ? a : (a + 180) % 360; setPoint(e0.id, { yon: y }, "Yön değişti"); return; }
    if (d.pac && poiF) { poiAcik = poiAcik === d.pac ? null : d.pac; return renderSide(); }
    if (d.fkat && poiF) { if (poiF.kat !== d.fkat) { poiF.kat = d.fkat; poiF.t = null; } poiAcik = "tur"; return renderSide(); }
    if (d.ftur && poiF) { poiF.t = d.ftur; setTimeout(syncState); const so = NESNE[d.ftur].so || ""; if (poiF.s && !so.includes(poiF.s)) poiF.s = null; poiAcik = null; return renderSide(); }
    if (d.fsahip && poiF) { poiF.s = d.fsahip === "-" ? null : d.fsahip; return renderSide(); }
    if (d.otip && poiF) { poiF.tip = poiF.tip === d.otip ? null : d.otip; return renderSide(); }
    if (d.oizin && poiF) { poiF.izin = poiF.izin ? null : 1; return renderSide(); }
    if (d.ouc && poiF) { poiF.uc = poiF.uc === d.ouc ? null : d.ouc; renderSide(); return syncState(); }
    if (d.osec && poiF) { if (H.z < 15) { toast("Önce haritayı yakınlaştır"); return; } secilen = { ne: d.osec, id: poiF.id }; const s = secilen; setMode("sec"); secilen = s; return; }
    if (d.act === "girissil" && poiF) { poiF.giris = null; renderSide(); return syncState(); }
    if (d.aitsil && poiF) { poiF.ait = poiF.ait.filter(id => id !== +d.aitsil); renderSide(); return syncState(); }
    if (d.act === "poikaydet") return poiKaydet();
    if (d.tur) { const nw = clone(e0); nw.tg.tur = d.tur; edit("Yol türü değişti", () => v.put(nw)); turAcik = false; return renderSide(); }
    if (d.adim) { const [k, s] = d.adim.split(","); const cur = e0.tg[k] || (k === "hiz" ? 50 : k === "serit" ? 1 : 6); let nv = Math.round((cur + +s) * 10) / 10; if (nv <= 0) nv = null; setTag(e0.id, k, nv); return; }
    if (d.hiz != null) { setTag(e0.id, "hiz", d.hiz ? +d.hiz : null); return; }
    if (d.tek != null) { setTag(e0.id, "tek", d.tek ? +d.tek : null); return; }
    if (d.yontip) { if (d.yontip === "cift") setTag(e0.id, "tek", null); else if (!e0.tg.tek) setTag(e0.id, "tek", 1); return; }
    if (d.yapi != null) { const nw = clone(e0); delete nw.tg.kopru; delete nw.tg.tunel; if (d.yapi) nw.tg[d.yapi] = 1; edit("Köprü / tünel değişti", () => v.put(nw)); return; }
    if (d.ut) { store.set("sonUyari", d.ut); const patch = { t: d.ut }; if (!UYARI[d.ut].lim) patch.hiz = null; setPoint(e0.id, patch, "Uyarı türü değişti"); turAcik = false; return renderSide(); }
    if (d.padim) { const [k, s] = d.padim.split(","); let nv = (e0[k] || 50) + +s; if (nv <= 0) nv = null; setPoint(e0.id, { [k]: nv }, "Hız sınırı değişti"); return; }
    if (d.phiz) { setPoint(e0.id, { hiz: +d.phiz }, "Hız sınırı değişti"); return; }
    if (d.yon) { setPoint(e0.id, { yon: (((e0.yon ?? 0) + +d.yon) % 360 + 360) % 360 }, "Yön değişti"); return; }
    if (d.yolyon != null) { const y = roadBearing(e0.lat, e0.lon, d.yolyon === "1"); if (y == null) toast("Yakında yol bulunamadı (haritayı yakınlaştır)"); else setPoint(e0.id, { yon: y }, "Yön değişti"); return; }
    if ("yonsil" in d) { setPoint(e0.id, { yon: null }, "Yön kaldırıldı"); return; }
    if (d.renk) { setPoint(e0.id, { c: d.renk }, "Tabela rengi değişti"); return; }
    if (d.dgel) { donusGel = +d.dgel; renderSide(); syncState(); return; }
    if (d.dyas) {
      const [a, b] = d.dyas.split(",").map(Number), nid = sel.id, n = v.e.get(nid);
      const r = v.yasaklar(nid).find(r => r.v === nid && r.a === a && r.b === b);
      if (r) edit("Dönüş yasağı kaldırıldı", () => v.remove(r.id));
      else edit("Dönüş yasağı eklendi", () => v.put({ id: v.newId(), k: "r", a, v: nid, b, lat: n.lat, lon: n.lon }));
      return;
    }
    if (d.tgel != null) {
      if (d.tgel === "") { setPoint(e0.id, { yon: null, h: null }, "Tabela: her yönden gelenler"); return; }
      const t = kavsakTabela(e0), k = t && t.G.find(k => k.h === +d.tgel); if (!k) return;
      setPoint(e0.id, { yon: Math.round((k.aci + 180) % 360), h: null }, "Tabela: gelinen yön seçildi"); return;
    }
    if (d.tcik != null) {
      if (d.tcik === "") { setPoint(e0.id, { h: null }, "Tabela: her yöne gidenler"); return; }
      const t = kavsakTabela(e0), k = t && t.C.find(k => k.h === +d.tcik); if (!k) return;
      setPoint(e0.id, { h: k.h, r: signRows(e0).map(r => r.a === "d" ? r : Object.assign(r, { a: k.ok || "u" })) }, "Tabela: gidilen yön seçildi"); return;
    }
    if (d.kol != null) {
      if (d.kol === "") { setPoint(e0.id, { h: null }, "Tabela herkese görünür"); return; }
      const k = kollar(e0).find(k => k.h === +d.kol); if (!k) return;
      setPoint(e0.id, { h: k.h, r: signRows(e0).map(r => r.a === "d" ? r : Object.assign(r, { a: k.ok })) }, "Tabela kolu seçildi"); return;
    }
    if (d.tumok) { setPoint(e0.id, { r: signRows(e0).map(r => Object.assign(r, { a: d.tumok })) }, "Tabela oku değişti"); return; }
    if (d.levha != null) { const [i, c] = d.levha.split(","); const r = signRows(e0); if (c) r[+i].lv = c; else delete r[+i].lv; setPoint(e0.id, { r }, c ? "Satır ayrı levhaya alındı" : "Satır üst levhaya katıldı"); return; }
    if (d.zemin != null) { const [i, c] = d.zemin.split(","); const r = signRows(e0); if (c) r[+i].z = c; else delete r[+i].z; setPoint(e0.id, { r }, "Yazı zemini değişti"); return; }
    if (d.ok) { const [i, a] = d.ok.split(","); const r = signRows(e0); r[+i].a = a; setPoint(e0.id, { r }, "Tabela oku değişti"); return; }
    if (d.satirsil != null) { const r = signRows(e0); r.splice(+d.satirsil, 1); if (!r.length) r.push({ t: "", a: "u" }); setPoint(e0.id, { r }, "Tabela satırı silindi"); return; }
    if (d.act === "satirekle") { const r = signRows(e0); r.push({ t: "", a: r[r.length - 1]?.a || "u" }); setPoint(e0.id, { r }, "Tabela satırı eklendi"); setTimeout(() => { const ins = document.querySelectorAll(".tsatir textarea"); ins[ins.length - 1]?.focus(); }, 30); return; }
  };
  el.oninput = e => {
    if (e.target.dataset.f && poiF) poiF[e.target.dataset.f] = e.target.value;
    if (e.target.dataset.satir != null) { const n = e.target.value.split("\n").length; if (n > 3) { e.target.value = e.target.value.split("\n").slice(0, 3).join("\n"); } e.target.rows = Math.min(3, n); }
  };
  el.onchange = e => {
    const t = e.target; const e0 = sel && v.e.get(sel.id); if (!e0) return;
    if ("ayriok" in t.dataset) {
      ayriOk = t.checked;
      if (!t.checked && !tekOk(signRows(e0))) { const a = signRows(e0)[0].a || "u"; setPoint(e0.id, { r: signRows(e0).map(r => Object.assign(r, { a })) }, "Tabela tek ok"); return; }
      return renderSide();
    }
    if (t.dataset.logo != null) { const r = signRows(e0); if (t.value) r[+t.dataset.logo].lg = t.value; else delete r[+t.dataset.logo].lg; setPoint(e0.id, { r }, "Tabela logosu değişti"); return; }
    if (t.dataset.satir != null) { const r = signRows(e0); r[+t.dataset.satir].t = t.value.split("\n").map(x => x.trim()).filter(Boolean).slice(0, 3).join("\n"); setPoint(e0.id, { r }, "Tabela yazısı değişti"); return; }
    if (t.dataset.act === "etiket") return applyTagText(e0, t.value);
    if ("tm" in t.dataset) { const x = parseFloat(String(t.value).replace(",", ".")); setPoint(+t.dataset.tm || e0.id, { tm: isFinite(x) && x > 0 ? Math.round(x * 1000) : null }, "Tabela mesafesi değişti"); return; }
    const k = t.dataset.k; if (!k) return;
    if (e0.k === "y") {
      if (t.type === "checkbox") setTag(e0.id, k, t.checked ? 1 : null);
      else if (t.type === "number") setTag(e0.id, k, t.value === "" ? null : +t.value);
      else setTag(e0.id, k, t.value.trim());
    } else {
      let val = t.type === "number" ? (t.value === "" ? null : +t.value) : t.value.trim();
      if (k === "yon" && val != null) val = ((Math.round(val) % 360) + 360) % 360;
      setPoint(e0.id, { [k]: val }, "Değişti");
    }
  };
  el.onkeydown = e => {
    if (e.key !== "Enter") return;
    if (e.target.dataset.f && poiF) { e.preventDefault(); poiKaydet(); return; }
    if (e.target.tagName === "INPUT") e.target.blur();
  };
}
const signRows = l => (l.r && l.r.length ? l.r : [{ t: "", a: "u" }]).map(r => Object.assign({}, r));
function applyTagText(w, txt) {
  const tg = {};
  for (const line of txt.split("\n")) {
    const i = line.indexOf("="); if (i < 1) continue;
    const k = line.slice(0, i).trim(), raw = line.slice(i + 1).trim(); if (!k || raw === "") continue;
    tg[k] = /^-?\d+(\.\d+)?$/.test(raw) && k !== "ad" && k !== "no" ? +raw : raw;
  }
  if (!tg.tur) tg.tur = w.tg.tur || "sokak";
  if (!TUR[tg.tur]) { toast("Bilinmeyen yol türü: " + tg.tur); return renderSide(); }
  const nw = clone(w); nw.tg = tg; edit("Yol bilgileri değişti", () => v.put(nw));
}

/* ---------- telefonda alttan açılan panel ---------- */
function sheet(s) { const y = $("yan"); y.classList.toggle("kapali", s === "kapali"); y.classList.toggle("buyuk", s === "buyuk"); }
{
  let sy = null, st = null;
  const tut = $("yanTut");
  tut.addEventListener("pointerdown", e => { sy = e.clientY; st = $("yan").classList.contains("kapali") ? "kapali" : $("yan").classList.contains("buyuk") ? "buyuk" : "acik"; tut.setPointerCapture(e.pointerId); });
  tut.addEventListener("pointerup", e => {
    if (sy == null) return; const d = e.clientY - sy; sy = null;
    if (Math.abs(d) < 8) { sheet(st === "kapali" ? "acik" : st === "acik" ? "buyuk" : "acik"); return; }
    if (d < 0) sheet(st === "kapali" ? "acik" : "buyuk"); else sheet(st === "buyuk" ? "acik" : "kapali");
  });
}

/* ---------- sağ paneller ---------- */
function togglePane(id) {
  for (const p of document.querySelectorAll(".pane")) p.hidden = p.id !== id || !p.hidden;
  for (const b of document.querySelectorAll("#kontrol [data-pane]")) b.classList.toggle("on", !$(b.dataset.pane).hidden);
  if (id === "pAyar" && !$("pAyar").hidden) fillCfg();
  if (id === "pVeri" && !$("pVeri").hidden) veriBilgi();
  if (id === "pAra" && !$("pAra").hidden) { aramaSonuc(); setTimeout(() => $("araInp").focus(), 30); }
}
for (const b of document.querySelectorAll("#kontrol [data-pane]")) b.onclick = () => togglePane(b.dataset.pane);
for (const b of document.querySelectorAll("[data-kapat]")) b.onclick = () => togglePane(null);
$("cZin").onclick = () => H.zoomAt(Math.round(H.z) + 1, H.w / 2, H.h / 2);
$("cZout").onclick = () => H.zoomAt(Math.round(H.z) - 1, H.w / 2, H.h / 2);
function onizle(on) { H.onizleme = on; $("cOnizle").classList.toggle("on", on); store.set("onizleme", on); H.redraw(); }
$("cOnizle").onclick = () => { onizle(!H.onizleme); toast(H.onizleme ? "Modern stil" : "Klasik stil"); };
onizle(!!store.get("onizleme"));
/* hız renkleri: yollar hız sınırına göre boyanır; listeden seçilenler kalır, diğerleri soluklaşır */
function hizMod(on) {
  H.hizMod = on; H.hizSec = new Set(); store.set("hizMod", on); $("cHiz").classList.toggle("on", on); $("hizListe").hidden = !on; hizListe(); H.redraw();
}
function hizListe() {
  $("hizListe").innerHTML = Object.keys(HIZ_RENK).sort((a, b) => (+a || 1e4 + (a === "yok")) - (+b || 1e4 + (b === "yok"))).map(k => `<button data-hr="${k}" aria-pressed="${H.hizSec.has(k)}" class="${H.hizSec.size && !H.hizSec.has(k) ? "soluk" : ""}"><i style="background:${HIZ_RENK[k][0]}"></i>${HIZ_RENK[k][1]}</button>`).join("") + (H.hizSec.size ? `<button data-hr="" class="hepsi">Hepsi</button>` : "");
}
$("cHiz").onclick = () => { hizMod(!H.hizMod); toast(H.hizMod ? "Hız renkleri açık. Yalnız birini görmek için listeden dokun" : "Hız renkleri kapalı"); };
$("hizListe").onclick = e => { const b = e.target.closest("[data-hr]"); if (!b) return; const k = b.dataset.hr; if (!k) H.hizSec.clear(); else if (!H.hizSec.delete(k)) H.hizSec.add(k); hizListe(); H.redraw(); };
hizMod(!!store.get("hizMod"));
$("cKonum").onclick = () => {
  if (!navigator.geolocation) return toast("Konum desteklenmiyor");
  toast("Konum alınıyor…");
  navigator.geolocation.getCurrentPosition(p => { H.st.konum = { lat: p.coords.latitude, lon: p.coords.longitude }; H.setCenter(p.coords.latitude, p.coords.longitude, Math.max(H.z, 17)); }, () => toast("Konum alınamadı", true), { enableHighAccuracy: true, timeout: 15000 });
};

// arka plan
let ofsetler = store.get("ofset", {});
function setSrc(k) {
  H.src = k; H.off = Object.assign({ e: 0, n: 0 }, ofsetler[k] || {}); store.set("src", k);
  $("telif").textContent = [KAYNAK[k].telif, "Yol verisi: Caradar (ilk veri © OpenStreetMap katkıcıları)"].filter(Boolean).join(" · ");
  showOfset(); H.redraw();
}
function showOfset() { $("ofsetTxt").value = `${+H.off.e.toFixed(2)}, ${+H.off.n.toFixed(2)}`; }
function saveOfset() { ofsetler[H.src] = { e: H.off.e, n: H.off.n }; store.set("ofset", ofsetler); showOfset(); H.redraw(); }
$("kaynaklar").innerHTML = Object.entries(KAYNAK).map(([k, s]) => `<li><label><input type="radio" name="kaynak" value="${k}">${esc(s.ad)}</label></li>`).join("");
$("kaynaklar").onchange = e => setSrc(e.target.value);
for (const b of document.querySelectorAll("[data-of]")) b.onclick = () => { const [x, y] = b.dataset.of.split(",").map(Number); const s = $("ofsetBuyuk").checked ? 5 : 0.5; H.off.e += x * s; H.off.n += y * s; saveOfset(); };
$("ofsetTxt").onchange = () => { const m = $("ofsetTxt").value.replace(/;/g, ",").split(",").map(s => parseFloat(s.trim().replace(/\s/g, ""))); if (m.length === 2 && m.every(isFinite)) { H.off.e = m[0]; H.off.n = m[1]; } saveOfset(); };
$("ofsetSifir").onclick = () => { H.off.e = 0; H.off.n = 0; saveOfset(); };
const gor = store.get("gor", { opak: 100, parlak: 100 });
$("opak").value = gor.opak; $("parlak").value = gor.parlak;
function applyGor() { H.opak = $("opak").value / 100; H.parlak = $("parlak").value / 100; $("opakV").textContent = $("opak").value + "%"; $("parlakV").textContent = $("parlak").value + "%"; store.set("gor", { opak: +$("opak").value, parlak: +$("parlak").value }); H.redraw(); }
$("opak").oninput = applyGor; $("parlak").oninput = applyGor; applyGor();
{ const s = store.get("src", "esri"); setSrc(KAYNAK[s] ? s : "esri"); document.querySelector(`[name=kaynak][value=${H.src}]`).checked = true; }

// veri gösterimi
Object.assign(H.goster, store.get("goster", {}));
const GOSTER = { yol: "Yollar", icyol: "İç yollar", uyari: "Uyarılar", isik: "Trafik ışıkları", tabela: "Yön tabelaları", nesne: "POI\'ler", alan: "Zemin alanları", ad: "Yol adları", tel: "Tel kafes (W)" };
function renderGoster() { $("gosterListe").innerHTML = Object.entries(GOSTER).map(([k, a]) => `<li><label><input type="checkbox" data-g="${k}" ${H.goster[k] ? "checked" : ""}>${a}</label></li>`).join(""); }
renderGoster();
// zemin renkleri: her türün rengi veride tek kayıtta (geri alınabilir, Kaydet ile gider)
function renderAlanRenk() {
  const R = (v.e.get(STIL_ID) || {}).renk || {};
  $("alanRenkListe").innerHTML = Object.entries(ALAN).map(([k, t]) => `<li><label class="renk-sec"><input type="color" data-ar="${k}" value="${alanRenk(v, k)}"><span>${esc(t.ad)}</span>${R[k] && R[k] !== t.renk ? `<button class="sifirla" data-arsil="${k}" title="Varsayılan renge dön">↺</button>` : ""}</label></li>`).join("");
}
function alanRenkAyarla(k, c) {
  const s0 = clone(v.e.get(STIL_ID) || { id: STIL_ID, k: "s", renk: {} }); s0.renk = Object.assign({}, s0.renk);
  if (c && c !== ALAN[k].renk) s0.renk[k] = c; else delete s0.renk[k];
  edit("Zemin rengi değişti", () => v.put(s0)); renderAlanRenk();
}
$("alanRenkListe").onchange = e => { const k = e.target.dataset.ar; if (k) alanRenkAyarla(k, e.target.value); };
$("alanRenkListe").onclick = e => { const b = e.target.closest("[data-arsil]"); if (b) { e.preventDefault(); alanRenkAyarla(b.dataset.arsil, null); } };
H.alanOpak = store.get("alanOpak", 0.5); $("alanOpak").value = Math.round(H.alanOpak * 100);
$("alanOpak").oninput = () => { H.alanOpak = $("alanOpak").value / 100; store.set("alanOpak", H.alanOpak); H.redraw(); };
renderAlanRenk();
$("gosterListe").onchange = e => { H.goster[e.target.dataset.g] = e.target.checked; store.set("goster", H.goster); H.redraw(); };
function veriBilgi() { kindCount = null; $("veriBilgi").innerHTML = `${countKind("y").toLocaleString("tr")} yol, ${countKind("n").toLocaleString("tr")} nokta, ${countKind("u").toLocaleString("tr")} uyarı, ${countKind("l").toLocaleString("tr")} tabela.<br>Depo: ${esc(depo.yol)} (${esc(cfg.branch)}), sürüm ${esc((yuklu.sha || "").slice(0, 7))}.`; }
$("bYenile").onclick = async () => { if (v.changes().toplam && !confirm("Kaydedilmemiş değişiklikler bu cihazda taslak olarak saklı; yeniden yüklemeden sonra geri yüklemen istenecek. Devam?")) return; await saveDraft(); location.reload(); };

// GitHub ayarları
function fillCfg() { $("gOwner").value = cfg.owner; $("gRepo").value = cfg.repo; $("gToken").value = cfg.token; $("gDurum").textContent = cfg.token ? "Anahtar kayıtlı." : "Anahtar yok: harita okunur ama kaydedilemez."; }
function readCfg() { return Object.assign({}, cfg, { owner: $("gOwner").value.trim(), repo: $("gRepo").value.trim(), token: $("gToken").value.trim() }); }
$("gKaydet").onclick = async () => { cfg = readCfg(); store.set("cfg", cfg); await saveDraft(); location.reload(); };
$("gTest").onclick = async () => {
  const d = new Depo(readCfg()); $("gDurum").textContent = "Deneniyor…";
  try {
    const c = d.cfg, out = [];
    for (const repo of [c.repo, c.hedef]) {
      try { const r = await d.req("GET", `/repos/${c.owner}/${repo}`); const yaz = r.permissions && (r.permissions.push || r.permissions.admin); out.push(`${repo}: ${c.token ? (yaz ? "yazma izni var ✔" : "yazma izni YOK ✘") : "bulundu (anahtar yok)"}`); }
      catch (e) { out.push(`${repo}: ${e.message}`); }
    }
    $("gDurum").textContent = out.join(" · ");
  } catch (e) { $("gDurum").textContent = e.message; }
};
$("bTaslakIndir").onclick = () => {
  const ch = v.changes(); if (!ch.toplam) return toast("Kaydedilmemiş değişiklik yok");
  const data = { sha: yuklu.sha, degisen: ch.ids.map(id => [id, v.e.has(id) ? clean(v.e.get(id)) : null]) };
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: "application/json" }));
  a.download = `harita-taslak-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")}.json`; a.click();
};
const clean = e => { const o = clone(e); delete o.x; delete o.y; delete o.m; delete o.b; delete o.yol; delete o.yolO; return o; };

/* ---------- üst çubuk ---------- */
$("mCizgi").onclick = () => setMode(mode === "cizgi" ? "gez" : "cizgi");
$("cPoi").onclick = () => setMode(mode === "nesne" ? "gez" : "nesne");
$("cAlan").onclick = () => setMode(mode === "alan" ? "gez" : "alan");
$("surum").textContent = SURUM; $("yukSurum").textContent = SURUM;
$("cizBitir").onclick = () => mode === "alan" ? alanBitir() : finishDraw();
$("cizIptal").onclick = () => { if (draw) { const s = draw.steps; draw = null; for (let i = 0; i < s; i++) v.undo(); v.redoS.length = 0; } setMode("gez"); };
$("bGeri").onclick = doUndo; $("bIleri").onclick = doRedo;
$("bKaydet").onclick = () => openSave();
$("yakin").onclick = () => H.zoomAt(16, H.w / 2, H.h / 2);

// kaydedilmemiş tüm değişiklikleri sil (geri alınamaz)
$("bVazgec").onclick = () => {
  if (draw) finishDraw();
  const c = v.changes().toplam; if (!c) return;
  if (!confirm(`Kaydedilmemiş ${c} değişikliğin hepsi silinsin mi?\nBu işlem GERİ ALINAMAZ.`)) return;
  select(null); v.revertAll("Tüm değişiklikler silindi");
  v.undoS.length = 0; v.redoS.length = 0; v.onChange(); // geri alınamaz: geçmiş temizlenir
  toast("Tüm değişiklikler silindi");
};
function updateTop() {
  const c = v.changes().toplam;
  $("bVazgec").hidden = c === 0;
  $("sayac").textContent = c; $("bKaydet").classList.toggle("var", c > 0); $("bKaydet").classList.toggle("cok", c > 50);
  const u = v.undoS[v.undoS.length - 1], r = v.redoS[v.redoS.length - 1];
  $("bGeri").disabled = !u && !(draw && draw.steps); $("bIleri").disabled = !r;
  $("bGeri").title = u ? `Geri al: ${u.label} (Ctrl+Z)` : "Geri al (Ctrl+Z)"; $("bIleri").title = r ? `Yinele: ${r.label} (Ctrl+Shift+Z)` : "Yinele";
  document.title = (c ? `(${c}) ` : "") + "Caradar ME";
}
/* ---------- binalar (harita/bina/{k}.json, OSM'den bir kez alındı): yakınken görünen yerinkiler yüklenir ---------- */
const binaYuk = new Set(); let binaListe = null; // bina/liste.json → karolar
async function binaListeYukle() {
  const P = cfg.path.replace(/\/$/, "");
  if (!yuklu.base.has(`${P}/bina/liste.json`)) { binaListe = []; return; }
  try { const j = JSON.parse(await depo.dosya(yuklu.sha, `${P}/bina/liste.json`)); binaListe = j && +j.surum <= 1 && Array.isArray(j.karolar) ? j.karolar : []; } catch (e) { binaListe = []; }
  binaYukle();
}
function binaYukle() {
  const m = v.meta; if (!m || !binaListe || !binaListe.length || H.z < 15 || !yuklu.sha) return;
  const P = cfg.path.replace(/\/$/, ""), s = m.karo || 0.05, var_ = new Set(binaListe);
  const la0 = latOf(H.wy(H.h)) - 0.005, la1 = latOf(H.wy(0)) + 0.005, lo0 = lonOf(H.wx(0)) - 0.005, lo1 = lonOf(H.wx(H.w)) + 0.005;
  for (let i = Math.floor((la0 - m.kutu[0]) / s); i <= Math.floor((la1 - m.kutu[0]) / s); i++)
    for (let j = Math.floor((lo0 - m.kutu[1]) / s); j <= Math.floor((lo1 - m.kutu[1]) / s); j++) {
      const k = i + "_" + j; if (!var_.has(k) || binaYuk.has(k)) continue;
      binaYuk.add(k);
      depo.dosya(yuklu.sha, `${P}/bina/${k}.json`).then(t => {
        const L = [];
        for (const q of JSON.parse(t).b || []) {
          if (!Array.isArray(q) || q.length < 7) continue; let la = 0, lo = 0; const pm = []; const b = [1, 1, 0, 0];
          for (let r = 1; r + 1 < q.length; r += 2) { la += q[r]; lo += q[r + 1]; const x = mx(lo / 1e6), y = my(la / 1e6); pm.push([x, y]); b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); }
          L.push({ m: pm, b });
        }
        H.bina.set(k, L); H.redraw();
      }).catch(e => { console.warn("bina", k, e); binaYuk.delete(k); });
    }
}
function onView() {
  binaYukle();
  $("yakin").hidden = H.z >= 16;
  // ölçek çubuğu
  const mpp = H.mPerPx(); const target = 100 * mpp; const p = Math.pow(10, Math.floor(Math.log10(target))); const n = [1, 2, 5, 10].map(k => k * p).filter(x => x <= target).pop() || p;
  $("olcekCubuk").style.width = (n / mpp) + "px"; $("olcekTxt").textContent = n >= 1000 ? n / 1000 + " km" : n + " m";
  const c = H.center(); store.set("view", { lat: c.lat, lon: c.lon, z: H.z });
}
H.onView = onView;
v.onKapat = tx => yon.yonleriDuzelt(v, tx); // tek yönlü yoldaki uyarıların yönü kendiliğinden doğru olsun
v.onChange = () => { if (!$("pVeri").hidden) renderAlanRenk(); if (bildirimler.length) bildirimGoster(); kindCount = null; ortYolCache.clear(); validateSel(); updateTop(); if (!draw) renderSide(); if (sel && (sel.k === "n" || sel.k === "l")) syncState(); H.redraw(); saveDraftSoon(); };

/* ---------- taslak (kaydedilmemiş değişiklikler cihazda) ---------- */
const idb = (() => {
  let dbp = null;
  const open = () => dbp || (dbp = new Promise((res, rej) => { const r = indexedDB.open("caradar-harita", 1); r.onupgradeneeded = () => r.result.createObjectStore("kv"); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
  const tx = async (m, f) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction("kv", m); const q = f(t.objectStore("kv")); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }); };
  return { get: k => tx("readonly", s => s.get(k)), set: (k, val) => tx("readwrite", s => s.put(val, k)), del: k => tx("readwrite", s => s.delete(k)) };
})();
let draftT;
function saveDraftSoon() { clearTimeout(draftT); draftT = setTimeout(saveDraft, 700); }
async function saveDraft() {
  clearTimeout(draftT);
  if (!yuklu.sha) return;
  const ch = v.changes();
  try {
    if (!ch.toplam) await idb.del("taslak");
    else await idb.set("taslak", { sha: yuklu.sha, zaman: Date.now(), degisen: ch.ids.map(id => [id, v.e.has(id) ? clean(v.e.get(id)) : null]) });
  } catch (e) { console.warn("taslak", e); }
}
async function offerDraft() {
  let d = null; try { d = await idb.get("taslak"); } catch (e) { }
  if (!d || !d.degisen || !d.degisen.length) return;
  const ne = new Date(d.zaman).toLocaleString("tr-TR");
  modal(`<div class="yan-bas"><h2>Kaydedilmemiş değişiklikler</h2></div><div class="ic">
    <p>Bu cihazda ${ne} tarihinden kalma <b>${d.degisen.length}</b> kaydedilmemiş değişiklik var.${d.sha !== yuklu.sha ? " Harita o zamandan beri güncellenmiş; geri yüklersen bu değişiklikler yeni haritanın üzerine uygulanır." : ""}</p>
    <div class="satir"><button class="btn pri" id="tGeri">Geri yükle</button><button class="btn kirmizi" id="tSil">Sil</button></div></div>`);
  $("tGeri").onclick = () => {
    closeModal();
    edit("Taslak geri yüklendi", () => {
      const L = d.degisen;
      for (const [id, e] of L) if (!e || e.k === "y") { if (!e) v.remove(id); }
      for (const [id, e] of L) if (e && e.k !== "y") v.put(Object.assign({}, e));
      for (const [id, e] of L) if (e && e.k === "y") v.put(Object.assign({}, e, { n: e.n.filter(n => v.e.has(n)) }));
    });
    toast("Değişiklikler geri yüklendi");
  };
  $("tSil").onclick = async () => { if (!confirm("Bu değişiklikler kalıcı olarak silinsin mi?")) return; await idb.del("taslak"); closeModal(); };
}

/* ---------- pencere ---------- */
function modal(html) { const m = $("modal"); m.innerHTML = `<div class="kutu">${html}</div>`; m.hidden = false; m.onclick = e => { if (e.target === m && !m.dataset.kilit) closeModal(); }; }
function closeModal() { $("modal").hidden = true; $("modal").innerHTML = ""; delete $("modal").dataset.kilit; }

/* ---------- kaydet ---------- */
// harita daha yeni bir editörle, eskinin anlamadığı biçimde kaydedildiyse bu sürüm kaydetmesin (veri bozulmasın)
function eskiSurum() {
  if ((v.meta?.surum || 1) <= BICIM_SURUM) return false;
  alert("Harita, editörün daha yeni bir sürümüyle kaydedilmiş. Bu eski sürüm kaydedemez.\nSayfayı yenile (gerekirse iki kez) ve yeni sürümle devam et.");
  return true;
}
function openSave() {
  if (draw) finishDraw();
  const ch = v.changes();
  if (!ch.toplam) { toast("Kaydedilecek değişiklik yok"); return; }
  if (eskiSurum()) return;
  if (!cfg.token && !YEREL) { toast("Kaydetmek için GitHub anahtarı gerekli", true); togglePane("pAyar"); return; }
  modal(`<div class="yan-bas"><h2>Değişiklikleri kaydet</h2><button class="kapat" id="sKapat"><svg><use href="#i-kapat"/></svg></button></div><div class="ic">
    <div class="ozet"><div><b>${ch.eklenen}</b>eklenen</div><div><b>${ch.degisen}</b>değişen</div><div><b>${ch.silinen}</b>silinen</div></div>
    <label class="alan">Açıklama<textarea id="sMesaj" rows="2">Harita: ${ch.toplam} değişiklik</textarea></label>
    <p class="not">${esc(depo.yol)} deposunun <b>${esc(cfg.branch)}</b> dalına, <b>${esc(cfg.path)}/</b> klasörüne yazılacak.</p>
    <div class="satir"><button class="btn pri" id="sTamam">Kaydet</button><button class="btn" id="sIptal">Vazgeç</button></div>
    <p class="not" id="sDurum"></p></div>`);
  $("sKapat").onclick = $("sIptal").onclick = closeModal;
  $("sTamam").onclick = () => doSave($("sMesaj").value.trim() || `Harita: ${ch.toplam} değişiklik`);
}
async function doSave(mesaj) {
  const m = $("modal"); m.dataset.kilit = 1; $("sTamam").disabled = true; $("sIptal").disabled = true;
  const durum = t => { const el = $("sDurum"); if (el) el.textContent = t; };
  try {
    durum("Hazırlanıyor…");
    await new Promise(r => setTimeout(r, 30));
    const ser = v.serializeAll(); const P = cfg.path.replace(/\/$/, "");
    const files = new Map(), newHashes = new Map();
    for (const [k, txt] of ser) { const h = hash(txt); newHashes.set(k, h); if (yuklu.hashes.get(k) !== h) files.set(`${P}/karo/${k}.json`, txt); }
    for (const k of yuklu.hashes.keys()) if (!ser.has(k)) files.set(`${P}/karo/${k}.json`, null);
    const meta = v.metaOut(Object.assign({ nesneTurleri: nesneListesi() }, katalog(), { karolar: [...ser.keys()].sort(), guncelleme: new Date().toISOString().replace(/\.\d+Z$/, "Z") }));
    // harita değişmese de türler (yeni uyarı türü, renk…) değiştiyse meta.json yazılır: Caradar yeni türü öğrensin
    const turDegisti = ["nesneTurleri", "nesneKategorileri", "uyariTurleri", "yolTurleri", "alanTurleri"].some(k => JSON.stringify(meta[k]) !== JSON.stringify(v.meta[k]));
    if (!files.size && !turDegisti) { durum("Dosyalarda fark yok."); v.resetBase(); await saveDraft(); closeModal(); return; }
    files.set(`${P}/meta.json`, JSON.stringify(meta, null, 1) + "\n");
    const karoSay = files.size - 1;
    // Caradar'daki arama için dizin (içerik aynıysa Caradar yeniden indirmez)
    if (karoSay) files.set(`${P}/ara.json`, araIndex(v));
    // işlenen (uyarıya çevrilmiş) bildirimleri depodan kaldır
    const biten = Object.entries(islenen).filter(([p, id]) => v.e.has(id)).map(([p]) => bildirimler.find(x => x.path === p)).filter(Boolean);
    for (const b of biten) { files.set(b.path, null); yuklu.base.set(b.path, b.sha); }
    durum(`${files.size} dosya yazılıyor…`);
    const r = await depo.yaz(files, yuklu.base, mesaj, (a, b) => durum(`Yükleniyor ${a}/${b}…`));
    for (const [p, s] of r.shas) { if (s) yuklu.base.set(p, s); else yuklu.base.delete(p); }
    yuklu.hashes = newHashes; yuklu.sha = r.sha; v.meta = meta;
    for (const b of biten) { delete islenen[b.path]; bildirimler = bildirimler.filter(x => x !== b); } islenenKaydet(); bildirimGoster();
    v.resetBase(); await idb.del("taslak").catch(() => { });
    closeModal(); toast(`Kaydedildi ✔ (${karoSay} karo). Caradar 1 dakika içinde alır.`);
  } catch (e) {
    console.error(e); delete m.dataset.kilit; durum(e.message); $("sIptal").disabled = false; $("sTamam").disabled = false;
    if (e.conflict) { $("sTamam").textContent = "Yeniden yükle"; $("sTamam").onclick = async () => { await saveDraft(); location.reload(); }; }
  }
}
/* ---------- tür kataloğu: editörün türleri (uyarı simgesi, yol rengi…) değiştiyse açılışta meta.json'a yazılır ----------
   Böylece editöre yeni bir uyarı türü eklenince Caradar kendi kodu değişmeden onu görür ve söyler. */
async function turYayinla() {
  try {
    if (YEREL || !cfg.token || (v.meta?.surum || 1) > BICIM_SURUM) return;
    const k = katalog(), P = cfg.path.replace(/\/$/, "");
    if (Object.keys(k).every(x => JSON.stringify(k[x]) === JSON.stringify(v.meta[x]))) return;
    const meta = Object.assign({}, v.meta, k);
    const r = await depo.yaz(new Map([[`${P}/meta.json`, JSON.stringify(meta, null, 1) + "\n"]]), yuklu.base, "Türler güncellendi (editör " + SURUM + ")");
    for (const [p, s] of r.shas) if (s) yuklu.base.set(p, s);
    yuklu.sha = r.sha; v.meta = meta;
    toast("Yeni türler Caradar'a gönderildi");
  } catch (e) { console.warn("türler", e); }
}
/* ---------- Caradar'dan gelen kullanıcı bildirimleri (harita değişmez, buraya düşer) ---------- */
let bildirimler = []; // { path, sha, t, lat, lon, yon?, hiz?, zaman, not? }
const islenen = store.get("islenenBildirim", {}); // bildirim yolu → ondan eklenen uyarının id'si (Kaydet'te bildirim silinir)
function islenenKaydet() { store.set("islenenBildirim", islenen); }
async function bildirimYukle(treeSha, sha) {
  try {
    const L = await depo.bildirimListe(treeSha);
    for (const p of Object.keys(islenen)) if (!L.some(x => x.path === p)) delete islenen[p];
    islenenKaydet();
    const out = [];
    await Promise.all(L.map(async x => { try { const j = JSON.parse(await depo.dosya(sha, x.path)); if (typeof j.lat === "number" && typeof j.lon === "number") out.push(Object.assign({}, j, { path: x.path, sha: x.sha })); } catch (e) { } }));
    bildirimler = out;
  } catch (e) { console.warn("Bildirimler okunamadı", e); }
  bildirimGoster();
}
const zamanYaz = z => { const d = new Date(z); return isNaN(d) ? "" : d.toLocaleString("tr", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); };
function bildirimGoster() {
  // uyarıya çevrilmiş olanlar gizli (o uyarı geri alınırsa bildirim yeniden görünür)
  const L = bildirimler.filter(b => !(islenen[b.path] && v.e.has(islenen[b.path]))).sort((a, b) => String(b.zaman || "").localeCompare(String(a.zaman || "")));
  H.st.bildirimler = L;
  $("bildirimSay").hidden = !L.length; $("bildirimSay").textContent = L.length;
  $("bildirimListe").innerHTML = L.length ? L.map(b => `<li data-bil="${esc(b.path)}" class="${H.st.bildirimSec === b.path ? "sec" : ""}"><img class="mini" alt="" src="${svgData(uyariSvg({ t: UYARI[b.t] ? b.t : "kaza", hiz: b.hiz }))}"><div><b>${esc(UYARI[b.t]?.ad || b.t || "Uyarı")}</b><small>${esc(zamanYaz(b.zaman))}${b.hiz ? ` · sınır ${b.hiz}` : ""}${b.not ? " · " + esc(b.not) : ""}</small><span class="satir"><button class="btn" data-bilgit>Göster</button><button class="btn pri" data-bilekle>Ekle</button><button class="btn kirmizi" data-bilsil>Sil</button></span></div></li>`).join("") : `<li class="bos">Bekleyen bildirim yok.</li>`;
  H.redraw();
}
function bildirimGit(b) { H.st.bildirimSec = b.path; H.setCenter(b.lat, b.lon, Math.max(H.z, 18)); bildirimGoster(); if (narrow() && !$("pBildirim").hidden) togglePane("pBildirim"); }
// bildirime en yakın yol (40 m içinde); tek yönlü yolda aracın yönüne ters olanlar geri planda
function enYakinYol(lat, lon, yon) {
  const x = mx(lon), y = my(lat), mpu = 40075016 * Math.cos(lat * Math.PI / 180), R = 40 / mpu; let best = null;
  for (const w of v.waysIn(x - R, y - R, x + R, y + R)) {
    if (w.tg.tur === "yaya") continue;
    for (let i = 0; i < w.n.length - 1; i++) {
      const a = v.e.get(w.n[i]), c = v.e.get(w.n[i + 1]); if (!a || !c) continue;
      const dx = c.x - a.x, dy = c.y - a.y, L = dx * dx + dy * dy; let t = L ? ((x - a.x) * dx + (y - a.y) * dy) / L : 0; t = Math.max(0, Math.min(1, t));
      const px = a.x + t * dx, py = a.y + t * dy, d = Math.hypot(px - x, py - y) * mpu; if (d > 40) continue;
      let s = d;
      if (yon != null && w.tg.tek) { let ab = brg(a.lat, a.lon, c.lat, c.lon); if (w.tg.tek === -1) ab = (ab + 180) % 360; if (Math.abs(((yon - ab) % 360 + 540) % 360 - 180) > 90) s += 25; }
      if (!best || s < best.s) best = { s, wid: w.id, i, t, a, c, lat: latOf(py), lon: lonOf(px) };
    }
  }
  if (!best) return null;
  const L = dist(best.a.lat, best.a.lon, best.c.lat, best.c.lon);
  if (best.t * L < 8) best.nid = best.a.id; else if ((1 - best.t) * L < 8) best.nid = best.c.id;
  return best;
}
function bildirimEkle(b) {
  const y = enYakinYol(b.lat, b.lon, b.yon);
  if (!y) { toast("Bildirimin 40 m yakınında yol yok; haritada göster, elle ekle", true); bildirimGit(b); return; }
  const t = UYARI[b.t] && !EKLENMEZ.has(b.t) ? b.t : "kaza";
  const id = edit("Bildirimden uyarı eklendi", () => {
    const nid = y.nid != null ? y.nid : op.insertOnSegment(v, y.wid, y.i, r6(y.lat), r6(y.lon));
    const n = v.e.get(nid), w = anaYol(nid), g = gidisAci(nid, w);
    const e = { id: v.newId(), k: "u", t, lat: n.lat, lon: n.lon, d: nid };
    const yon = g != null ? g : b.yon != null ? Math.round(b.yon) % 360 : w ? yolAci(nid, w) : null; if (yon != null) e.yon = yon;
    if (b.hiz && UYARI[t].lim) e.hiz = b.hiz;
    v.put(e); return e.id;
  });
  if (!id) return;
  islenen[b.path] = id; islenenKaydet(); H.st.bildirimSec = null;
  const e = v.e.get(id); H.setCenter(e.lat, e.lon, Math.max(H.z, 18)); if (narrow() && !$("pBildirim").hidden) togglePane("pBildirim");
  select({ k: "u", id }); bildirimGoster();
  toast("Uyarı eklendi, kontrol et. Kaydet'e basınca bildirim de silinir.");
}
async function bildirimSil(b) {
  if (!confirm(`"${UYARI[b.t]?.ad || "Uyarı"}" bildirimi silinsin mi?`)) return;
  try { await depo.bildirimSil(b.path, b.sha); } catch (e) { toast("Silinemedi: " + e.message, true); return; }
  bildirimler = bildirimler.filter(x => x !== b); delete islenen[b.path]; islenenKaydet(); bildirimGoster(); toast("Bildirim silindi");
}
$("bildirimListe").onclick = e => {
  const li = e.target.closest("[data-bil]"); if (!li) return; const b = bildirimler.find(x => x.path === li.dataset.bil); if (!b) return;
  if (e.target.closest("[data-bilekle]")) bildirimEkle(b); else if (e.target.closest("[data-bilsil]")) bildirimSil(b); else bildirimGit(b);
};

addEventListener("beforeunload", e => { if (v.changes().toplam) { saveDraft(); e.preventDefault(); e.returnValue = ""; } });

/* ---------- yükleme ---------- */
async function load() {
  const txt = t => $("yukTxt").textContent = t, bar = f => $("yukBar").style.width = Math.round(f * 100) + "%";
  $("yukBtn").innerHTML = "";
  try {
    txt(`${depo.yol} deposundan okunuyor…`);
    const son = await depo.son();
    const agac = await depo.agac(son.tree);
    const P = cfg.path.replace(/\/$/, "");
    if (!agac.has(`${P}/meta.json`)) throw new Error(`Depoda ${P}/meta.json bulunamadı (dal: ${cfg.branch}).`);
    const meta = JSON.parse(await depo.dosya(son.sha, `${P}/meta.json`));
    if (meta.bicim !== "caradar-harita") throw new Error("meta.json tanınmayan biçimde.");
    v.meta = meta;
    const keys = meta.karolar.filter(k => agac.has(`${P}/karo/${k}.json`));
    let done = 0, i = 0; const texts = new Map();
    const work = async () => { while (i < keys.length) { const k = keys[i++]; texts.set(k, await depo.dosya(son.sha, `${P}/karo/${k}.json`)); done++; bar(done / keys.length * 0.8); txt(`Harita yükleniyor ${done}/${keys.length}`); } };
    await Promise.all(Array.from({ length: 6 }, work));
    txt("Hazırlanıyor…"); await new Promise(r => setTimeout(r, 20));
    for (const k of keys) v.loadTile(JSON.parse(texts.get(k)));
    v.finishLoad(); bar(0.9);
    bildirimYukle(son.tree, son.sha);
    await new Promise(r => setTimeout(r, 20));
    // karoların şimdiki hali (kaydette yalnız değişenler yazılsın)
    for (const [k, s] of v.serializeAll()) yuklu.hashes.set(k, hash(s));
    yuklu.sha = son.sha; yuklu.base = agac; bar(1);
    binaListeYukle();
    turYayinla();
    $("yukleme").hidden = true;
    const vw = store.get("view", null);
    if (vw) H.setCenter(vw.lat, vw.lon, vw.z); else H.setCenter(39.9208, 32.8541, 15);
    kindCount = null; renderSide(); updateTop(); onView();
    offerDraft();
  } catch (e) {
    console.error(e); txt(e.message);
    $("yukBtn").innerHTML = `<button class="btn" id="yTekrar">Tekrar dene</button><button class="btn" id="yAyar">GitHub ayarları</button>`;
    $("yTekrar").onclick = load; $("yAyar").onclick = () => { $("yukleme").hidden = true; togglePane("pAyar"); };
  }
}
window.__ed = { v, H, op, kavsakBul, runOp, katalog, select: s => select(s), bildirimTest: L => { bildirimler = L; bildirimGoster(); }, get sel() { return sel; } }; // hata ayıklama için
if (narrow()) sheet("kapali");
if ("serviceWorker" in navigator && !YEREL) navigator.serviceWorker.register("sw.js").catch(() => { });
renderSide(); updateTop();
load();
