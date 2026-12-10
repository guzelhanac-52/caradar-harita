/* Caradar Harita Düzenleyici — ana uygulama */
import { Veri, TUR, clone, r6, hash, dist, brg } from "./veri.js";
import { Harita, KAYNAK, UYARI, uyariSvg, svgImg, nesneSvg, SEKIL, RENKLER } from "./harita.js";
import { Depo, YerelDepo } from "./github.js";
import * as op from "./islemler.js";
import { esc, signSvg, SGCOL, SGARR, sgArrow } from "./ikonlar.js";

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
let yuklu = { sha: null, base: new Map(), hashes: new Map(), turHash: "" }; // yüklenen sürüm
let mode = "gez", sel = null, draw = null, aramaTxt = "", turAcik = false;

/* ---------- küçük yardımcılar ---------- */
let toastT;
function toast(t, hata) { const el = $("toast"); el.textContent = t; el.className = "on" + (hata ? " hata" : ""); clearTimeout(toastT); toastT = setTimeout(() => el.className = "", hata ? 6000 : 2600); }
const trLow = s => String(s || "").toLocaleLowerCase("tr");
const fmtM = m => m < 1000 ? Math.round(m) + " m" : (m / 1000).toFixed(2).replace(".", ",") + " km";
function wayLen(w) { let L = 0; for (let i = 0; i < w.n.length - 1; i++) { const a = v.e.get(w.n[i]), b = v.e.get(w.n[i + 1]); if (a && b) L += dist(a.lat, a.lon, b.lat, b.lon); } return L; }
function turAd(w) { const T = TUR[w.tg.tur] || TUR.konut; return T.ad + (w.tg.bag ? " (bağlantı)" : ""); }
function wayTitle(w) { return w.tg.ad || w.tg.no || turAd(w); }
const swatch = tur => { const T = TUR[tur] || TUR.konut; return `<span class="renk" style="background:${T.renk};border-color:${T.kenar}"></span>`; };
const svgData = s => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s.includes("xmlns=") ? s : s.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" '));

/* ---------- seçim ---------- */
function syncState() {
  const st = H.st;
  st.selWays = new Set(sel && sel.k === "y" ? [sel.id] : []);
  st.selNode = sel && sel.k === "n" ? sel.id : null;
  st.selPoint = sel && (sel.k === "u" || sel.k === "l") ? sel.id : null;
  st.drawWay = draw ? draw.wayId : null;
  H.redraw();
}
function select(s, opt = {}) {
  if (s && !v.e.has(s.id)) s = null;
  const changed = JSON.stringify(s) !== JSON.stringify(sel);
  sel = s; if (changed) turAcik = !!opt.turAc;
  closeMenu(); syncState(); renderSide(); if (changed && narrow()) sheet(s ? "acik" : "kapali");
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
  if (sel.k === "n") {
    const pars = v.parents(sel.id);
    const ends = pars.filter(w => w.n[0] === sel.id || w.n[w.n.length - 1] === sel.id);
    L.push({ id: "bol", ad: "Böl", ic: "i-bol", key: "X", ok: op.canSplit(v, sel.id), ipucu: "Yolu bu noktada ikiye ayırır",
      run: () => { const m = edit("Yol bölündü", () => op.split(v, sel.id)); toast(`Yol bölündü (${(m || []).length} yeni parça)`); } });
    L.push({ id: "ayir", ad: "Ayır", ic: "i-ayir", key: "D", ok: op.canDisconnect(v, sel.id), ipucu: "Kavşaktaki ortak noktayı koparır",
      run: () => { edit("Kavşak ayrıldı", () => op.disconnect(v, sel.id)); toast("Kavşak ayrıldı. Noktaları sürükleyerek uzaklaştırabilirsin."); } });
    L.push({ id: "birles", ad: "Birleştir", ic: "i-birlestir", key: "C", ok: pars.length === 2 && ends.length === 2 && op.canJoin(v, pars[0].id, pars[1].id), ipucu: "Bu noktada uç uca gelen iki yolu tek yol yapar",
      run: () => { const a = pars[0].id; edit("Yollar birleştirildi", () => op.join(v, a, pars[1].id)); select({ k: "y", id: a }); } });
    L.push({ id: "sil", ad: "Sil", ic: "i-sil", key: "Del", ok: true, run: () => { edit("Nokta silindi", () => op.deleteNode(v, sel.id)); select(null); } });
  } else if (sel.k === "y") {
    const w = v.e.get(sel.id);
    const shared = w ? w.n.some(n => (v.par.get(n) || []).length > 1) : false;
    L.push({ id: "ters", ad: "Ters çevir", ic: "i-ters", key: "V", ok: true, ipucu: "Yolun yönünü çevirir (tek yön de döner)", run: () => edit("Yol ters çevrildi", () => op.reverseWay(v, sel.id)) });
    L.push({ id: "ayir", ad: "Kavşaklardan ayır", ic: "i-ayir", key: "D", ok: shared, ipucu: "Yolu bağlı olduğu bütün yollardan koparır",
      run: () => { const c = edit("Yol ayrıldı", () => op.disconnectWay(v, sel.id)); toast(`${c} kavşaktan ayrıldı`); } });
    L.push({ id: "sil", ad: "Sil", ic: "i-sil", key: "Del", ok: true, run: () => { edit("Yol silindi", () => op.deleteWay(v, sel.id)); select(null); } });
  } else {
    L.push({ id: "sil", ad: "Sil", ic: "i-sil", key: "Del", ok: true, run: () => { edit(sel.k === "u" ? "Uyarı silindi" : sel.k === "o" ? "Nesne silindi" : "Tabela silindi", () => v.remove(sel.id)); select(null); } });
  }
  return L;
}
function runOp(id) { const o = ops().find(o => o.id === id); if (!o) return; if (!o.ok) { toast(o.ad + " burada yapılamaz"); return; } if (H.z < 16 && sel && (sel.k === "n" || sel.k === "y") && o.id !== "sil") { toast("Önce yakınlaştır"); return; } o.run(); }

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
  mode = m;
  $("mCizgi").classList.toggle("on", m === "cizgi"); $("mUyari").classList.toggle("on", m === "uyari"); $("mTabela").classList.toggle("on", m === "tabela"); $("mNesne").classList.toggle("on", m === "nesne");
  H.el.classList.toggle("ciz", m !== "gez");
  $("cizBar").hidden = m === "gez";
  $("cizBitir").hidden = m !== "cizgi";
  $("cizTxt").textContent = m === "cizgi" ? "Yolun ilk noktasını koy (var olan yola tıklarsan bağlanır)" : m === "uyari" ? "Uyarının yerine tıkla" : m === "tabela" ? "Tabelanın yerine tıkla" : m === "nesne" ? "Nesnenin yerine tıkla" : "";
  if (m !== "gez") { select(null); if (H.z < 16) toast("Eklemek için önce yakınlaştır"); }
  H.st.preview = null; H.st.snap = null; H.st.cursorDot = null; H.redraw();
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
  if (draw.nodes.length === 2 && !draw.wayId) { const id = v.newId(); v.put({ id, k: "y", n: draw.nodes.slice(), tg: { tur: "konut" } }); draw.wayId = id; }
  else if (draw.wayId) { const w = clone(v.e.get(draw.wayId)); w.n.push(nid); v.put(w); }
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
  if (d.wayId && v.e.has(d.wayId)) { v.mergeLast(d.steps, "Yol çizildi"); setMode("gez"); select({ k: "y", id: d.wayId }, { turAc: true }); toast("Yol eklendi. Soldan türünü ve bilgilerini seç."); }
  else { for (let i = 0; i < d.steps; i++) v.undo(); v.redoS.length = 0; syncState(); }
}
function placePoint(k, x, y) {
  if (H.z < 15) { toast("Eklemek için yakınlaştır"); return; }
  const l = H.ll(x, y), id = v.newId();
  const e = k === "u" ? { id, k: "u", t: "kaza", lat: r6(l.lat), lon: r6(l.lon) } : { id, k: "l", lat: r6(l.lat), lon: r6(l.lon), c: "b", r: [{ t: "", a: "u" }] };
  // en yakın yolun yönünü öner
  const yon = roadBearing(l.lat, l.lon); if (yon != null) e.yon = yon;
  edit(k === "u" ? "Uyarı eklendi" : "Tabela eklendi", () => v.put(e));
  setMode("gez"); select({ k, id }, { turAc: k === "u" });
  if (k === "l") setTimeout(() => { const i = document.querySelector(".tsatir input"); i && i.focus(); }, 50);
}
/* ---------- nesneler (kendi türlerin) ---------- */
function placeObject(x, y) {
  if (H.z < 15) { toast("Eklemek için yakınlaştır"); return; }
  const l = H.ll(x, y);
  const put = tid => {
    const id = v.newId();
    edit("Nesne eklendi", () => v.put({ id, k: "o", t: tid, lat: r6(l.lat), lon: r6(l.lon) }));
    store.set("sonTur", tid); setMode("gez"); select({ k: "o", id });
  };
  const types = v.types();
  if (!types.length) { openTypeEditor(null, put); return; }
  const last = store.get("sonTur", null);
  put(types.some(t => t.id === last) ? last : types[0].id);
}
const typeImg = t => `<img alt="" src="${svgData(nesneSvg(t))}">`;
function sideObject(o) {
  const t = v.e.get(o.t);
  return head(t ? t.ad : "Nesne", `<img class="ikon" alt="" src="${svgData(nesneSvg(t))}">`) + `<div class="yan-ic">
    <h3>Tür</h3>
    <div class="turler">${v.types().map(tt => `<button data-nt="${tt.id}" class="${tt.id === o.t ? "sec" : ""}">${typeImg(tt)}${esc(tt.ad)}</button>`).join("")}</div>
    <div class="satir"><button class="btn" data-act="yenitur">+ Yeni tür</button>${t ? `<button class="btn" data-act="turduzenle">"${esc(t.ad)}" türünü düzenle</button>` : ""}</div>
    <label class="alan">Not<input type="text" data-k="not" value="${esc(o.not || "")}" placeholder="isteğe bağlı"></label>
    ${opsHtml()}
    <div class="kunye">Sürükleyerek taşı. ${o.lat.toFixed(6)}, ${o.lon.toFixed(6)} · #${o.id}</div>
  </div>`;
}
// Nesne türü oluştur / düzenle. bitince(tid) yeni tür kaydedilince çağrılır.
function openTypeEditor(t, bitince) {
  const st = t ? { ad: t.ad, sekil: t.sekil || "daire", renk: t.renk || RENKLER[0], yazi: t.yazi || "", resim: t.resim || "" } : { ad: "", sekil: "daire", renk: RENKLER[0], yazi: "", resim: "" };
  const kullanan = t ? [...v.e.values()].filter(e => e.k === "o" && e.t === t.id).length : 0;
  modal(`<div class="yan-bas"><h2>${t ? "Nesne türünü düzenle" : "Yeni nesne türü"}</h2><button class="kapat" id="ntKapat"><svg><use href="#i-kapat"/></svg></button></div><div class="ic">
    <div class="tur-on"><img id="ntOn" alt=""></div>
    <label class="alan">Adı<input type="text" id="ntAd" placeholder="ör. Çöp kovası" value="${esc(st.ad)}"></label>
    <div class="alan">Şekil<div class="seg" id="ntSekil">${Object.entries(SEKIL).map(([k, a]) => `<button data-s="${k}">${a}</button>`).join("")}</div></div>
    <div class="alan">Renk<div class="renkler yuvarlak" id="ntRenk">${RENKLER.map(r => `<button data-r="${r}" style="background:${r}" title="${r}"></button>`).join("")}</div></div>
    <label class="alan">Simgedeki yazı (en çok 3 harf ya da bir emoji)<input type="text" id="ntYazi" maxlength="6" value="${esc(st.yazi)}" placeholder="ör. Ç ya da 🗑"></label>
    <div class="alan">Ya da kendi resmin<div class="satir" style="margin-top:4px"><label class="btn">Resim seç<input type="file" accept="image/*" id="ntDosya" hidden></label><button class="btn" id="ntResimSil">Resmi kaldır</button></div></div>
    <p class="not">Bu tür haritayla birlikte kaydedilir. "Caradar'a aktar" ile Caradar'a gider; görünüp görünmeyeceğini Caradar'da seçersin.</p>
    ${kullanan ? `<p class="not">Haritada bu türden ${kullanan} nesne var.</p>` : ""}
    <div class="satir"><button class="btn pri" id="ntKaydet">Kaydet</button><button class="btn" id="ntIptal">Vazgeç</button>${t ? `<button class="btn kirmizi" id="ntSil">Türü sil</button>` : ""}</div></div>`);
  const upd = () => {
    $("ntOn").src = svgData(nesneSvg(st));
    for (const b of $("ntSekil").children) b.classList.toggle("sec", b.dataset.s === st.sekil);
    for (const b of $("ntRenk").children) b.classList.toggle("sec", b.dataset.r === st.renk);
    $("ntResimSil").disabled = !st.resim;
  };
  upd();
  $("ntSekil").onclick = e => { const b = e.target.closest("[data-s]"); if (b) { st.sekil = b.dataset.s; st.resim = ""; upd(); } };
  $("ntRenk").onclick = e => { const b = e.target.closest("[data-r]"); if (b) { st.renk = b.dataset.r; st.resim = ""; upd(); } };
  $("ntYazi").oninput = () => { st.yazi = [...$("ntYazi").value.trim()].slice(0, 3).join(""); upd(); };
  $("ntResimSil").onclick = () => { st.resim = ""; upd(); };
  $("ntDosya").onchange = () => {
    const f = $("ntDosya").files[0]; if (!f) return;
    const img = new Image(); img.onload = () => {
      const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d");
      const k = Math.min(64 / img.width, 64 / img.height), w = img.width * k, h = img.height * k;
      x.drawImage(img, (64 - w) / 2, (64 - h) / 2, w, h); st.resim = c.toDataURL("image/png"); URL.revokeObjectURL(img.src); upd();
    };
    img.onerror = () => toast("Resim açılamadı", true);
    img.src = URL.createObjectURL(f);
  };
  $("ntKapat").onclick = $("ntIptal").onclick = closeModal;
  $("ntKaydet").onclick = () => {
    st.ad = $("ntAd").value.trim(); if (!st.ad) { toast("Türe bir ad ver", true); $("ntAd").focus(); return; }
    const e = Object.assign({ id: t ? t.id : v.newId(), k: "t" }, st); if (!e.resim) delete e.resim; if (!e.yazi) delete e.yazi;
    edit(t ? "Nesne türü değişti" : "Nesne türü eklendi", () => v.put(e));
    closeModal(); H.redraw(); renderSide(); if (!t && bitince) bitince(e.id);
  };
  if (t) $("ntSil").onclick = () => {
    if (!confirm(kullanan ? `"${t.ad}" türü ve haritadaki ${kullanan} nesnesi silinsin mi?` : `"${t.ad}" türü silinsin mi?`)) return;
    edit("Nesne türü silindi", () => { for (const e of [...v.e.values()]) if (e.k === "o" && e.t === t.id) v.remove(e.id); v.remove(t.id); });
    closeModal(); select(null);
  };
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
    if (g && (g.type === "node" || g.type === "point")) endDrag(true);
    const [a, b] = [...ptrs.values()];
    pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: H.z, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; g = null; return;
  }
  if (ptrs.size > 2) return;
  const touch = e.pointerType !== "mouse";
  const t = H.hit(p.x, p.y, { tol: touch ? 16 : 7, anyVertex: mode === "cizgi" });
  if (e.button === 2) { if (mode === "gez") { clickSelect(t); if (sel) openMenu(p.x, p.y); } return; }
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
    else if (mode === "gez" && H.z >= 15 && t && t.k === "point" && (!g.touch || (sel && sel.id === t.id))) { v.begin("Taşındı"); g.type = "point"; g.id = t.id; select({ k: v.e.get(t.id).k, id: t.id }); }
    else { g.type = "pan"; H.el.classList.add("pan"); H.panBy(p.x - g.x0, p.y - g.y0); return; }
  }
  if (g.type === "pan") H.panBy(dx, dy);
  else if (g.type === "node") dragNode(p);
  else if (g.type === "point") { const l = H.ll(p.x, p.y); v.movePoint(g.id, l.lat, l.lon); H.redraw(); }
});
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
  if (gg.type === "node") {
    const s = H.st.snap; H.st.snap = null;
    if (!cancel && s && s.k === "vertex" && v.e.has(s.id)) { op.mergeNodes(v, gg.id, s.id); gg.label = "Noktalar birleştirildi"; v.tx.label = gg.label; v.commit(); select({ k: "n", id: s.id }); toast("Kavşak oluşturuldu"); return; }
    if (!cancel && s && s.k === "way" && v.e.has(s.id)) { op.addNodeToSegment(v, s.id, s.i, gg.id); v.tx.label = "Yola bağlandı"; v.commit(); select({ k: "n", id: gg.id }); toast("Yola bağlandı (kavşak)"); return; }
    v.tx && (v.tx.label = gg.label); v.commit(); if (gg.label === "Nokta eklendi") select({ k: "n", id: gg.id }); else renderSide(); H.redraw();
  } else if (gg.type === "point") { v.commit(); renderSide(); }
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
  if (mode === "uyari") { placePoint("u", p.x, p.y); return; }
  if (mode === "tabela") { placePoint("l", p.x, p.y); return; }
  if (mode === "nesne") { placeObject(p.x, p.y); return; }
  if (dbl) {
    if (t && t.k === "way" && H.z >= 16) { const id = edit("Nokta eklendi", () => op.insertOnSegment(v, t.id, t.i, r6(t.lat), r6(t.lon))); select({ k: "n", id }); return; }
    if (!t) { H.zoomAt(Math.round(H.z) + 1, p.x, p.y); return; }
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
  if (k === "Escape") { closeMenu(); if (mode !== "gez") { draw ? finishDraw() : setMode("gez"); } else select(null); return; }
  if (k === "Enter" && draw) { finishDraw(); return; }
  if ((k === "Backspace" || k === "Delete") && draw) { e.preventDefault(); undoStep(); return; }
  if (k === "Delete" || k === "Backspace") { e.preventDefault(); runOp("sil"); return; }
  const lk = k.toLowerCase();
  if (k === "2") setMode(mode === "cizgi" ? "gez" : "cizgi");
  else if (k === "3") setMode(mode === "uyari" ? "gez" : "uyari");
  else if (k === "4") setMode(mode === "tabela" ? "gez" : "tabela");
  else if (k === "5") setMode(mode === "nesne" ? "gez" : "nesne");
  else if (lk === "x") runOp("bol");
  else if (lk === "d") runOp("ayir");
  else if (lk === "c") runOp("birles");
  else if (lk === "v") runOp("ters");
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
function renderSide() {
  const el = $("yanIc"); const a = document.activeElement; const keep = a && el.contains(a) && a.dataset.k ? a.dataset.k : null;
  validateSel();
  if (!sel) el.innerHTML = sideSearch();
  else if (sel.k === "y") el.innerHTML = sideWay(v.e.get(sel.id));
  else if (sel.k === "n") el.innerHTML = sideNode(v.e.get(sel.id));
  else if (sel.k === "u") el.innerHTML = sideAlert(v.e.get(sel.id));
  else if (sel.k === "l") el.innerHTML = sideSign(v.e.get(sel.id));
  else if (sel.k === "o") el.innerHTML = sideObject(v.e.get(sel.id));
  bindSide(el);
  if (keep) { const i = el.querySelector(`[data-k="${keep}"]`); if (i && i.type !== "button") i.focus(); }
  $("merkez").classList.toggle("yanacik", !!sel && narrow());
}
const head = (title, icon) => `<div class="yan-bas">${icon || ""}<h2>${esc(title)}</h2><button class="kapat" data-act="kapat" title="Kapat (Esc)"><svg><use href="#i-kapat"/></svg></button></div>`;
const opsHtml = () => `<h3>İşlemler</h3><div class="islem">${ops().map(o => `<button class="btn ${o.id === "sil" ? "kirmizi" : ""}" data-op="${o.id}" ${o.ok ? "" : "disabled"} title="${esc(o.ipucu || "")} (${o.key})"><svg><use href="#${o.ic}"/></svg>${o.ad}</button>`).join("")}</div>`;

function sideSearch() {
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
  return `<div class="ara"><svg><use href="#i-ara"/></svg><input type="text" id="araInp" placeholder="Yol adı ya da koordinat ara" value="${esc(aramaTxt)}" autocomplete="off"></div>${res || `<div class="bos">
    <h3>Ankara yol haritası</h3>
    <ul>
      <li>Düzenlemek için bir yola, noktaya, uyarıya ya da tabelaya tıkla.</li>
      <li>Üstteki <b>Yol çiz</b>, <b>Uyarı</b>, <b>Tabela</b> ile yeni ekle.</li>
      <li>Değişiklikler önce bu cihazda saklanır; <b>Kaydet</b> GitHub'daki depoya yazar.</li>
    </ul>
    <p>${v.e.size ? `${countKind("y").toLocaleString("tr")} yol · ${countKind("u").toLocaleString("tr")} uyarı · ${countKind("l").toLocaleString("tr")} tabela` : ""}</p></div>`}`;
}
let kindCount = null;
function countKind(k) { if (!kindCount) { kindCount = { n: 0, y: 0, u: 0, l: 0 }; for (const e of v.e.values()) kindCount[e.k]++; } return kindCount[k]; }

function sideWay(w) {
  const T = TUR[w.tg.tur] || TUR.konut, tg = w.tg;
  const turList = turAcik ? `<div class="turler">${Object.entries(TUR).reverse().map(([k, t]) => `<button data-tur="${k}" class="${k === tg.tur ? "sec" : ""}">${swatch(k)}${esc(t.ad)}</button>`).join("")}</div>
    <label class="cb"><input type="checkbox" data-k="bag" ${tg.bag ? "checked" : ""}> Bağlantı (kavşak kolu / rampa)</label>` : "";
  const hizlar = [20, 30, 50, 70, 82, 90, 110, 120, 140];
  const tags = Object.entries(tg).map(([k, val]) => `${k}=${val}`).join("\n");
  return head(wayTitle(w)) + `<div class="yan-ic">
    <button class="onayar" data-act="tur">${swatch(tg.tur)}<b>${esc(turAd(w))}</b><small>${turAcik ? "Kapat" : "Türü değiştir"}</small></button>
    ${turList}
    <label class="alan">Ad<input type="text" data-k="ad" value="${esc(tg.ad || "")}" placeholder="ör. Atatürk Bulvarı"></label>
    <label class="alan">Yol numarası<input type="text" data-k="no" value="${esc(tg.no || "")}" placeholder="ör. O-20, D200"></label>
    <div class="alan">Şerit sayısı (bir yön için değil, toplam)<div class="adim"><button data-adim="serit,-1">−</button><input type="number" min="1" max="12" data-k="serit" value="${tg.serit || ""}" placeholder="?"><button data-adim="serit,1">+</button></div></div>
    <div class="alan">Hız sınırı (km/s)<div class="adim"><button data-adim="hiz,-10">−</button><input type="number" min="5" max="160" step="5" data-k="hiz" value="${tg.hiz || ""}" placeholder="?"><button data-adim="hiz,10">+</button></div>
      <div class="hizlar">${hizlar.map(h => `<button data-hiz="${h}" class="${tg.hiz === h ? "sec" : ""}">${h}</button>`).join("")}<button data-hiz="">Sil</button></div></div>
    <div class="alan">Genişlik (metre)<div class="adim"><button data-adim="gen,-0.5">−</button><input type="number" min="1" max="80" step="0.5" data-k="gen" value="${tg.gen || ""}" placeholder="?"><button data-adim="gen,0.5">+</button></div></div>
    <div class="alan">Tek yön<div class="seg">${[["", "Hayır"], ["1", "Evet →"], ["-1", "Ters ←"]].map(([val, ad]) => `<button data-tek="${val}" class="${String(tg.tek || "") === val ? "sec" : ""}">${ad}</button>`).join("")}</div></div>
    <div class="cbs">
      <label class="cb"><input type="checkbox" data-k="donel" ${tg.donel ? "checked" : ""}> Dönel kavşak</label>
      <label class="cb"><input type="checkbox" data-k="kopru" ${tg.kopru ? "checked" : ""}> Köprü</label>
      <label class="cb"><input type="checkbox" data-k="tunel" ${tg.tunel ? "checked" : ""}> Tünel</label>
    </div>
    ${opsHtml()}
    <h3>Tüm bilgiler (anahtar=değer)</h3>
    <textarea rows="${Math.min(10, Object.keys(tg).length + 1)}" data-act="etiket" spellcheck="false">${esc(tags)}</textarea>
    <div class="kunye">${fmtM(wayLen(w))} · ${w.n.length} nokta · #${w.id}</div>
  </div>`;
}
function sideNode(n) {
  const pars = v.parents(n.id);
  return head(pars.length > 1 ? "Kavşak noktası" : "Yol noktası") + `<div class="yan-ic">
    <p class="not">${pars.length > 1 ? `${pars.length} yol bu noktayı paylaşıyor. Sürükleyince hepsi birlikte gelir.` : "Sürükleyerek taşı. Başka bir yolun üzerine bırakırsan kavşak olur."}</p>
    <h3>Bağlı yollar</h3>
    <ul class="sonuc">${pars.map(w => `<li data-sec="${w.id}">${swatch(w.tg.tur)}<span>${esc(wayTitle(w))}</span><small>${w.n[0] === n.id || w.n[w.n.length - 1] === n.id ? "uç" : "ara"}</small></li>`).join("")}</ul>
    ${opsHtml()}
    <div class="kunye">${n.lat.toFixed(6)}, ${n.lon.toFixed(6)} · #${n.id}</div>
  </div>`;
}
function yonHtml(p) {
  return `<div class="alan">Yön (derece, kuzey=0)<div class="adim"><button data-yon="-15">⟲</button><input type="number" min="0" max="359" data-k="yon" value="${p.yon ?? ""}" placeholder="Her iki yön"><button data-yon="15">⟳</button></div></div>
    <div class="satir"><button class="btn" data-yolyon="0">Yolun yönüne çevir</button><button class="btn" data-yolyon="1">Ters yöne çevir</button><button class="btn" data-yonsil>Yönsüz</button></div>`;
}
function sideAlert(u) {
  const ty = UYARI[u.t] || UYARI.kaza;
  const grid = turAcik || !UYARI[u.t] ? `<div class="turler">${Object.entries(UYARI).map(([k, t]) => `<button data-ut="${k}" class="${k === u.t ? "sec" : ""}"><img alt="" src="${svgData(uyariSvg({ t: k }))}">${esc(t.ad)}</button>`).join("")}</div>` : "";
  return head(ty.ad, `<img class="ikon" alt="" src="${svgData(uyariSvg(u))}">`) + `<div class="yan-ic">
    <button class="onayar" data-act="tur"><img alt="" width="24" height="24" src="${svgData(uyariSvg(u))}"><b>${esc(ty.ad)}</b><small>${turAcik ? "Kapat" : "Türü değiştir"}</small></button>
    ${grid}
    ${ty.lim ? `<div class="alan">Hız sınırı (km/s)<div class="adim"><button data-padim="hiz,-10">−</button><input type="number" data-k="hiz" value="${u.hiz || ""}" placeholder="?"><button data-padim="hiz,10">+</button></div><div class="hizlar">${[30, 50, 70, 82, 90, 110, 120].map(h => `<button data-phiz="${h}" class="${u.hiz === h ? "sec" : ""}">${h}</button>`).join("")}</div></div>` : ""}
    ${yonHtml(u)}
    <label class="alan">Not<input type="text" data-k="not" value="${esc(u.not || "")}" placeholder="isteğe bağlı"></label>
    ${opsHtml()}
    <div class="kunye">Sürükleyerek taşı. ${u.lat.toFixed(6)}, ${u.lon.toFixed(6)} · #${u.id}</div>
  </div>`;
}
const ARR = ["ul", "u", "ur", "l", "r"];
const arrSvg = a => `<svg viewBox="-12 -12 24 24">${sgArrow(a, 0, 0, 20, "currentColor").replace('fill="currentColor"', 'fill="currentColor"')}</svg>`;
function sideSign(l) {
  const rows = l.r && l.r.length ? l.r : [{ t: "", a: "u" }];
  return head("Yön tabelası") + `<div class="yan-ic">
    <div class="tabela-on">${signSvg(l, 200)}</div>
    <div class="alan">Renk<div class="renkler">${["b", "g", "w", "k"].map(c => `<button data-renk="${c}" class="${l.c === c ? "sec" : ""}" style="background:${SGCOL[c].bg};color:${SGCOL[c].fg}" title="${esc(SGCOL[c].ad)}">${{ b: "Mavi", g: "Yeşil", w: "Beyaz", k: "Kahve" }[c]}</button>`).join("")}</div></div>
    <div class="alan">Satırlar (yer adı + ok)</div>
    ${rows.map((r, i) => `<div class="tsatir"><input type="text" data-satir="${i}" value="${esc(r.t || "")}" placeholder="ör. Kızılay"><div class="oklar">${ARR.map(a => `<button data-ok="${i},${a}" class="${(r.a || "u") === a ? "sec" : ""}" title="${esc(SGARR[a].ad)}">${arrSvg(a)}</button>`).join("")}</div><button class="tsil" data-satirsil="${i}" title="Satırı sil"><svg><use href="#i-kapat"/></svg></button></div>`).join("")}
    <div class="satir"><button class="btn" data-act="satirekle" ${rows.length >= 6 ? "disabled" : ""}>+ Satır ekle</button></div>
    ${yonHtml(l)}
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
    const b = e.target.closest("button, li[data-sec], li[data-git]"); if (!b) return;
    const d = b.dataset;
    if (d.act === "kapat") return select(null);
    if (d.act === "tur") { turAcik = !turAcik; return renderSide(); }
    if (d.sec) { const w = v.e.get(+d.sec); if (!w) return; const araydi = !sel; select({ k: "y", id: w.id }); if (araydi) zoomTo(w); return; }
    if (d.git) { const [a, c] = d.git.split(",").map(Number); H.setCenter(a, c, 18); return; }
    if (d.op) return runOp(d.op);
    const e0 = sel && v.e.get(sel.id); if (!e0) return;
    if (d.nt) { setPoint(e0.id, { t: +d.nt }, "Nesne türü değişti"); store.set("sonTur", +d.nt); return; }
    if (d.act === "yenitur") { openTypeEditor(null, tid => { setPoint(e0.id, { t: tid }, "Nesne türü değişti"); store.set("sonTur", tid); }); return; }
    if (d.act === "turduzenle") { openTypeEditor(v.e.get(e0.t)); return; }
    if (d.tur) { const nw = clone(e0); nw.tg.tur = d.tur; edit("Yol türü değişti", () => v.put(nw)); turAcik = false; return renderSide(); }
    if (d.adim) { const [k, s] = d.adim.split(","); const cur = e0.tg[k] || (k === "hiz" ? 50 : k === "serit" ? 1 : 6); let nv = Math.round((cur + +s) * 10) / 10; if (nv <= 0) nv = null; setTag(e0.id, k, nv); return; }
    if (d.hiz != null) { setTag(e0.id, "hiz", d.hiz ? +d.hiz : null); return; }
    if (d.tek != null) { setTag(e0.id, "tek", d.tek ? +d.tek : null); return; }
    if (d.ut) { const patch = { t: d.ut }; if (!UYARI[d.ut].lim) patch.hiz = null; setPoint(e0.id, patch, "Uyarı türü değişti"); turAcik = false; return renderSide(); }
    if (d.padim) { const [k, s] = d.padim.split(","); let nv = (e0[k] || 50) + +s; if (nv <= 0) nv = null; setPoint(e0.id, { [k]: nv }, "Hız sınırı değişti"); return; }
    if (d.phiz) { setPoint(e0.id, { hiz: +d.phiz }, "Hız sınırı değişti"); return; }
    if (d.yon) { setPoint(e0.id, { yon: (((e0.yon ?? 0) + +d.yon) % 360 + 360) % 360 }, "Yön değişti"); return; }
    if (d.yolyon != null) { const y = roadBearing(e0.lat, e0.lon, d.yolyon === "1"); if (y == null) toast("Yakında yol bulunamadı (haritayı yakınlaştır)"); else setPoint(e0.id, { yon: y }, "Yön değişti"); return; }
    if ("yonsil" in d) { setPoint(e0.id, { yon: null }, "Yön kaldırıldı"); return; }
    if (d.renk) { setPoint(e0.id, { c: d.renk }, "Tabela rengi değişti"); return; }
    if (d.ok) { const [i, a] = d.ok.split(","); const r = signRows(e0); r[+i].a = a; setPoint(e0.id, { r }, "Tabela oku değişti"); return; }
    if (d.satirsil != null) { const r = signRows(e0); r.splice(+d.satirsil, 1); if (!r.length) r.push({ t: "", a: "u" }); setPoint(e0.id, { r }, "Tabela satırı silindi"); return; }
    if (d.act === "satirekle") { const r = signRows(e0); r.push({ t: "", a: "u" }); setPoint(e0.id, { r }, "Tabela satırı eklendi"); setTimeout(() => { const ins = document.querySelectorAll(".tsatir input"); ins[ins.length - 1]?.focus(); }, 30); return; }
  };
  el.onchange = e => {
    const t = e.target; const e0 = sel && v.e.get(sel.id); if (!e0) return;
    if (t.dataset.satir != null) { const r = signRows(e0); r[+t.dataset.satir].t = t.value.trim(); setPoint(e0.id, { r }, "Tabela yazısı değişti"); return; }
    if (t.dataset.act === "etiket") return applyTagText(e0, t.value);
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
  el.onkeydown = e => { if (e.key === "Enter" && e.target.tagName === "INPUT") { e.target.blur(); } };
}
const signRows = l => (l.r && l.r.length ? l.r : [{ t: "", a: "u" }]).map(r => Object.assign({}, r));
function applyTagText(w, txt) {
  const tg = {};
  for (const line of txt.split("\n")) {
    const i = line.indexOf("="); if (i < 1) continue;
    const k = line.slice(0, i).trim(), raw = line.slice(i + 1).trim(); if (!k || raw === "") continue;
    tg[k] = /^-?\d+(\.\d+)?$/.test(raw) && k !== "ad" && k !== "no" ? +raw : raw;
  }
  if (!tg.tur) tg.tur = w.tg.tur || "konut";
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
}
for (const b of document.querySelectorAll("#kontrol [data-pane]")) b.onclick = () => togglePane(b.dataset.pane);
for (const b of document.querySelectorAll("[data-kapat]")) b.onclick = () => togglePane(null);
$("cZin").onclick = () => H.zoomAt(Math.round(H.z) + 1, H.w / 2, H.h / 2);
$("cZout").onclick = () => H.zoomAt(Math.round(H.z) - 1, H.w / 2, H.h / 2);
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
const GOSTER = { yol: "Yollar", servis: "Servis yolları", uyari: "Uyarılar", isik: "Trafik ışıkları", tabela: "Yön tabelaları", nesne: "Nesneler", ad: "Yol adları", tel: "Tel kafes (W)" };
function renderGoster() { $("gosterListe").innerHTML = Object.entries(GOSTER).map(([k, a]) => `<li><label><input type="checkbox" data-g="${k}" ${H.goster[k] ? "checked" : ""}>${a}</label></li>`).join(""); }
renderGoster();
$("gosterListe").onchange = e => { H.goster[e.target.dataset.g] = e.target.checked; store.set("goster", H.goster); H.redraw(); };
function veriBilgi() { kindCount = null; $("veriBilgi").innerHTML = `${countKind("y").toLocaleString("tr")} yol, ${countKind("n").toLocaleString("tr")} nokta, ${countKind("u").toLocaleString("tr")} uyarı, ${countKind("l").toLocaleString("tr")} tabela.<br>Depo: ${esc(depo.yol)} (${esc(cfg.branch)}), sürüm ${esc((yuklu.sha || "").slice(0, 7))}.`; }
$("bYenile").onclick = async () => { if (v.changes().toplam && !confirm("Kaydedilmemiş değişiklikler bu cihazda taslak olarak saklı; yeniden yüklemeden sonra geri yüklemen istenecek. Devam?")) return; await saveDraft(); location.reload(); };

// GitHub ayarları
function fillCfg() { $("gOwner").value = cfg.owner; $("gRepo").value = cfg.repo; $("gHedef").value = cfg.hedef; $("gToken").value = cfg.token; $("gDurum").textContent = cfg.token ? "Anahtar kayıtlı." : "Anahtar yok: harita okunur ama kaydedilemez."; }
function readCfg() { return Object.assign({}, cfg, { owner: $("gOwner").value.trim(), repo: $("gRepo").value.trim(), hedef: $("gHedef").value.trim() || "caradar", token: $("gToken").value.trim() }); }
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
const clean = e => { const o = clone(e); delete o.x; delete o.y; return o; };

/* ---------- üst çubuk ---------- */
$("mCizgi").onclick = () => setMode(mode === "cizgi" ? "gez" : "cizgi");
$("mUyari").onclick = () => setMode(mode === "uyari" ? "gez" : "uyari");
$("mTabela").onclick = () => setMode(mode === "tabela" ? "gez" : "tabela");
$("mNesne").onclick = () => setMode(mode === "nesne" ? "gez" : "nesne");
$("cizBitir").onclick = () => finishDraw();
$("cizIptal").onclick = () => { if (draw) { const s = draw.steps; draw = null; for (let i = 0; i < s; i++) v.undo(); v.redoS.length = 0; } setMode("gez"); };
$("bGeri").onclick = doUndo; $("bIleri").onclick = doRedo;
$("bKaydet").onclick = () => openSave();
$("bAktar").onclick = () => openAktar();
$("yakin").onclick = () => H.zoomAt(16, H.w / 2, H.h / 2);

function updateTop() {
  const c = v.changes().toplam;
  $("sayac").textContent = c; $("bKaydet").classList.toggle("var", c > 0); $("bKaydet").classList.toggle("cok", c > 50);
  const u = v.undoS[v.undoS.length - 1], r = v.redoS[v.redoS.length - 1];
  $("bGeri").disabled = !u && !(draw && draw.steps); $("bIleri").disabled = !r;
  $("bGeri").title = u ? `Geri al: ${u.label} (Ctrl+Z)` : "Geri al (Ctrl+Z)"; $("bIleri").title = r ? `Yinele: ${r.label} (Ctrl+Shift+Z)` : "Yinele";
  document.title = (c ? `(${c}) ` : "") + "Caradar Harita";
}
function onView() {
  $("yakin").hidden = H.z >= 16;
  // ölçek çubuğu
  const mpp = H.mPerPx(); const target = 100 * mpp; const p = Math.pow(10, Math.floor(Math.log10(target))); const n = [1, 2, 5, 10].map(k => k * p).filter(x => x <= target).pop() || p;
  $("olcekCubuk").style.width = (n / mpp) + "px"; $("olcekTxt").textContent = n >= 1000 ? n / 1000 + " km" : n + " m";
  const c = H.center(); store.set("view", { lat: c.lat, lon: c.lon, z: H.z });
}
H.onView = onView;
v.onChange = () => { kindCount = null; validateSel(); updateTop(); if (!draw) renderSide(); H.redraw(); saveDraftSoon(); };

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
function openSave() {
  if (draw) finishDraw();
  const ch = v.changes();
  if (!ch.toplam) { toast("Kaydedilecek değişiklik yok"); return; }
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
    const turlar = v.typesJson(), turHash = hash(JSON.stringify(turlar));
    if (!files.size && turHash === yuklu.turHash) { durum("Dosyalarda fark yok."); v.resetBase(); await saveDraft(); closeModal(); return; }
    const meta = Object.assign({}, v.meta, { nesneTurleri: turlar, karolar: [...ser.keys()].sort(), guncelleme: new Date().toISOString().replace(/\.\d+Z$/, "Z") });
    files.set(`${P}/meta.json`, JSON.stringify(meta, null, 1) + "\n");
    durum(`${files.size} dosya yazılıyor…`);
    const r = await depo.yaz(files, yuklu.base, mesaj, (a, b) => durum(`Yükleniyor ${a}/${b}…`));
    for (const [p, s] of r.shas) { if (s) yuklu.base.set(p, s); else yuklu.base.delete(p); }
    yuklu.hashes = newHashes; yuklu.sha = r.sha; yuklu.turHash = turHash; v.meta = meta;
    v.resetBase(); await idb.del("taslak").catch(() => { });
    closeModal(); toast(`Kaydedildi ✔ (${files.size - 1} karo). Caradar\'a göndermek için "Caradar\'a aktar".`);
  } catch (e) {
    console.error(e); delete m.dataset.kilit; durum(e.message); $("sIptal").disabled = false; $("sTamam").disabled = false;
    if (e.conflict) { $("sTamam").textContent = "Yeniden yükle"; $("sTamam").onclick = async () => { await saveDraft(); location.reload(); }; }
  }
}
/* ---------- Caradar'a aktar ---------- */
function openAktar() {
  if (draw) finishDraw();
  if (YEREL) { toast("Yerel modda aktarılmaz", true); return; }
  if (!cfg.token) { toast("Aktarmak için GitHub anahtarı gerekli", true); togglePane("pAyar"); return; }
  const ch = v.changes().toplam;
  if (ch) { toast(`Önce ${ch} değişikliği Kaydet; Caradar'a yalnız kaydedilmiş harita gider.`, true); return; }
  const son = store.get("sonAktarim", null);
  modal(`<div class="yan-bas"><h2>Caradar'a aktar</h2><button class="kapat" id="aKapat"><svg><use href="#i-kapat"/></svg></button></div><div class="ic">
    <p>Kaydedilmiş harita <b>${esc(cfg.owner)}/${esc(cfg.hedef)}</b> deposuna (<b>${esc(cfg.path)}/</b> klasörü) gönderilecek. Caradar bundan sonra bu haritayı kullanır.</p>
    <p class="not">${son ? `Son aktarım: ${new Date(son.zaman).toLocaleString("tr-TR")}` : "Daha önce aktarılmadı."}</p>
    <div class="satir"><button class="btn pri" id="aTamam">Aktar</button><button class="btn" id="aIptal">Vazgeç</button></div>
    <p class="not" id="aDurum"></p></div>`);
  $("aKapat").onclick = $("aIptal").onclick = closeModal;
  $("aTamam").onclick = doAktar;
}
async function doAktar() {
  const m = $("modal"); m.dataset.kilit = 1; $("aTamam").disabled = true; $("aIptal").disabled = true;
  const durum = t => { const el = $("aDurum"); if (el) el.textContent = t; };
  try {
    durum("Hazırlanıyor…"); await new Promise(r => setTimeout(r, 30));
    const ser = v.serializeAll(), P = cfg.path.replace(/\/$/, ""), files = new Map();
    for (const [k, txt] of ser) files.set(`${P}/karo/${k}.json`, txt);
    files.set(`${P}/meta.json`, JSON.stringify(Object.assign({}, v.meta, { nesneTurleri: v.typesJson(), karolar: [...ser.keys()].sort() }), null, 1) + "\n");
    durum("Caradar deposu karşılaştırılıyor…");
    const hedef = new Depo(Object.assign({}, cfg, { repo: cfg.hedef }));
    const r = await hedef.aktar(files, `Harita aktarıldı (${cfg.repo} @${(yuklu.sha || "").slice(0, 7)})`, (a, b) => durum(`Gönderiliyor ${a}/${b}…`));
    store.set("sonAktarim", { zaman: Date.now(), sha: yuklu.sha });
    closeModal(); toast(r.ayni ? "Caradar'daki harita zaten aynı." : `Caradar'a aktarıldı ✔ (${r.yazilan} dosya)`);
  } catch (e) { console.error(e); delete m.dataset.kilit; durum(e.message); $("aTamam").disabled = false; $("aIptal").disabled = false; }
}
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
    v.meta = meta; v.loadTypes(meta.nesneTurleri);
    const keys = meta.karolar.filter(k => agac.has(`${P}/karo/${k}.json`));
    let done = 0, i = 0; const texts = new Map();
    const work = async () => { while (i < keys.length) { const k = keys[i++]; texts.set(k, await depo.dosya(son.sha, `${P}/karo/${k}.json`)); done++; bar(done / keys.length * 0.8); txt(`Harita yükleniyor ${done}/${keys.length}`); } };
    await Promise.all(Array.from({ length: 6 }, work));
    txt("Hazırlanıyor…"); await new Promise(r => setTimeout(r, 20));
    for (const k of keys) v.loadTile(JSON.parse(texts.get(k)));
    v.finishLoad(); bar(0.9);
    await new Promise(r => setTimeout(r, 20));
    // karoların şimdiki hali (kaydette yalnız değişenler yazılsın)
    for (const [k, s] of v.serializeAll()) yuklu.hashes.set(k, hash(s));
    yuklu.sha = son.sha; yuklu.base = agac; yuklu.turHash = hash(JSON.stringify(v.typesJson())); bar(1);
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
window.__ed = { v, H, op, get sel() { return sel; } }; // hata ayıklama için
if (narrow()) sheet("kapali");
if ("serviceWorker" in navigator && !YEREL) navigator.serviceWorker.register("sw.js").catch(() => { });
renderSide(); updateTop();
load();
