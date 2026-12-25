/* Harita görünümü: arka plan (uydu) + yollar + uyarılar/tabelalar, tuval (canvas) üzerinde. */
/* ÖNEMLİ: Caradar da haritayı bu dosyayla çizer (tek harita). Caradar her karo için Harita'nın çizim
   yöntemlerini (drawFg ve içindekiler) kendi tuvaliyle çağırır: fg, dpr, w, h, z, cx, cy, v, st, goster, bina.
   Bu alanların adını değiştirme; yeni çizim eklerken bunlar dışında bir şeye (DOM, uygulama) dayanma. */
import { TUR, mx, my, latOf, lonOf, D2R } from "./veri.js";
import { IC, signMini, radarIcon, avgIcon, limIcon } from "./ikonlar.js";
import { NESNE, yerSvg, nesneListesi, kategoriListesi } from "./nesneler.js";
import { ALAN, alanRenk } from "./alanlar.js";

const EARTH = 40075016.686;
const quad = (z, x, y) => { let q = ""; for (let i = z; i > 0; i--) { const m = 1 << (i - 1); q += ((x & m) ? 1 : 0) + ((y & m) ? 2 : 0); } return q; };
// hız sınırı renkleri (editörde "Hız renkleri"): [renk, yazı]. Listede olmayan değerler "diger", yazılmamışlar "yok".
export const HIZ_RENK = {
  20: ["#00e5ff", "20"], 30: ["#2979ff", "30"], 50: ["#00a844", "50"], 70: ["#b2ff59", "70"], 82: ["#ffee00", "82"], 90: ["#ff9800", "90"],
  110: ["#ff3d00", "110"], 120: ["#a30000", "120"], 130: ["#ff4fd8", "130"], 140: ["#7b1fa2", "140"], diger: ["#8d5a3b", "Diğer"], yok: ["#a7adb3", "Yazılmamış"]
};
export const KAYNAK = {
  esri: { ad: "Esri Dünya Uydu Görüntüsü", max: 19, url: (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}?blankTile=false`, telif: "Görüntü © Esri, Maxar, Earthstar Geographics" },
  bing: { ad: "Bing Uydu Görüntüsü", max: 19, url: (z, x, y) => `https://ecn.t${(x + y) % 4}.tiles.virtualearth.net/tiles/a${quad(z, x, y)}.jpeg?g=14000&n=z`, telif: "Görüntü © Microsoft (Bing)" },
  esriYol: { ad: "Esri Sokak Haritası (uydu değil)", max: 19, url: (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/${z}/${y}/${x}?blankTile=false`, telif: "Harita © Esri" },
  yok: { ad: "Arka plan yok", max: 0, url: null, telif: "" }
};

// Uyarı türleri (Caradar ile aynı anahtarlar). Yeni tür eklerken: ad, ses (sesli uyarıda söylenen ad), menzil (kaç metreden uyarsın),
// kamera (1 = kamera/radar: iki kez söylenir), lim (1 = hız sınırı girilir) ve ikonlar.js'te IC[anahtar] simgesi.
// Bu tablo kaydederken meta.json → "uyariTurleri" olarak gider; Caradar tanımadığı türü oradan öğrenir (kod değişmeden görür ve söyler).
export const UYARI = {
  radar: { ad: "EDS sabit radar", ses: "radar", menzil: 900, kamera: 1, lim: 1 }, seyyar: { ad: "Sık kurulan seyyar radar noktası", ses: "seyyar radar", menzil: 900, kamera: 1, lim: 1 },
  edsRed: { ad: "Kırmızı ışık ihlal kamerası", ses: "kırmızı ışık ihlal sistemi", menzil: 500, kamera: 1 },
  avgA: { ad: "Ortalama hız başlangıcı", ses: "ortalama hız denetimi", menzil: 900, kamera: 1, lim: 1 }, avgB: { ad: "Ortalama hız sonu", ses: "ortalama hız denetimi sonu", menzil: 600 },
  polis: { ad: "Polis kontrol noktası", ses: "polis kontrol noktası", menzil: 900, kamera: 1 }, pts: { ad: "Plaka takip sistemi", ses: "plaka takip sistemi", menzil: 500, kamera: 1 },
  kasis: { ad: "Kasis", ses: "kasis", menzil: 200 }, bariyer: { ad: "Bariyer", ses: "bariyer", menzil: 300 }, cukur: { ad: "Çukur", ses: "çukur", menzil: 200 },
  viraj: { ad: "Tehlikeli viraj", ses: "tehlikeli viraj", menzil: 400 }, okul: { ad: "Okul geçidi", ses: "okul geçidi", menzil: 450, lim: 1 },
  yaya: { ad: "Yaya geçidi", ses: "yaya geçidi", menzil: 200 }, kaza: { ad: "Tehlike / dikkat", ses: "tehlike", menzil: 600 }, kazab: { ad: "Sık kaza bölgesi", ses: "sık kaza yapılan bölge", menzil: 600 },
  isik: { ad: "Trafik ışığı", ses: "trafik ışığı", menzil: 200 }, isikU: { ad: "Kırmızı ışık uyarısı", ses: "kırmızı ışık", menzil: 200 }, hizsin: { ad: "Hız sınırı levhası", ses: "hız sınırı", menzil: 200, lim: 1 }
};
// Caradar için tür kataloğu (meta.json'a yazılır): uyarılar simgeleriyle, yol ve alan türleri renkleriyle
export const katalog = () => ({
  uyariTurleri: Object.entries(UYARI).map(([id, t]) => Object.assign({ id }, t, { svg: uyariSvg({ t: id }) })),
  yolTurleri: Object.entries(TUR).map(([id, t]) => Object.assign({ id }, t)),
  alanTurleri: Object.entries(ALAN).map(([id, t]) => Object.assign({ id }, t)),
  nesneTurleri: nesneListesi(),
  nesneKategorileri: kategoriListesi()
});
export function uyariSvg(u) {
  if (u.t === "radar" || u.t === "seyyar") return u.hiz && u.t === "radar" ? radarIcon(u.hiz) : IC[u.t];
  if (u.t === "avgA" || u.t === "avgB") return avgIcon(u.hiz || null, u.t === "avgB");
  if (u.t === "hizsin") return limIcon(u.hiz || "?");
  if (u.t === "kazab") return IC.kaza;
  return IC[u.t] || IC.kaza;
}

// Nesne simgesi: şekil + renk + kısa yazı (türler js/nesneler.js içinde)
export function nesneSvg(t) {
  if (!t) return '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="16" fill="#999" stroke="#fff" stroke-width="3"/><text x="20" y="26" font-size="16" font-weight="700" font-family="Arial" text-anchor="middle" fill="#fff">?</text></svg>';
  if (t.resim) return `<svg viewBox="0 0 40 40"><image href="${t.resim}" x="0" y="0" width="40" height="40" preserveAspectRatio="xMidYMid meet"/></svg>`;
  const r = t.renk || "#1d5bb8", sk = 'stroke="#fff" stroke-width="3" stroke-linejoin="round"';
  const sh = { daire: `<circle cx="20" cy="20" r="17" fill="${r}" ${sk}/>`, kare: `<rect x="3" y="3" width="34" height="34" rx="6" fill="${r}" ${sk}/>`,
    elmas: `<path d="M20 2 38 20 20 38 2 20z" fill="${r}" ${sk}/>`, ucgen: `<path d="M20 3 38 35H2z" fill="${r}" ${sk}/>` }[t.sekil] || "";
  const y = String(t.yazi || "").slice(0, 3), big = [...y].length <= 1;
  const ty = t.sekil === "ucgen" ? 30 : big ? 27 : 25;
  return `<svg viewBox="0 0 40 40">${sh}<text x="20" y="${ty}" font-size="${big ? 19 : 13}" font-weight="700" font-family="Arial,Helvetica,sans-serif" text-anchor="middle" fill="#fff">${y.replace(/[&<>]/g, "")}</text></svg>`;
}

const imgCache = new Map();
export function svgImg(svg, onload) {
  let im = imgCache.get(svg);
  if (!im) {
    im = new Image();
    const s = svg.includes("xmlns=") ? svg : svg.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ');
    im.onload = () => { im.ok = true; onload && onload(); };
    im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s);
    imgCache.set(svg, im);
  }
  return im.ok ? im : null;
}

export class Harita {
  constructor(el, v) {
    this.el = el; this.v = v;
    this.bg = document.createElement("canvas"); this.bg.className = "bg";
    this.fg = document.createElement("canvas"); this.fg.className = "fg";
    el.append(this.bg, this.fg);
    this.cx = mx(32.8541); this.cy = my(39.9208); this.z = 15;
    this.src = "esri"; this.off = { e: 0, n: 0 }; this.opak = 1; this.parlak = 1;
    this.tiles = new Map();
    this.bina = new Map(); // bina karosu -> [{ m: [[x, y] merkatör], b: kutu }] (yakınken yüklenir)
    this.st = {}; // uygulamanın çizim durumu (seçim, üzerinde, çizim, yakalama…)
    this.goster = { yol: true, icyol: true, uyari: true, tabela: true, isik: true, nesne: true, alan: true, ad: true, tel: false };
    this.onView = () => { };
    this.resize(); new ResizeObserver(() => this.resize()).observe(el);
  }
  get scale() { return 256 * Math.pow(2, this.z); }
  resize() {
    const r = this.el.getBoundingClientRect(); this.w = r.width; this.h = r.height; this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    for (const c of [this.bg, this.fg]) { c.width = Math.round(this.w * this.dpr); c.height = Math.round(this.h * this.dpr); c.style.width = this.w + "px"; c.style.height = this.h + "px"; }
    this.redraw();
  }
  sx(x) { return (x - this.cx) * this.scale + this.w / 2; }
  sy(y) { return (y - this.cy) * this.scale + this.h / 2; }
  wx(px) { return (px - this.w / 2) / this.scale + this.cx; }
  wy(py) { return (py - this.h / 2) / this.scale + this.cy; }
  ll(px, py) { return { lat: latOf(this.wy(py)), lon: lonOf(this.wx(px)) }; }
  center() { return { lat: latOf(this.cy), lon: lonOf(this.cx) }; }
  setCenter(lat, lon, z) { this.cx = mx(lon); this.cy = my(lat); if (z != null) this.z = z; this.redraw(); this.onView(); }
  zoomAt(z, px, py) {
    z = Math.max(9, Math.min(22, z));
    const x = this.wx(px), y = this.wy(py); this.z = z;
    this.cx = x - (px - this.w / 2) / this.scale; this.cy = y - (py - this.h / 2) / this.scale;
    this.redraw(); this.onView();
  }
  panBy(dx, dy) { this.cx -= dx / this.scale; this.cy -= dy / this.scale; this.redraw(); this.onView(); }
  mPerPx() { return EARTH * Math.cos(latOf(this.cy) * D2R) / this.scale; }
  redraw() { if (this.raf) return; this.raf = requestAnimationFrame(() => { this.raf = 0; this.drawBg(); this.drawFg(); }); }

  /* ---------- arka plan ---------- */
  tile(url) {
    let t = this.tiles.get(url);
    if (!t) {
      t = new Image(); t.decoding = "async";
      t.onload = () => { t.ok = true; this.redraw(); }; t.onerror = () => { t.bad = true; this.redraw(); };
      t.src = url; this.tiles.set(url, t);
      if (this.tiles.size > 700) { const k = this.tiles.keys().next().value; this.tiles.delete(k); }
    } else { this.tiles.delete(url); this.tiles.set(url, t); }
    return t;
  }
  drawBg() {
    const c = this.bg.getContext("2d"), d = this.dpr; c.setTransform(d, 0, 0, d, 0, 0);
    c.fillStyle = "#3a3f44"; c.fillRect(0, 0, this.w, this.h);
    if (this.onizleme) { c.fillStyle = ONZ.zemin; c.fillRect(0, 0, this.w, this.h); this.bg.style.opacity = 1; this.bg.style.filter = ""; return; }
    this.bg.style.opacity = this.opak; this.bg.style.filter = this.parlak === 1 ? "" : `brightness(${this.parlak})`;
    const S = KAYNAK[this.src]; if (!S || !S.url) return;
    const tz = Math.max(1, Math.min(S.max, Math.round(this.z))), n = 1 << tz, s = this.scale, ts = s / n;
    const k = EARTH * Math.cos(latOf(this.cy) * D2R);
    const ox = this.off.e / k, oy = -this.off.n / k; // kaydırma (metre -> dünya birimi)
    const x0 = Math.floor((this.wx(0) - ox) * n), x1 = Math.floor((this.wx(this.w) - ox) * n);
    const y0 = Math.max(0, Math.floor((this.wy(0) - oy) * n)), y1 = Math.min(n - 1, Math.floor((this.wy(this.h) - oy) * n));
    c.imageSmoothingQuality = "high";
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      const px = this.sx(tx / n + ox), py = this.sy(ty / n + oy);
      const im = this.tile(S.url(tz, ((tx % n) + n) % n, ty));
      if (im.ok) { c.drawImage(im, px, py, ts + 0.5, ts + 0.5); continue; }
      // yüklenene kadar (ya da o yakınlıkta fotoğraf yoksa) üst seviyedeki karoyu büyüterek göster
      let yok = !!im.bad;
      for (let up = 1; up <= 5 && tz - up >= 1; up++) {
        const pz = tz - up, f = 1 << up, ptx = Math.floor(tx / f), pty = Math.floor(ty / f);
        const pu = S.url(pz, ((ptx % (n / f)) + n / f) % (n / f), pty); const p = yok ? this.tile(pu) : this.tiles.get(pu); yok = yok && !!p.bad;
        if (p && p.ok) { const sw = 256 / f; c.drawImage(p, (tx - ptx * f) * sw, (ty - pty * f) * sw, sw, sw, px, py, ts + 0.5, ts + 0.5); break; }
      }
    }
  }

  /* ---------- veri ---------- */
  widthF() { const z = this.z; return z >= 19 ? 1.6 : z >= 18 ? 1.3 : z >= 17 ? 1 : z >= 16 ? 0.75 : z >= 15 ? 0.55 : z >= 14 ? 0.42 : 0.32; }
  visibleWays() {
    const m = 40 / this.scale;
    const ws = this.v.waysIn(this.wx(0) - m, this.wy(0) - m, this.wx(this.w) + m, this.wy(this.h) + m);
    const out = []; const z = this.z;
    for (const w of ws) {
      const T = TUR[w.tg.tur] || TUR.sokak;
      if (z < T.min && !this.st.selWays?.has(w.id)) continue;
      if ((w.tg.tur === "icyol" || w.tg.tur === "ozelicyol" || w.tg.tur === "otoparkyolu") && this.goster.icyol === false) continue;
      out.push(w);
    }
    return out;
  }
  wayPath(w, p) {
    const s = this.scale, hx = this.w / 2 - this.cx * s, hy = this.h / 2 - this.cy * s;
    let lx = 1e9, ly = 1e9, first = true;
    for (let i = 0; i < w.n.length; i++) {
      const n = this.v.e.get(w.n[i]); if (!n) continue;
      const x = n.x * s + hx, y = n.y * s + hy;
      if (first) { p.moveTo(x, y); first = false; lx = x; ly = y; continue; }
      if (i < w.n.length - 1 && Math.abs(x - lx) + Math.abs(y - ly) < 1.2) continue;
      p.lineTo(x, y); lx = x; ly = y;
    }
  }
  // hız sınırına göre renklendirme (yalnız editörde; this.hizMod açıksa). Yaya ve toprak yol, sınırı yazılmadıysa kendi renginde kalır.
  hizAnahtar(w) { const h = w.tg.hiz; if (h != null) return HIZ_RENK[h] ? String(h) : "diger"; return w.tg.tur === "yaya" || w.tg.tur === "toprak" ? null : "yok"; }
  drawFg() {
    const c = this.fg.getContext("2d"), d = this.dpr; c.setTransform(d, 0, 0, d, 0, 0);
    c.clearRect(0, 0, this.w, this.h);
    const st = this.st, z = this.z, f = this.widthF();
    c.lineCap = "round"; c.lineJoin = "round";
    const ways = this.goster.yol ? this.visibleWays() : [];
    this._vis = ways;
    this._alanVis = this.drawAlanlar(c);
    if (this.goster.alan !== false && z >= 15) this.drawBina(c);
    // türe göre gruplanmış yollar
    const groups = new Map();
    for (const w of ways) { const izin = w.tg.izin && w.tg.tur === "ozelicyol", key = (w.tg.tur || "sokak") + (w.tg.bag ? "|b" : "") + (w.tg.kopru ? "|k" : "") + (w.tg.tunel ? "|t" : "") + (izin ? "|i" : "") + (this.hizMod ? "|h" + this.hizAnahtar(w) : ""); let g = groups.get(key); if (!g) groups.set(key, g = { tur: w.tg.tur, bag: w.tg.bag, kopru: w.tg.kopru, tunel: w.tg.tunel, izin, hk: this.hizMod ? this.hizAnahtar(w) : null, p: new Path2D(), ws: [] }); this.wayPath(w, g.p); g.ws.push(w); }
    const order = [...groups.values()].sort((a, b) => ((TUR[a.tur] || TUR.sokak).sira + (a.kopru ? 20 : 0)) - ((TUR[b.tur] || TUR.sokak).sira + (b.kopru ? 20 : 0)));
    // seçili / üzerindeki yolun parıltısı
    const halo = (id, col, extra) => { const w = this.v.e.get(id); if (!w || w.k !== "y") return; const p = new Path2D(); this.wayPath(w, p); const T = TUR[w.tg.tur] || TUR.sokak; c.strokeStyle = col; c.lineWidth = (this.goster.tel ? 2 : this.onizleme ? Math.max(2, (genM(w) + 2 * ONZ.kaldirim) / this.mPerPx()) : T.gen * f * (w.tg.bag ? 0.7 : 1) + 3) + extra; c.stroke(p); };
    if (st.hoverWay && !st.selWays?.has(st.hoverWay)) halo(st.hoverWay, "rgba(255,200,120,.55)", 8);
    for (const id of st.selWays || []) halo(id, "rgba(246,99,79,.9)", 10);
    if (this.hizMod) {
      const S = this.hizSec, acik = g => !S || !S.size || S.has(g.hk), R = g => g.hk ? HIZ_RENK[g.hk][0] : (TUR[g.tur] || TUR.sokak).renk;
      const gen = g => (TUR[g.tur] || TUR.sokak).gen * f * (g.bag ? 0.7 : 1), kes = g => { const T = TUR[g.tur] || TUR.sokak; return T.kesik ? T.kesik.map(x => x * Math.max(0.6, f)) : []; };
      c.globalAlpha = 0.35; c.strokeStyle = "#ddd"; for (const g of order) if (!acik(g)) { c.lineWidth = Math.max(1, gen(g) * 0.35); c.stroke(g.p); } // süzülenler ince ve soluk
      c.globalAlpha = 1; const L = order.filter(acik);
      for (const g of L) { c.lineWidth = gen(g) + (z >= 16 ? 3 : 2) + (g.kopru ? 1 : 0); c.strokeStyle = "#1a1a1a"; c.setLineDash(g.tunel ? [6, 4] : []); c.stroke(g.p); }
      for (const g of L) { c.lineWidth = gen(g); c.strokeStyle = R(g); c.globalAlpha = g.tunel ? 0.6 : 1; c.setLineDash(kes(g)); c.stroke(g.p); }
      c.globalAlpha = 1; c.setLineDash([]);
    } else if (this.onizleme && !this.goster.tel) {
      this.drawOnizleme(c, ways);
    } else if (this.goster.tel) {
      c.lineWidth = 1; c.strokeStyle = "#fff"; for (const g of order) c.stroke(g.p);
    } else {
      for (const g of order) { const T = TUR[g.tur] || TUR.sokak; c.lineWidth = T.gen * f * (g.bag ? 0.7 : 1) + (T.kesik ? 1.5 : z >= 16 ? 3 : 2) + (g.kopru ? 2 : 0); c.strokeStyle = g.kopru ? "#000" : g.izin ? "#2f9e44" : T.kenar; c.setLineDash(g.tunel ? [6, 4] : []); c.stroke(g.p); }
      c.setLineDash([]);
      for (const g of order) { const T = TUR[g.tur] || TUR.sokak; c.lineWidth = T.gen * f * (g.bag ? 0.7 : 1); c.strokeStyle = T.renk; c.globalAlpha = g.tunel ? 0.6 : 1; c.setLineDash(T.kesik ? T.kesik.map(x => x * Math.max(0.6, f)) : []); c.stroke(g.p); }
      c.globalAlpha = 1; c.setLineDash([]);
      this.drawKavsak(c, f);
    }
    if (z >= 16.5) this.drawOneway(c, ways);  // önizlemede beyaz
    if (this.goster.ad && z >= 16) this.drawLabels(c, ways);
    // köşe noktaları
    if (z >= 16) this.drawVertices(c, ways);
    this.drawPoints(c);
    this.drawOverlay(c);
  }
  /* ---------- zemin alanları (park, su, orman…): yolların altında ---------- */
  drawAlanlar(c) {
    if (this.z < 11 || this.goster.alan === false) return [];
    const x0 = this.wx(0), y0 = this.wy(0), x1 = this.wx(this.w), y1 = this.wy(this.h), min = (this.z < 13 ? 6 : 3) / this.scale, sec = this.st.selAlan;
    const L = [];
    for (const id of this.v.alanlar) {
      const a = this.v.e.get(id), b = a.b;
      if (b[2] < x0 || b[0] > x1 || b[3] < y0 || b[1] > y1) continue;
      if (b[2] - b[0] < min && b[3] - b[1] < min && id !== sec) continue;
      L.push(a);
    }
    const buy = a => (a.b[2] - a.b[0]) * (a.b[3] - a.b[1]);
    L.sort((p, q) => (ALAN[p.t]?.sira || 0) - (ALAN[q.t]?.sira || 0) || (p.t < q.t ? -1 : p.t > q.t ? 1 : 0) || buy(q) - buy(p));
    // her alanın yolu bir kez kurulur (yerel birim: merkatör × 1e6, haritanın sol üstüne göre; float hassasiyeti için)
    // aynı türdekiler tek yolda birleştirilip tek seferde boyanır
    const s = this.scale, hx = this.w / 2 - this.cx * s, hy = this.h / 2 - this.cy * s;
    const O = this.v.alanO || (this.v.alanO = [L[0]?.m[0][0] || 0, L[0]?.m[0][1] || 0]);
    c.save(); c.globalAlpha = this.onizleme ? 0.9 : (this.alanOpak ?? 0.5);
    const d = this.dpr; c.setTransform(d * s / 1e6, 0, 0, d * s / 1e6, d * (O[0] * s + hx), d * (O[1] * s + hy));
    let tur = null, P = null;
    const boya = () => { if (P) { c.fillStyle = alanRenk(this.v, tur); c.fill(P); } };
    for (const a of L) {
      if (a.t === "kavsak") continue; // kavşak alanı yollarla birlikte çizilir (drawKavsak)
      if (!a.yol || a.yolO !== O) { const q = new Path2D(); a.m.forEach(([x, y], i) => i ? q.lineTo((x - O[0]) * 1e6, (y - O[1]) * 1e6) : q.moveTo((x - O[0]) * 1e6, (y - O[1]) * 1e6)); q.closePath(); a.yol = q; a.yolO = O; }
      if (a.t !== tur) { boya(); tur = a.t; P = new Path2D(); }
      P.addPath(a.yol);
    }
    boya();
    c.restore();
    // otoparkın çizgisi: uyduda da seçilsin
    if (this.z >= 15) {
      c.save(); c.lineJoin = "round"; c.beginPath();
      for (const a of L) if (a.t === "otopark" && a.id !== sec) { a.m.forEach(([x, y], i) => i ? c.lineTo(this.sx(x), this.sy(y)) : c.moveTo(this.sx(x), this.sy(y))); c.closePath(); }
      if (!this.onizleme) { c.lineWidth = 4; c.strokeStyle = "rgba(255,255,255,.8)"; c.stroke(); }
      c.lineWidth = 2; c.strokeStyle = "#1d5bb8"; c.stroke(); c.restore();
    }
    return L;
  }
  /* ---------- binalar: yakınken, alanların üstünde yolların altında; şimdilik yalnız görünüş ---------- */
  drawBina(c) {
    const x0 = this.wx(0), y0 = this.wy(0), x1 = this.wx(this.w), y1 = this.wy(this.h);
    const P = new Path2D(); let n = 0;
    for (const L of this.bina.values()) for (const a of L) {
      const b = a.b; if (b[2] < x0 || b[0] > x1 || b[3] < y0 || b[1] > y1) continue;
      a.m.forEach(([x, y], i) => i ? P.lineTo(this.sx(x), this.sy(y)) : P.moveTo(this.sx(x), this.sy(y))); P.closePath(); n++;
    }
    if (!n) return;
    c.save(); c.globalAlpha = this.onizleme ? 0.95 : Math.max(0.6, this.alanOpak ?? 0.5);
    c.fillStyle = "#d9d0c9"; c.fill(P); c.lineWidth = 0.8; c.strokeStyle = "#a89a8f"; c.stroke(P); c.restore();
  }
  /* ---------- kavşak alanı: köşeleri kavşak noktaları olan çokgen, en büyük yolun renginde dolu ---------- */
  kavsakTur(a) {
    let T = null;
    for (const id of a.n || []) for (const w of this.v.parents(id)) { const t = TUR[w.tg.tur] || TUR.sokak; if (!w.tg.bag && (!T || t.sira > T.sira)) T = t; }
    return T || TUR.sokak;
  }
  drawKavsak(c, f) {
    for (const a of this._alanVis || []) {
      if (a.t !== "kavsak") continue;
      const T = this.kavsakTur(a), P = new Path2D();
      a.m.forEach(([x, y], i) => i ? P.lineTo(this.sx(x), this.sy(y)) : P.moveTo(this.sx(x), this.sy(y))); P.closePath();
      c.fillStyle = T.renk; c.fill(P);
      c.lineWidth = T.gen * f; c.strokeStyle = T.renk; c.stroke(P); // kenardaki yolların içini de aynı renge boya
    }
  }
  /* ---------- önizleme: gerçek genişlikte yol + şerit çizgileri ---------- */
  drawOnizleme(c, ways) {
    const ppm = 1 / this.mPerPx(); // metre başına piksel
    const s = this.scale, hx = this.w / 2 - this.cx * s, hy = this.h / 2 - this.cy * s;
    const W = new Map(); for (const w of ways) W.set(w.id, genM(w));
    const katman = [ways.filter(w => !w.tg.kopru), ways.filter(w => w.tg.kopru)];
    for (const L of katman) {
      if (!L.length) continue;
      // 1) kaldırım (yolun iki yanı), 2) asfalt — hepsi önce kaldırım sonra asfalt: kavşaklar kendiliğinden birleşir
      for (const geç of [0, 1]) for (const w of L) {
        const t = w.tg.tur, sade = t === "yaya" || t === "toprak";
        if (geç === 0 && sade) continue;
        const p = new Path2D(); this.wayPath(w, p);
        const g = W.get(w.id) + (geç === 0 ? 2 * ONZ.kaldirim : 0), T = TUR[t] || TUR.sokak, enAz = T.gen * this.widthF() * 0.6;
        c.lineWidth = Math.max(enAz + (geç === 0 ? 2 : 0), g * ppm);
        c.strokeStyle = geç === 0 ? ONZ.kaldirimRenk : (ONZ.asfalt[t] || ONZ.asfalt.x);
        c.globalAlpha = w.tg.tunel ? 0.45 : 1; c.stroke(p);
      }
      c.globalAlpha = 1;
      // 3) şerit çizgileri (yeterince yakınken)
      if (ONZ.serit * ppm < 7) continue;
      const kes = new Map(); // kavşakta çizgileri ne kadar kısaltalım (px)
      const kesim = nid => { let k = kes.get(nid); if (k == null) { let m = 0; for (const pw of this.v.parents(nid)) m = Math.max(m, W.get(pw.id) ?? genM(pw)); k = (m / 2 + ONZ.kaldirim) * ppm; kes.set(nid, k); } return k; };
      c.strokeStyle = "rgba(255,255,255,.85)"; c.lineWidth = Math.max(1, 0.15 * ppm);
      const kesik = [3 * ppm, 5 * ppm];
      for (const w of L) {
        const t = w.tg.tur; if (t === "yaya" || t === "toprak") continue;
        const n = seritSay(w), cift = !w.tg.tek; if (n < 2) continue;
        const G = W.get(w.id), lw = G / n, f = Math.ceil(n / 2);
        const orta = G / 2 - f * lw; // gidiş-geliş ayrımı (sağdan trafik)
        // ekran noktaları ve kavşak noktaları
        const P = [], J = [];
        for (const id of w.n) { const nd = this.v.e.get(id); if (!nd) continue; const x = nd.x * s + hx, y = nd.y * s + hy; const l = P[P.length - 1]; if (l && Math.abs(l[0] - x) + Math.abs(l[1] - y) < 0.5) continue; P.push([x, y]); J.push(this.v.parents(id).length > 1 ? kesim(id) : 0); }
        if (P.length < 2) continue;
        // kavşak noktalarında parçalara böl
        let a = 0;
        for (let i = 1; i < P.length; i++) {
          if (J[i] === 0 && i < P.length - 1) continue;
          const parca = kirp(P.slice(a, i + 1), J[a], J[i]); a = i;
          if (!parca) continue;
          for (let k = 1; k < n; k++) {
            const o = -G / 2 + k * lw, ortaMi = cift && Math.abs(o - orta) < lw / 4;
            c.setLineDash(ortaMi ? [] : kesik);
            const q = kaydir(parca, o * ppm); c.beginPath(); c.moveTo(q[0][0], q[0][1]); for (let j = 1; j < q.length; j++) c.lineTo(q[j][0], q[j][1]); c.stroke();
          }
        }
      }
      c.setLineDash([]);
    }
  }
  drawOneway(c, ways) {
    c.fillStyle = this.onizleme ? "rgba(255,255,255,.8)" : "rgba(40,40,40,.75)";
    for (const w of ways) {
      if (!w.tg.tek) continue; const rev = w.tg.tek === -1;
      let acc = 30;
      for (let i = 0; i < w.n.length - 1; i++) {
        const a = this.v.e.get(w.n[i]), b = this.v.e.get(w.n[i + 1]); if (!a || !b) continue;
        const ax = this.sx(a.x), ay = this.sy(a.y), bx = this.sx(b.x), by = this.sy(b.y), L = Math.hypot(bx - ax, by - ay);
        let t = acc; const ang = Math.atan2(by - ay, bx - ax) + (rev ? Math.PI : 0);
        while (t < L) { const x = ax + (bx - ax) * t / L, y = ay + (by - ay) * t / L;
          if (x > -20 && y > -20 && x < this.w + 20 && y < this.h + 20) { c.save(); c.translate(x, y); c.rotate(ang); c.beginPath(); c.moveTo(4, 0); c.lineTo(-3, -3); c.lineTo(-1.5, 0); c.lineTo(-3, 3); c.closePath(); c.fill(); c.restore(); }
          t += 70; }
        acc = t - L;
      }
    }
  }
  drawLabels(c, ways) {
    const boxes = []; let count = 0;
    c.font = "600 12px -apple-system, 'Segoe UI', Roboto, Arial, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
    const sorted = ways.filter(w => w.tg.ad).sort((a, b) => (TUR[b.tg.tur]?.sira || 0) - (TUR[a.tg.tur]?.sira || 0));
    for (const w of sorted) {
      if (count > 250) break;
      // en uzun ekrandaki parça
      let best = null, bl = 0;
      for (let i = 0; i < w.n.length - 1; i++) {
        const a = this.v.e.get(w.n[i]), b = this.v.e.get(w.n[i + 1]); if (!a || !b) continue;
        const ax = this.sx(a.x), ay = this.sy(a.y), bx = this.sx(b.x), by = this.sy(b.y), L = Math.hypot(bx - ax, by - ay);
        if (L > bl) { bl = L; best = [ax, ay, bx, by]; }
      }
      const tw = c.measureText(w.tg.ad).width;
      if (!best || bl < tw + 16) continue;
      const x = (best[0] + best[2]) / 2, y = (best[1] + best[3]) / 2;
      if (x < 0 || y < 0 || x > this.w || y > this.h) continue;
      let ang = Math.atan2(best[3] - best[1], best[2] - best[0]); if (ang > Math.PI / 2) ang -= Math.PI; if (ang < -Math.PI / 2) ang += Math.PI;
      const hw = Math.abs(Math.cos(ang)) * tw / 2 + 8, hh = Math.abs(Math.sin(ang)) * tw / 2 + 8;
      const box = [x - hw, y - hh, x + hw, y + hh];
      if (this.tamIcinde && (box[0] < 0 || box[1] < 0 || box[2] > this.w || box[3] > this.h)) continue; // Caradar karosu: kenarda kesilmesin
      if (boxes.some(b => b[0] < box[2] && b[2] > box[0] && b[1] < box[3] && b[3] > box[1])) continue;
      boxes.push(box); count++;
      c.save(); c.translate(x, y); c.rotate(ang);
      c.lineWidth = 3; c.strokeStyle = "rgba(255,255,255,.9)"; c.strokeText(w.tg.ad, 0, 0); c.fillStyle = "#222"; c.fillText(w.tg.ad, 0, 0);
      c.restore();
    }
  }
  // hangi köşe noktaları görünür ve sürüklenebilir
  vertexSet() {
    const st = this.st, z = this.z, out = new Map();
    const add = (id, kind) => { const n = this.v.e.get(id); if (n && !out.has(id)) out.set(id, kind); };
    const wayV = id => { const w = this.v.e.get(id); if (!w || w.k !== "y") return; w.n.forEach((n, i) => add(n, i === 0 || i === w.n.length - 1 ? "uc" : "ic")); };
    for (const id of st.selWays || []) wayV(id);
    if (st.hoverWay) wayV(st.hoverWay);
    if (st.selNode) { add(st.selNode, "sec"); for (const w of this.v.parents(st.selNode)) wayV(w.id); }
    if (st.drawWay) wayV(st.drawWay);
    if (z >= 17 && this._vis) for (const w of this._vis) for (const n of w.n) if (!out.has(n) && this.v.isJunction(n)) add(n, "kav");
    return out;
  }
  drawVertices(c, ways) {
    const vs = this.vertexSet(); this._vs = vs; const st = this.st;
    for (const [id, kind] of vs) {
      const n = this.v.e.get(id); const x = this.sx(n.x), y = this.sy(n.y);
      if (x < -10 || y < -10 || x > this.w + 10 || y > this.h + 10) continue;
      const junc = this.v.isJunction(id);
      // önizlemede yalnız seçili yolun noktaları
      if (this.onizleme && id !== st.selNode && id !== st.hoverNode && !this.v.parents(id).some(w => st.selWays?.has(w.id))) continue;
      if (id === st.selNode || id === st.hoverNode) { c.beginPath(); c.arc(x, y, 9, 0, 7); c.fillStyle = id === st.selNode ? "rgba(246,99,79,.9)" : "rgba(255,200,120,.7)"; c.fill(); }
      const r = junc ? 5 : kind === "uc" ? 4.5 : 3.6;
      c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = "#333"; c.fill();
      c.beginPath(); c.arc(x, y, r - 1.5, 0, 7); c.fillStyle = junc ? "#bbb" : "#fff"; c.fill();
      if (junc) { c.beginPath(); c.arc(x, y, 1.6, 0, 7); c.fillStyle = "#333"; c.fill(); }
    }
    // orta noktalar (seçili yol): tıkla ya da sürükle -> yeni nokta
    this._mids = [];
    for (const wid of st.selWays || []) {
      const w = this.v.e.get(wid); if (!w || w.k !== "y") continue;
      for (let i = 0; i < w.n.length - 1; i++) {
        const a = this.v.e.get(w.n[i]), b = this.v.e.get(w.n[i + 1]); if (!a || !b) continue;
        const ax = this.sx(a.x), ay = this.sy(a.y), bx = this.sx(b.x), by = this.sy(b.y);
        if (Math.hypot(bx - ax, by - ay) < 44) continue;
        const x = (ax + bx) / 2, y = (ay + by) / 2; if (x < 0 || y < 0 || x > this.w || y > this.h) continue;
        this._mids.push({ wid, i, x, y });
        c.save(); c.translate(x, y); c.rotate(Math.atan2(by - ay, bx - ax));
        c.beginPath(); c.moveTo(5, 0); c.lineTo(-3, -4.5); c.lineTo(-3, 4.5); c.closePath();
        c.fillStyle = st.hoverMid && st.hoverMid.wid === wid && st.hoverMid.i === i ? "#f6634f" : "#fff"; c.strokeStyle = "#333"; c.lineWidth = 1; c.fill(); c.stroke(); c.restore();
      }
    }
  }
  pointSvg(p) { return p.k === "u" ? uyariSvg(p) : p.k === "o" ? yerSvg(p) : signMini(p); }
  visiblePoints() {
    const z = this.z; if (z < 13) return [];
    const m = 30 / this.scale;
    return this.v.pointsIn(this.wx(0) - m, this.wy(0) - m, this.wx(this.w) + m, this.wy(this.h) + m).filter(p =>
      p.k === "u" ? this.goster.uyari && (p.t !== "isik" || (this.goster.isik && z >= 16)) && (z >= 14 || p.t === "radar") : p.k === "o" ? this.goster.nesne !== false && (z >= Math.min(NESNE[p.t]?.z ?? 16, 16) || p.id === this.st.selPoint) : this.goster.tabela);
  }
  drawPoints(c) {
    const st = this.st, z = this.z; let pts = this.visiblePoints();
    const sz = z >= 17 ? 30 : z >= 15 ? 24 : 18;
    // ışık + ihlal kamerası aynı noktadaysa tek tabela: ışık, kamera simgesiyle çizilir
    const kamera = new Map();
    for (const p of pts) if (p.t === "edsRed" && p.d != null) kamera.set(p.d, p);
    if (kamera.size) {
      const isikli = new Set(); for (const p of pts) if (p.t === "isik" && kamera.has(p.d)) isikli.add(p.d);
      pts = pts.filter(p => !(p.t === "edsRed" && isikli.has(p.d)));
    }
    this._pts = pts;
    // aynı noktadakiler yan yana
    const grp = new Map(), pos = new Map(); this._ppos = pos;
    for (const p of pts) { const k = p.d != null ? "d" + p.d : "p" + p.id; let a = grp.get(k); if (!a) grp.set(k, a = []); a.push(p); }
    for (const a of grp.values()) { a.sort((p, q) => p.id - q.id); a.forEach((p, i) => pos.set(p.id, [this.sx(p.x) + (i - (a.length - 1) / 2) * sz * 0.95, this.sy(p.y)])); }
    // ortalama hız: başlangıçtan bitişe yol boyunca boyalı şerit
    const esler = new Set();
    for (const p of pts) { if (p.t === "avgB" && p.a != null) esler.add(p); if (p.t === "avgA") for (const q of this.v.bitisler(p.id)) esler.add(q); }
    if (st.selPoint) { const sp = this.v.e.get(st.selPoint); if (sp && sp.t === "avgB" && sp.a != null) esler.add(sp); if (sp && sp.t === "avgA") for (const q of this.v.bitisler(sp.id)) esler.add(q); }
    c.save(); c.lineCap = "round"; c.lineJoin = "round";
    for (const b of esler) {
      const a = this.v.e.get(b.a); if (!a) continue;
      const yol = a.d != null && b.d != null && this.ortYol ? this.ortYol(a, b) : null;
      const sec = st.selPoint === a.id || st.selPoint === b.id;
      c.beginPath();
      if (yol && yol.length > 1) { yol.forEach((id, i) => { const n = this.v.e.get(id); if (!n) return; const x = this.sx(n.x), y = this.sy(n.y); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.setLineDash([]); c.lineWidth = Math.max(8, 14 * this.widthF()); c.strokeStyle = sec ? "rgba(40,110,255,.6)" : "rgba(40,110,255,.38)"; }
      else { const pa = pos.get(a.id) || [this.sx(a.x), this.sy(a.y)], pb = pos.get(b.id) || [this.sx(b.x), this.sy(b.y)]; c.moveTo(pa[0], pa[1]); c.lineTo(pb[0], pb[1]); c.setLineDash([8, 6]); c.lineWidth = 3; c.strokeStyle = "rgba(220,60,40,.9)"; }
      c.stroke();
    }
    c.restore();
    for (const p of pts) {
      const [x, y] = pos.get(p.id);
      const kol = p.k === "l" && p.h != null ? this.v.e.get(p.h) : null;
      if ((p.yon != null || kol) && z >= 15) { // yön konisi (kollu tabelada kolun yönü)
        const a = kol ? Math.atan2(kol.y - p.y, kol.x - p.x) : (p.yon - 90) * D2R; c.beginPath(); c.moveTo(x, y); c.arc(x, y, sz * 1.6, a - 0.45, a + 0.45); c.closePath();
        c.fillStyle = p.id === st.selPoint ? "rgba(246,99,79,.55)" : "rgba(30,120,255,.45)"; c.fill();
      }
    }
    for (const p of pts) {
      const [x, y] = pos.get(p.id);
      if (p.id === st.selPoint || p.id === st.hoverPoint) { c.beginPath(); c.arc(x, y, sz * 0.72, 0, 7); c.fillStyle = p.id === st.selPoint ? "rgba(246,99,79,.9)" : "rgba(255,200,120,.75)"; c.fill(); }
      const kp = p.t === "isik" && p.d != null ? kamera.get(p.d) : null;
      const im = svgImg(this.pointSvg(kp || (st.oto && st.oto.id === p.id ? Object.assign({}, p, { uc: st.oto.uc }) : p)), () => this.redraw());
      const s2 = p.k === "o" ? Math.max(22, sz * 0.8) : sz;
      if (im) c.drawImage(im, x - s2 / 2, y - s2 / 2, s2, s2);
      else { c.beginPath(); c.arc(x, y, 6, 0, 7); c.fillStyle = "#e33"; c.fill(); }
      if (p.k === "o" && p.ad && (z >= 17 || p.id === st.selPoint)) { // POI adı
        c.font = "600 12px system-ui, sans-serif"; c.textAlign = "center"; c.textBaseline = "top";
        c.lineWidth = 3.5; c.strokeStyle = "rgba(255,255,255,.95)"; c.strokeText(p.ad, x, y + s2 / 2 + 2);
        c.fillStyle = "#222"; c.fillText(p.ad, x, y + s2 / 2 + 2);
      }
    }
  }
  // ayrım noktası d'den kolun ilk noktası h yönünde, yol boyunca en çok px piksel (ekran koordinatı)
  kolYolu(d, h, px) {
    const w = this.v.parents(d).find(w => w.n.some((id, i) => id === d && (w.n[i + 1] === h || w.n[i - 1] === h))); if (!w) return [];
    const i = w.n.findIndex((id, i) => id === d && (w.n[i + 1] === h || w.n[i - 1] === h)), s = w.n[i + 1] === h ? 1 : -1;
    const out = []; let L = 0;
    for (let j = i; j >= 0 && j < w.n.length; j += s) {
      const n = this.v.e.get(w.n[j]); if (!n) break; const q = [this.sx(n.x), this.sy(n.y)];
      if (out.length) { const p = out[out.length - 1], dl = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L + dl > px) { const t = (px - L) / dl; out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); break; } L += dl; }
      out.push(q);
    }
    return out;
  }
  drawOverlay(c) {
    // Caradar'dan gelen bildirimler: mor halka + ünlem, araç yönünde ok
    this._bil = [];
    for (const b of this.st.bildirimler || []) {
      const x = this.sx(mx(b.lon)), y = this.sy(my(b.lat)); if (x < -30 || y < -30 || x > this.w + 30 || y > this.h + 30) continue;
      const sec = this.st.bildirimSec === b.path, r = sec ? 15 : 12;
      if (b.yon != null) { const a = (b.yon - 90) * Math.PI / 180; c.beginPath(); c.moveTo(x + Math.cos(a) * (r + 12), y + Math.sin(a) * (r + 12)); c.lineTo(x + Math.cos(a + 0.5) * r, y + Math.sin(a + 0.5) * r); c.lineTo(x + Math.cos(a - 0.5) * r, y + Math.sin(a - 0.5) * r); c.closePath(); c.fillStyle = "#7b2ff7"; c.fill(); }
      c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = "#7b2ff7"; c.fill(); c.lineWidth = sec ? 4 : 2.5; c.strokeStyle = "#fff"; c.stroke();
      c.fillStyle = "#fff"; c.font = `bold ${sec ? 17 : 14}px system-ui, sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("!", x, y + 1);
      this._bil.push([x, y, b.path]);
    }
    const st = this.st;
    // çizim modunda imleçe giden kesikli çizgi
    if (st.preview) {
      const { from, x, y } = st.preview; const n = this.v.e.get(from);
      if (n) { c.setLineDash([6, 5]); c.lineWidth = 2.5; c.strokeStyle = "#f6634f"; c.beginPath(); c.moveTo(this.sx(n.x), this.sy(n.y)); c.lineTo(x, y); c.stroke(); c.setLineDash([]); }
    }
    if (st.snap) {
      const s = st.snap; c.lineWidth = 2; c.strokeStyle = "#f6634f";
      if (s.k === "vertex") { const n = this.v.e.get(s.id); c.beginPath(); c.arc(this.sx(n.x), this.sy(n.y), 10, 0, 7); c.stroke(); }
      else if (s.k === "way") { c.beginPath(); c.arc(s.x, s.y, 6, 0, 7); c.stroke(); }
    }
    // seçili alan: kenar, köşeler ve köşe ekleme tutamakları
    this._akose = []; this._aorta = [];
    const sa = st.selAlan ? this.v.e.get(st.selAlan) : null;
    if (sa && sa.k === "a") {
      const P = sa.m.map(([x, y]) => [this.sx(x), this.sy(y)]);
      c.beginPath(); P.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath();
      c.lineWidth = 3; c.strokeStyle = "#f6634f"; c.setLineDash([]); c.stroke();
      if (this.z >= 15 && P.length <= 400 && !sa.n) {
        P.forEach(([x, y], i) => { const [X, Y] = P[(i + 1) % P.length]; if (Math.hypot(X - x, Y - y) > 28) this._aorta.push([(x + X) / 2, (y + Y) / 2, i]); });
        for (const [x, y] of this._aorta) { c.beginPath(); c.arc(x, y, 4, 0, 7); c.fillStyle = "rgba(255,255,255,.85)"; c.fill(); c.lineWidth = 1.5; c.strokeStyle = "#f6634f"; c.stroke(); }
        P.forEach(([x, y], i) => { this._akose.push([x, y, i]); c.beginPath(); c.arc(x, y, i === st.alanKose ? 7 : 5.5, 0, 7); c.fillStyle = i === st.alanKose ? "#f6634f" : "#fff"; c.fill(); c.lineWidth = 2; c.strokeStyle = "#f6634f"; c.stroke(); });
      }
    }
    // çizilmekte olan alan
    if (st.alanTaslak && st.alanTaslak.length) {
      const P = st.alanTaslak.map(([la, lo]) => [this.sx(mx(lo)), this.sy(my(la))]); if (st.alanImlec) P.push([st.alanImlec.x, st.alanImlec.y]);
      c.beginPath(); P.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath();
      c.fillStyle = "rgba(246,99,79,.18)"; c.fill(); c.lineWidth = 2.5; c.strokeStyle = "#f6634f"; c.setLineDash([6, 4]); c.stroke(); c.setLineDash([]);
      st.alanTaslak.forEach(([la, lo], i) => { const x = this.sx(mx(lo)), y = this.sy(my(la)); c.beginPath(); c.arc(x, y, i ? 4.5 : 7, 0, 7); c.fillStyle = i ? "#fff" : "#f6634f"; c.fill(); c.lineWidth = 2; c.strokeStyle = "#f6634f"; c.stroke(); });
    }
    // dönüş yasağı olan kavşaklarda küçük kırmızı işaret
    if (this.z >= 16) for (const [nid, ids] of this.v.rn) {
      const n = this.v.e.get(nid); if (!n || n.k !== "n" || ![...ids].some(id => this.v.e.get(id)?.v === nid)) continue;
      const x = this.sx(n.x) + 9, y = this.sy(n.y) - 9; if (x < -20 || y < -20 || x > this.w + 20 || y > this.h + 20) continue;
      c.beginPath(); c.arc(x, y, 6.5, 0, 7); c.fillStyle = "#e03131"; c.fill(); c.lineWidth = 1.5; c.strokeStyle = "#fff"; c.stroke();
      c.fillStyle = "#fff"; c.fillRect(x - 3.5, y - 1.2, 7, 2.4);
    }
    // seçili kavşağın dönüşleri: mavi gelinen yol, yeşil serbest, kırmızı yasak
    if (st.donus) {
      const d = st.donus, ok = (yol, col) => {
        if (yol.length < 2) return;
        c.beginPath(); yol.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.lineWidth = 8; c.strokeStyle = col; c.stroke();
        const [x1, y1] = yol[yol.length - 2], [x2, y2] = yol[yol.length - 1], an = Math.atan2(y2 - y1, x2 - x1);
        c.beginPath(); c.moveTo(x2 + Math.cos(an) * 11, y2 + Math.sin(an) * 11); c.lineTo(x2 + Math.cos(an + 2.3) * 12, y2 + Math.sin(an + 2.3) * 12); c.lineTo(x2 + Math.cos(an - 2.3) * 12, y2 + Math.sin(an - 2.3) * 12); c.closePath(); c.fillStyle = col; c.fill();
      };
      c.save(); c.lineCap = "round"; c.lineJoin = "round";
      for (const h of d.cik) {
        if (h === d.gel) continue; const yol = this.kolYolu(d.v, h, 70), y = d.yasak.has(h);
        ok(yol.slice(0), y ? "rgba(224,49,49,.9)" : "rgba(47,158,68,.9)");
        if (y && yol.length > 1) { const [x, yy] = yol[yol.length - 1]; c.lineWidth = 3; c.strokeStyle = "#fff"; c.beginPath(); c.moveTo(x - 6, yy - 6); c.lineTo(x + 6, yy + 6); c.moveTo(x + 6, yy - 6); c.lineTo(x - 6, yy + 6); c.stroke(); }
      }
      const gy = this.kolYolu(d.v, d.gel, 70).reverse(); ok(gy, "rgba(40,110,255,.95)");
      c.restore();
    }
    // seçili otopark: girişi (G) ve ait olduğu yerler
    if (st.oto) {
      const o = this.v.e.get(st.oto.id); if (o) {
        const x0 = this.sx(o.x), y0 = this.sy(o.y), cizgi = (x, y, col) => { const L = Math.hypot(x - x0, y - y0); if (L < 24) return; c.beginPath(); c.moveTo(x0 + (x - x0) * 18 / L, y0 + (y - y0) * 18 / L); c.lineTo(x, y); c.setLineDash([]); c.lineWidth = 6; c.strokeStyle = "rgba(255,255,255,.85)"; c.stroke(); c.setLineDash([8, 6]); c.lineWidth = 3; c.strokeStyle = col; c.stroke(); };
        c.save(); c.lineCap = "round";
        for (const id of st.oto.alan || []) { const a = this.v.e.get(id); if (!a || !a.m) continue; c.beginPath(); a.m.forEach(([x, y], i) => i ? c.lineTo(this.sx(x), this.sy(y)) : c.moveTo(this.sx(x), this.sy(y))); c.closePath(); c.setLineDash([]); c.lineJoin = "round"; c.fillStyle = "rgba(40,110,255,.16)"; c.fill(); c.lineWidth = 6; c.strokeStyle = "rgba(255,255,255,.9)"; c.stroke(); c.lineWidth = 3; c.strokeStyle = "#286eff"; c.stroke(); }
        for (const id of st.oto.ait || []) { const p = this.v.e.get(id); if (!p) continue; const x = this.sx(p.x), y = this.sy(p.y); cizgi(x, y, "#2b8a3e"); c.setLineDash([]); c.beginPath(); c.arc(x, y, 19, 0, 7); c.lineWidth = 3; c.stroke(); }
        if (st.oto.giris) { const x = this.sx(mx(st.oto.giris[1])), y = this.sy(my(st.oto.giris[0])); cizgi(x, y, "#286eff"); c.setLineDash([]);
          c.beginPath(); c.arc(x, y, 11, 0, 7); c.fillStyle = "#286eff"; c.fill(); c.lineWidth = 2.5; c.strokeStyle = "#fff"; c.stroke();
          c.fillStyle = "#fff"; c.font = "bold 13px system-ui, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("G", x, y + 0.5); }
        c.restore();
      }
    }
    // kavşaktaki tabela: numaralı kollar, mavi gelinen, yeşil gidilen
    if (st.tabKav) {
      const d = st.tabKav, L = 85, ok = (yol, col, gen) => {
        if (yol.length < 2) return;
        c.beginPath(); yol.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.lineWidth = gen; c.strokeStyle = col; c.stroke();
        const [x1, y1] = yol[yol.length - 2], [x2, y2] = yol[yol.length - 1], an = Math.atan2(y2 - y1, x2 - x1), r = gen + 5;
        c.beginPath(); c.moveTo(x2 + Math.cos(an) * r, y2 + Math.sin(an) * r); c.lineTo(x2 + Math.cos(an + 2.3) * r, y2 + Math.sin(an + 2.3) * r); c.lineTo(x2 + Math.cos(an - 2.3) * r, y2 + Math.sin(an - 2.3) * r); c.closePath(); c.fillStyle = col; c.fill();
      };
      c.save(); c.lineCap = "round"; c.lineJoin = "round";
      if (d.gel != null) {
        for (const h of d.cik) if (d.sec == null || h === d.sec) ok(this.kolYolu(d.v, h, L), d.sec == null ? "rgba(47,158,68,.6)" : "rgba(47,158,68,.95)", d.sec == null ? 6 : 9);
        ok(this.kolYolu(d.v, d.gel, L).reverse(), "rgba(40,110,255,.95)", 9);
      }
      for (const [h, no] of d.kol) {
        const yol = this.kolYolu(d.v, h, L + 22); if (yol.length < 2) continue;
        const [x, y] = yol[yol.length - 1], ak = h === d.gel ? "#286eff" : h === d.sec ? "#2f9e44" : "#555";
        c.beginPath(); c.arc(x, y, 11, 0, 7); c.fillStyle = ak; c.fill(); c.lineWidth = 2.5; c.strokeStyle = "#fff"; c.stroke();
        c.fillStyle = "#fff"; c.font = "bold 13px system-ui, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(String(no), x, y + 0.5);
      }
      c.restore();
    }
    // seçili tabelanın kolu: ayrımdan kola doğru mavi ok
    const sp = st.selPoint ? this.v.e.get(st.selPoint) : null;
    if (!st.tabKav && sp && sp.k === "l" && sp.d != null && sp.h != null) {
      const yol = this.kolYolu(sp.d, sp.h, 150);
      if (yol.length > 1) {
        c.save(); c.lineCap = "round"; c.lineJoin = "round"; c.beginPath();
        yol.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
        c.lineWidth = 9; c.strokeStyle = "rgba(40,110,255,.75)"; c.stroke();
        const [x1, y1] = yol[yol.length - 2], [x2, y2] = yol[yol.length - 1], an = Math.atan2(y2 - y1, x2 - x1);
        c.beginPath(); c.moveTo(x2 + Math.cos(an) * 12, y2 + Math.sin(an) * 12); c.lineTo(x2 + Math.cos(an + 2.3) * 13, y2 + Math.sin(an + 2.3) * 13); c.lineTo(x2 + Math.cos(an - 2.3) * 13, y2 + Math.sin(an - 2.3) * 13); c.closePath();
        c.fillStyle = "rgba(40,110,255,.95)"; c.fill(); c.restore();
      }
    }
    // seçili tek yolun uçlarında A / B
    const abId = st.abWay || (st.selWays && st.selWays.size === 1 ? [...st.selWays][0] : null);
    if (abId) {
      const w = this.v.e.get(abId);
      if (w && w.k === "y" && w.n.length > 1) {
        const A = this.v.e.get(w.n[0]), B = this.v.e.get(w.n[w.n.length - 1]);
        if (A && B && !(A === B)) for (const [n, t] of [[A, "A"], [B, "B"]]) {
          const x = this.sx(n.x), y = this.sy(n.y) - 18;
          c.beginPath(); c.arc(x, y, 10, 0, 7); c.fillStyle = "#f6634f"; c.fill(); c.lineWidth = 2; c.strokeStyle = "#fff"; c.stroke();
          c.fillStyle = "#fff"; c.font = "bold 12px system-ui, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(t, x, y + 0.5);
        }
      }
    }
    if (st.konum) { const x = this.sx(mx(st.konum.lon)), y = this.sy(my(st.konum.lat)); c.beginPath(); c.arc(x, y, 8, 0, 7); c.fillStyle = "#fff"; c.fill(); c.beginPath(); c.arc(x, y, 5.5, 0, 7); c.fillStyle = "#1a73e8"; c.fill(); }
    if (st.cursorDot) { c.beginPath(); c.arc(st.cursorDot.x, st.cursorDot.y, 4, 0, 7); c.fillStyle = "#f6634f"; c.fill(); }
  }

  /* ---------- isabet testi ---------- */
  hit(px, py, o = {}) {
    const tol = o.tol || 8, z = this.z, st = this.st;
    for (const [x, y, path] of this._bil || []) if (Math.hypot(x - px, y - py) < tol + 10) return { k: "bildirim", path };
    // seçili alanın köşe / köşe ekleme tutamakları her şeyden önce
    if (o.alan !== false) {
      for (const [x, y, i] of this._akose || []) if (Math.hypot(x - px, y - py) < tol + 3) return { k: "akose", i };
      for (const [x, y, i] of this._aorta || []) if (Math.hypot(x - px, y - py) < tol + 1) return { k: "aorta", i };
    }
    // en yakın simge (uyarı / tabela)
    let pt = null, pd = (z >= 17 ? 17 : 13) + (tol > 10 ? 6 : 0);
    if (o.points !== false) for (const p of this._pts || []) { if (o.exclPoint === p.id) continue; const q = this._ppos?.get(p.id) || [this.sx(p.x), this.sy(p.y)]; const d = Math.hypot(q[0] - px, q[1] - py); if (d < pd) { pd = d; pt = p; } }
    if (pt && pt.id === st.selPoint) return { k: "point", id: pt.id };
    // en yakın köşe noktası
    let vx = null, vd = tol + 3, vact = false;
    if (z >= 16 && o.vertices !== false) {
      for (const [id, kind] of (this._vs || new Map())) { if (o.exclNode === id || o.exclNodes?.has(id)) continue; const n = this.v.e.get(id); if (!n) continue; const d = Math.hypot(this.sx(n.x) - px, this.sy(n.y) - py); if (d < vd) { vd = d; vx = id; vact = kind !== "kav"; } }
      if (!vx && o.anyVertex) for (const w of this._vis || []) for (const id of w.n) {
        if (o.exclNode === id || o.exclNodes?.has(id)) continue; const n = this.v.e.get(id); if (!n) continue;
        const d = Math.hypot(this.sx(n.x) - px, this.sy(n.y) - py); if (d < vd) { vd = d; vx = id; }
      }
    }
    // seçili yolun noktası simgeden önce gelir
    if (vx && (vact || !pt)) return { k: "vertex", id: vx };
    if (pt) return { k: "point", id: pt.id };
    if (vx) return { k: "vertex", id: vx };
    if (z >= 16 && o.mids !== false) { const mt = tol > 10 ? 12 : tol + 2; for (const m of this._mids || []) if (Math.hypot(m.x - px, m.y - py) < mt) return { k: "mid", wid: m.wid, i: m.i }; }
    if (o.ways === false) return null;
    let best = null, bd = tol;
    for (const w of this._vis || []) {
      if (o.exclWays && o.exclWays.has(w.id)) continue;
      for (let i = 0; i < w.n.length - 1; i++) {
        const a = this.v.e.get(w.n[i]), b = this.v.e.get(w.n[i + 1]); if (!a || !b) continue;
        if (o.exclNode && (a.id === o.exclNode || b.id === o.exclNode)) continue;
        const ax = this.sx(a.x), ay = this.sy(a.y), bx = this.sx(b.x), by = this.sy(b.y);
        const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy; let t = L ? ((px - ax) * dx + (py - ay) * dy) / L : 0; t = Math.max(0, Math.min(1, t));
        const x = ax + t * dx, y = ay + t * dy, d = Math.hypot(px - x, py - y);
        if (d < bd) { bd = d; best = { k: "way", id: w.id, i, t, x, y }; }
      }
    }
    if (best) { const l = this.ll(best.x, best.y); best.lat = l.lat; best.lon = l.lon; }
    if (!best && o.alan !== false && z >= 13) { // zemin alanı: tıklanan yeri içeren en küçük alan
      const X = this.wx(px), Y = this.wy(py); let ab = null, aa = Infinity;
      for (const a of this._alanVis || []) { if (!this.v.alanIcinde(a, X, Y)) continue; const s = (a.b[2] - a.b[0]) * (a.b[3] - a.b[1]); if (s < aa) { aa = s; ab = a; } }
      if (ab) return { k: "alan", id: ab.id };
    }
    return best;
  }
}

/* ---------- önizleme yardımcıları ---------- */
export const ONZ = {
  zemin: "#2d3646", kaldirim: 2, kaldirimRenk: "#56637f", serit: 3.3,
  asfalt: { x: "#1d222c", ozelicyol: "#2a303b", toprak: "#5b4b37", yaya: "#566179" }
};
// varsayılan şerit sayısı: [tek yön, çift yön]
const VARS = { otoyol: [3, 6], sehirlerarasi: [2, 4], anacadde: [2, 4], cadde: [2, 2], sokak: [1, 2], icyol: [1, 1], ozelicyol: [1, 1], otoparkyolu: [1, 1], toprak: [1, 1], yaya: [1, 1] };
export function seritSay(w) { const tg = w.tg; if (tg.serit) return tg.serit; if (tg.bag) return 1; const d = VARS[tg.tur] || VARS.sokak; return tg.tek ? d[0] : d[1]; }
export function genM(w) {
  const t = w.tg.tur; if (t === "yaya") return 2.5; if (t === "toprak") return 3.5;
  const n = seritSay(w); return n === 1 && !w.tg.tek ? 5 : n * ONZ.serit;
}
// çizgiyi başından a, sonundan b piksel kısalt
function kirp(P, a, b) {
  const L = []; let top = 0; for (let i = 1; i < P.length; i++) { const d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); L.push(d); top += d; }
  if (top - a - b < 4) return null;
  const at = u => { let acc = 0; for (let i = 0; i < L.length; i++) { if (acc + L[i] >= u) { const t = L[i] ? (u - acc) / L[i] : 0; return [i, [P[i][0] + (P[i + 1][0] - P[i][0]) * t, P[i][1] + (P[i + 1][1] - P[i][1]) * t]]; } acc += L[i]; } return [L.length - 1, P[P.length - 1]]; };
  const [i0, p0] = at(a), [i1, p1] = at(top - b);
  return [p0, ...P.slice(i0 + 1, i1 + 1), p1];
}
// çizgiyi yana kaydır (o>0: gidiş yönünün sağı)
function kaydir(P, o) {
  if (!o) return P;
  const N = []; for (let i = 1; i < P.length; i++) { const dx = P[i][0] - P[i - 1][0], dy = P[i][1] - P[i - 1][1], l = Math.hypot(dx, dy) || 1; N.push([-dy / l, dx / l]); }
  return P.map((p, i) => {
    const a = N[Math.max(0, i - 1)], b = N[Math.min(N.length - 1, i)];
    let mx = a[0] + b[0], my = a[1] + b[1]; const ml = Math.hypot(mx, my) || 1; mx /= ml; my /= ml;
    const k = 1 / Math.max(0.35, mx * a[0] + my * a[1]);
    return [p[0] + mx * o * k, p[1] + my * o * k];
  });
}
