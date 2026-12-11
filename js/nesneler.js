/* POI (önemli yer) türleri — sistemin parçası, kullanıcı arayüzden tür eklemez.
   Haritaya yazılan: o[] = { id, t (tür), lat, lon, ad?, lg? (tür simgesinden farklı logo) }.
   Liste meta.json'a "nesneTurleri" olarak gider (Caradar okur).
   Alanlar: ad, renk, lg (varsayılan logo), z (en az bu yakınlıkta görünür). */
export const NESNE = {
  havalimani: { ad: "Havalimanı", renk: "#1c7ed6", lg: "havalimani", z: 13 },
  otogar: { ad: "Otogar", renk: "#7048e8", lg: "otogar", z: 13 },
  hastane: { ad: "Hastane", renk: "#e03131", lg: "hastane", z: 14 },
  avm: { ad: "AVM", renk: "#ae3ec9", lg: "avm", z: 14 },
  tren: { ad: "Tren garı", renk: "#495057", lg: "tren", z: 14 },
  metro: { ad: "Metro / Ankaray", renk: "#c92a2a", lg: "metro", z: 15 },
  akaryakit: { ad: "Akaryakıt", renk: "#e8590c", lg: "akaryakit", z: 15 },
  polis: { ad: "Polis / Jandarma", renk: "#364fc7", lg: "polis", z: 15 },
  park: { ad: "Park", renk: "#2f9e44", lg: "park", z: 15 },
  okul: { ad: "Okul", renk: "#f08c00", lg: "okul", z: 16 },
  cami: { ad: "Cami", renk: "#0b7285", lg: "cami", z: 16 },
  eczane: { ad: "Eczane", renk: "#d6336c", lg: "eczane", z: 17 },
  otopark: { ad: "Otopark", renk: "#1d5bb8", lg: "otopark", z: 17 },
  diger: { ad: "Diğer", renk: "#868e96", lg: "bilgi", z: 16 },
};
export const nesneListesi = () => Object.entries(NESNE).map(([id, t]) => Object.assign({ id }, t));

/* Logolar: 24x24 beyaz simge; c = zemin rengi (simgenin içindeki boşluklar için) */
export const LOGO = {
  havalimani: { ad: "Uçak", sv: c => '<path d="M12 2c.8 0 1.4.7 1.4 1.6V9l7.6 4.4v2l-7.6-2.3v4.6l2.2 1.6V21L12 20l-3.6 1v-1.7l2.2-1.6v-4.6L3 15.4v-2L10.6 9V3.6C10.6 2.7 11.2 2 12 2z"/>' },
  otogar: { ad: "Otobüs", sv: c => `<rect x="4" y="2.5" width="16" height="15.5" rx="2"/><rect x="6" y="5" width="12" height="6.5" fill="${c}"/><circle cx="8" cy="15" r="1.4" fill="${c}"/><circle cx="16" cy="15" r="1.4" fill="${c}"/><rect x="5" y="18" width="3" height="3.5"/><rect x="16" y="18" width="3" height="3.5"/>` },
  hastane: { ad: "H", sv: c => '<path d="M6 4h3.6v6.2h4.8V4H18v16h-3.6v-6.4H9.6V20H6z"/>' },
  eczane: { ad: "Artı", sv: c => '<path d="M9.5 4h5v5.5H20v5h-5.5V20h-5v-5.5H4v-5h5.5z"/>' },
  avm: { ad: "Alışveriş", sv: c => '<path d="M4 8.5h16l-1.3 12.5H5.3z"/><path d="M8.5 10.5V7a3.5 3.5 0 0 1 7 0v3.5" fill="none" stroke="#fff" stroke-width="2"/>' },
  tren: { ad: "Tren", sv: c => `<rect x="5" y="2" width="14" height="15.5" rx="3"/><rect x="7" y="4.8" width="10" height="5.2" fill="${c}"/><circle cx="8.6" cy="13.8" r="1.4" fill="${c}"/><circle cx="15.4" cy="13.8" r="1.4" fill="${c}"/><path d="M7.5 22l2.3-4h4.4l2.3 4" stroke="#fff" stroke-width="2" fill="none"/>` },
  metro: { ad: "M", sv: c => '<path d="M4 20V4h3.4L12 11.5 16.6 4H20v16h-3.4V10.2L12 17.4l-4.6-7.2V20z"/>' },
  akaryakit: { ad: "Pompa", sv: c => `<path d="M4.5 3h9.5v18H4.5z"/><rect x="6.5" y="5.5" width="5.5" height="4.5" fill="${c}"/><path d="M14 8h2.5l2.5 3v7a1.5 1.5 0 0 1-3 0v-4h-2" fill="none" stroke="#fff" stroke-width="1.8"/>` },
  polis: { ad: "Kalkan", sv: c => `<path d="M12 2 20 5v6c0 5-3.4 9-8 11-4.6-2-8-6-8-11V5z"/><path d="M12 7l1.4 2.9 3.1.4-2.3 2.2.6 3.1L12 14.1l-2.8 1.5.6-3.1-2.3-2.2 3.1-.4z" fill="${c}"/>` },
  park: { ad: "Ağaç", sv: c => '<circle cx="12" cy="9" r="6.5"/><rect x="10.8" y="13" width="2.4" height="8.5"/>' },
  okul: { ad: "Okul", sv: c => '<path d="M12 4 1 9l11 5 11-5z"/><path d="M6 11.5V16c0 1.8 2.7 3 6 3s6-1.2 6-3v-4.5L12 14z"/>' },
  cami: { ad: "Cami", sv: c => '<path d="M3.5 20v-5.5a6 6 0 0 1 12 0V20z"/><path d="M9.5 5.5l1 2.5h-2z"/><rect x="17.5" y="7" width="2.6" height="13"/><path d="M18.8 2.5l1.8 4h-3.6z"/><rect x="2.5" y="20" width="19" height="2"/>' },
  otopark: { ad: "P", sv: c => '<path fill-rule="evenodd" d="M7 3h6a5.5 5.5 0 0 1 0 11h-2.6v7H7zm3.4 3.2v4.6H13a2.3 2.3 0 0 0 0-4.6z"/>' },
  yemek: { ad: "Çatal bıçak", sv: c => '<path d="M6 2h1.5v6h1V2H10v6h1V2h1.5v7a3 3 0 0 1-2.2 2.9V22H8.2V11.9A3 3 0 0 1 6 9z"/><path d="M15 2c2.5 0 4 2.5 4 6.5V13h-2v9h-2z"/>' },
  otel: { ad: "Yatak", sv: c => '<path d="M2 6h2.5v8H21v6h-2.5v-3h-14v3H2z"/><circle cx="8" cy="10.5" r="2.3"/><path d="M11.5 8.5h6a3 3 0 0 1 3 3V13h-9z"/>' },
  bilgi: { ad: "i", sv: c => '<circle cx="12" cy="5.5" r="2.2"/><rect x="10.2" y="9" width="3.6" height="12" rx="1"/>' },
  yildiz: { ad: "Yıldız", sv: c => '<path d="M12 2.5l2.8 6 6.5.7-4.9 4.4 1.4 6.4L12 16.7 6.2 20l1.4-6.4L2.7 9.2l6.5-.7z"/>' },
};
// POI simgesi: tür renginde daire, içinde logo
export function poiSvg(t, lg) {
  const r = (t && t.renk) || "#868e96", L = LOGO[lg] || LOGO[t && t.lg] || LOGO.bilgi;
  return `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="${r}" stroke="#fff" stroke-width="3"/><g transform="translate(9 9) scale(.9167)" fill="#fff">${L.sv(r)}</g></svg>`;
}
