/* Tek yönlü yoldaki uyarı ve tabelaların yönü: gidiş yönü tek seçenekse otomatik ayarlanır.
   Kavşak ortası gibi birden çok yönden gelinebilen noktalara dokunulmaz (oradaki ışık herkes içindir). */
import { TUR, brg } from "./veri.js";
// noktanın ana yolu: en büyük tür; eşitse bağlantı (rampa) olmayan
const yolSira = w => (TUR[w.tg.tur]?.sira || 0) - (w.tg.bag ? 0.5 : 0);
export function anaYol(v, nid) { return v.parents(nid).sort((a, b) => yolSira(b) - yolSira(a))[0] || null; }
export function yolAci(v, nid, w) {
  const i = w.n.indexOf(nid); if (i < 0) return null;
  const a = v.e.get(w.n[Math.max(0, i - 1)]), b = v.e.get(w.n[Math.min(w.n.length - 1, i + 1)]);
  if (!a || !b || a === b) return null; return Math.round(brg(a.lat, a.lon, b.lat, b.lon));
}
// tek yönlü yolda gidiş yönü (değilse null)
export function gidisAci(v, nid, w) { if (!w || !w.tg.tek) return null; const a = yolAci(v, nid, w); return a == null ? null : w.tg.tek === -1 ? (a + 180) % 360 : a; }
// bu noktadan geçen herkes aynı yönden mi geliyor? Öyleyse o yön, değilse null
export function tekGidis(v, nid) {
  const w = anaYol(v, nid), g = gidisAci(v, nid, w); if (g == null || w.tg.tur === "yaya") return null;
  let giren = 0, gecis = 0;
  for (const y of v.parents(nid)) {
    if (y.tg.tur === "yaya") continue;
    y.n.forEach((id, i) => {
      if (id !== nid) return; gecis++;
      if (i > 0 && y.tg.tek !== -1) giren++;
      if (i < y.n.length - 1 && y.tg.tek !== 1) giren++;
    });
  }
  return giren === 1 || (giren === 0 && gecis === 1) ? g : null;
}
export const tersMi = (a, b) => a != null && b != null && Math.abs(((a - b) % 360 + 540) % 360 - 180) > 90;
// noktanın olması gereken yönü; değişecek bir şey yoksa null. Kavşaktaki tabelanın yönü elle seçilir, ona dokunulmaz.
// Yola ters bakan nokta karşı şeridin olabilir: yalnız yolun yönü değiştiyse (dondu) çevrilir
export function dogruYon(v, p, dondu) {
  if (!p || (p.k !== "u" && p.k !== "l") || p.d == null) return null;
  if (p.k === "l" && p.yon != null && v.useCount(p.d) > 1) return null;
  const g = tekGidis(v, p.d); return g == null || g === p.yon || (!dondu && tersMi(p.yon, g)) ? null : g;
}
// işlemde dokunulan yolların, noktaların ve uyarıların yönünü düzelt (aynı işlemin içinde: geri al birlikte alır)
export function yonleriDuzelt(v, tx) {
  const P = new Set(), D = new Set();
  const nokta = nid => { for (const p of v.attached(nid)) P.add(p.id); };
  for (const [id, once] of [...tx.before]) {
    const e = v.e.get(id), k = (e || once)?.k;
    if (k === "u" || k === "l") P.add(id);
    else if (k === "n") { for (const w of v.parents(id)) { const i = w.n.indexOf(id); for (const j of [i - 1, i, i + 1]) if (w.n[j] != null) nokta(w.n[j]); } }
    else if (k === "y") {
      // gerçek gidiş yönü döndü mü (A/B uçları değişince tek de işaret değiştirir, gidiş aynı kalır)
      const uc = e && once && e.n[0] === once.n[once.n.length - 1] && e.n[e.n.length - 1] === once.n[0] ? -1 : 1;
      if (e && once && e.tg.tek && once.tg.tek && e.tg.tek * uc !== once.tg.tek) for (const n of e.n) for (const p of v.attached(n)) D.add(p.id);
      for (const w of [e, once]) if (w) for (const n of w.n) nokta(n);
    }
  }
  let say = 0;
  for (const id of P) { const p = v.e.get(id), g = dogruYon(v, p, D.has(id)); if (g != null) { v.put(Object.assign({}, p, { yon: g })); say++; } }
  return say;
}
