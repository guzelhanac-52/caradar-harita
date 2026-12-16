/* Arama dizini (harita/ara.json): Caradar'daki arama bunu okur. Editör her kayıtta yeniden yazar.
   o: [tür, enlem, boylam, ad, işletme?]  (bütün POI'ler; adı olmayan da: "eczane" araması yakındakileri bulsun)
   y: [ad, yol türü, enlem, boylam]        (adı olan yollar; aynı ad ~2 km içinde bir kez, yolun ortası)
   Biçim: { bicim: "caradar-ara", surum: 1, o: [...], y: [...] }. Yalnız ekleme yapılır (BICIM kuralları). */
const r6 = x => Math.round(x * 1e6) / 1e6;
export function araIndex(v) {
  const o = [], yd = new Map();
  for (const e of v.e.values()) {
    if (e.k === "o") { const q = [e.t, r6(e.lat), r6(e.lon), e.ad || ""]; if (e.s) q.push(e.s); o.push([e.id, q]); }
    else if (e.k === "y" && e.tg && e.tg.ad) {
      const n = v.e.get(e.n[Math.floor(e.n.length / 2)]); if (!n) continue;
      const k = e.tg.ad + "|" + Math.round(n.lat / 0.02) + "|" + Math.round(n.lon / 0.02);
      const old = yd.get(k), sira = { otoyol: 9, sehirlerarasi: 8, anacadde: 7, cadde: 6, sokak: 5 }[e.tg.tur] || 1;
      if (!old || sira > old.s || (sira === old.s && e.id < old.id)) yd.set(k, { id: e.id, s: sira, q: [e.tg.ad, e.tg.tur || "", r6(n.lat), r6(n.lon)] });
    }
  }
  o.sort((a, b) => a[0] - b[0]);
  const y = [...yd.values()].sort((a, b) => a.id - b.id).map(x => x.q);
  return `{"bicim":"caradar-ara","surum":1,\n"o":[\n${o.map(x => JSON.stringify(x[1])).join(",\n")}\n],\n"y":[\n${y.map(x => JSON.stringify(x)).join(",\n")}\n]}\n`;
}
