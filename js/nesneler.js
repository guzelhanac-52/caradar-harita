/* POI (önemli yer) türleri — sistemin parçası, kullanıcı arayüzden tür eklemez.
   Haritaya yazılan: o[] = { id, t (tür), lat, lon, ad?, lg? (tür simgesinden farklı logo) }.
   Liste meta.json'a "nesneTurleri" olarak gider (Caradar okur).
   Alanlar: ad, renk, lg (varsayılan logo), z (en az bu yakınlıkta görünür). */
/* Ana kategoriler (sıra: editördeki sıra). Türün rengi kategorinin rengidir (tür kendi rengini verirse o). */
export const KATEGORI = {
  saglik: { ad: "Sağlık", renk: "#e03131" },
  egitim: { ad: "Eğitim", renk: "#f08c00" },
  finans: { ad: "Finans", renk: "#2b8a3e" },
  buro: { ad: "Büro ve Hizmet", renk: "#5f3dc4" },
  devlet: { ad: "Devlet Kurumları", renk: "#1864ab" },
  din: { ad: "Din", renk: "#0b7285" },
  spor: { ad: "Spor", renk: "#0ca678" },
  kultur: { ad: "Kültür ve Sanat", renk: "#9c36b5" },
  konaklama: { ad: "Konaklama", renk: "#1098ad" },
  doga: { ad: "Park ve Doğa", renk: "#2f9e44" },
  cevre: { ad: "Çevre ve Altyapı", renk: "#6c757d" },
  alisveris: { ad: "Alışveriş", renk: "#ae3ec9" },
  yemek: { ad: "Yeme-İçme", renk: "#f76707" },
  ulasim: { ad: "Ulaşım", renk: "#7048e8" },
  arac: { ad: "Araç", renk: "#e8590c" },
  acil: { ad: "Acil ve Güvenlik", renk: "#364fc7" },
  sanayi: { ad: "Sanayi ve İş Yerleri", renk: "#8d6e63" },
  diger: { ad: "Diğer", renk: "#868e96" },
};
/* Türler. Anahtar (id) haritaya yazılır: eski anahtarlar (hastane, okul, park…) asla değişmez/silinmez.
   kat: ana kategori, ad, lg: logo ("y:…" = yazı), z: en az bu yakınlıkta görünür, renk?: kategoriden farklı renk,
   so?: işletme seçeneği ("o" özel, "v" vakıf da olabilir) → POI'de s: "o" | "v" (yoksa devlet / belirtilmemiş). */
const N = (kat, ad, lg, z, ek) => Object.assign({ kat, ad, lg, z }, ek || {});
export const NESNE = {
  // Sağlık
  hastane: N("saglik", "Hastane (genel)", "hastane", 14),
  devlethast: N("saglik", "Devlet Hastanesi", "hastane", 14),
  sehirhast: N("saglik", "Şehir Hastanesi", "hastane", 13),
  egitimhast: N("saglik", "Eğitim ve Araştırma Hastanesi", "hastane", 14),
  univhast: N("saglik", "Üniversite Hastanesi", "hastane", 14),
  ozelhast: N("saglik", "Özel Hastane", "hastane", 14, { renk: "#c2255c" }),
  tipmerkezi: N("saglik", "Tıp Merkezi", "arti", 16),
  eczane: N("saglik", "Eczane", "eczane", 17, { renk: "#d6336c" }),
  asm: N("saglik", "Aile Sağlığı Merkezi", "kalp", 16),
  adsm: N("saglik", "Ağız ve Diş Sağlığı Merkezi", "dis", 16),
  diyaliz: N("saglik", "Diyaliz Merkezi", "damla", 16, { so: "o" }),
  medikal: N("saglik", "Medikal Cihaz Firması", "arti", 17),
  // Eğitim
  okul: N("egitim", "Okul (genel)", "okul", 16, { so: "o" }),
  anaokulu: N("egitim", "Anaokulu", "y:A", 16, { so: "o" }),
  ilkokul: N("egitim", "İlkokul", "y:İ", 16, { so: "o" }),
  ortaokul: N("egitim", "Ortaokul", "y:O", 16, { so: "o" }),
  lise: N("egitim", "Lise", "y:L", 16, { so: "o" }),
  universite: N("egitim", "Üniversite", "okul", 14, { so: "v" }),
  fakulte: N("egitim", "Fakülte", "y:F", 15, { so: "v" }),
  enstitu: N("egitim", "Enstitü", "y:E", 16, { so: "v" }),
  dershane: N("egitim", "Dershane / Kurs", "y:D", 17),
  kutuphane: N("egitim", "Kütüphane", "kitap", 16),
  // Finans
  banka: N("finans", "Banka", "y:₺", 17),
  atm: N("finans", "ATM", "y:ATM", 17),
  doviz: N("finans", "Döviz Bürosu", "y:€$", 17),
  // Büro ve Hizmet
  sigorta: N("buro", "Sigorta Acentesi", "semsiye", 17),
  smmm: N("buro", "SMMM Bürosu", "hesap", 17),
  ymm: N("buro", "YMM Bürosu", "hesap", 17),
  noter: N("buro", "Noter", "belge", 17),
  avukat: N("buro", "Avukatlık Bürosu", "terazi", 17),
  // Devlet Kurumları
  valilik: N("devlet", "Valilik", "kurum", 15),
  kaymakamlik: N("devlet", "Kaymakamlık", "kurum", 15),
  belediye: N("devlet", "Belediye", "kurum", 15),
  belhizmet: N("devlet", "Belediye Hizmet Binası", "kurum", 16),
  bakanlik: N("devlet", "Bakanlık", "kurum", 15),
  bakanlikek: N("devlet", "Bakanlık Ek Binası", "kurum", 16),
  bakanliktasra: N("devlet", "Bakanlık Taşra Teşkilatı", "kurum", 16),
  adliye: N("devlet", "Adliye", "terazi", 15),
  nufus: N("devlet", "Nüfus Müdürlüğü", "belge", 16),
  vergi: N("devlet", "Vergi Dairesi", "hesap", 16),
  sgk: N("devlet", "SGK", "y:SGK", 16),
  ptt: N("devlet", "PTT", "y:PTT", 16, { renk: "#e6a700" }),
  muhtarlik: N("devlet", "Muhtarlık", "y:M", 17),
  // Din
  cami: N("din", "Cami", "cami", 16),
  mescit: N("din", "Mescit", "cami", 17),
  sadirvan: N("din", "Şadırvan", "damla", 17),
  kurankursu: N("din", "Kuran Kursu", "kitap", 17),
  kilise: N("din", "Kilise", "hac", 16),
  // Spor
  stadyum: N("spor", "Futbol Stadyumu", "top", 14),
  sporsalonu: N("spor", "Kapalı Spor Salonu", "basket", 15),
  tenis: N("spor", "Tenis Kortu", "tenis", 17),
  halisaha: N("spor", "Halısaha", "top", 17),
  basketbol: N("spor", "Basketbol Sahası", "basket", 17),
  havuz: N("spor", "Yüzme Havuzu", "havuz", 16),
  fitness: N("spor", "Fitness Salonu", "dambil", 17),
  // Kültür ve Sanat
  muze: N("kultur", "Müze", "kurum", 15),
  anit: N("kultur", "Anıt", "anit", 15),
  heykel: N("kultur", "Heykel", "heykel", 17),
  sinema: N("kultur", "Sinema", "film", 16),
  tiyatro: N("kultur", "Tiyatro", "maske", 16),
  gosteri: N("kultur", "Gösteri Merkezi", "maske", 15),
  galeri: N("kultur", "Sanat Galerisi", "tablo", 17),
  // Konaklama
  otel: N("konaklama", "Otel", "otel", 16),
  hostel: N("konaklama", "Hostel", "otel", 17),
  apart: N("konaklama", "Apart / Pansiyon", "otel", 17),
  // Park ve Doğa
  park: N("doga", "Park", "park", 15),
  cocukpark: N("doga", "Çocuk Parkı", "salincak", 17),
  orman: N("doga", "Orman", "orman", 13),
  millipark: N("doga", "Milli Park", "orman", 12),
  // Çevre ve Altyapı
  cop: N("cevre", "Çöp Tenekesi / Konteyner", "cop", 17),
  copluk: N("cevre", "Çöplük", "cop", 15),
  mezarlik: N("cevre", "Mezarlık", "mezar", 15),
  // Alışveriş
  avm: N("alisveris", "AVM", "avm", 14),
  bufe: N("alisveris", "Büfe", "y:B", 17),
  bakkal: N("alisveris", "Bakkal", "market", 17),
  minimarket: N("alisveris", "Mini Market", "market", 17),
  supermarket: N("alisveris", "Süpermarket", "market", 17),
  hipermarket: N("alisveris", "Hipermarket", "market", 15),
  manav: N("alisveris", "Manav", "elma", 17),
  kasap: N("alisveris", "Kasap", "et", 17),
  yapimarket: N("alisveris", "Yapı Market", "cekic", 16),
  elektronik: N("alisveris", "Elektronik Eşya Mağazası", "ekran", 17),
  giyim: N("alisveris", "Giyim Mağazası", "giysi", 17),
  sporgiyim: N("alisveris", "Spor Giyim Mağazası", "giysi", 17),
  ayakkabi: N("alisveris", "Ayakkabı Mağazası", "ayakkabi", 17),
  kuyumcu: N("alisveris", "Kuyumcu", "elmas", 17),
  kirtasiye: N("alisveris", "Kırtasiye", "kalem", 17),
  kitapci: N("alisveris", "Kitapçı", "kitap", 17),
  sahaf: N("alisveris", "Sahaf", "kitap", 17),
  mobilya: N("alisveris", "Mobilya Mağazası", "koltuk", 17),
  // Yeme-İçme
  restoran: N("yemek", "Restoran", "yemek", 17),
  kafe: N("yemek", "Kafe", "fincan", 17),
  fastfood: N("yemek", "Fast Food", "burger", 17),
  pastane: N("yemek", "Pastane", "pasta", 17),
  firin: N("yemek", "Fırın", "ekmek", 17),
  // Ulaşım
  havalimani: N("ulasim", "Havalimanı", "havalimani", 13, { renk: "#1c7ed6" }),
  otogar: N("ulasim", "Otogar", "otogar", 13),
  tren: N("ulasim", "Tren garı", "tren", 14, { renk: "#495057" }),
  metro: N("ulasim", "Metro / Ankaray", "metro", 15, { renk: "#c92a2a" }),
  durak: N("ulasim", "Otobüs / Dolmuş Durağı", "otogar", 17),
  taksi: N("ulasim", "Taksi Durağı", "y:TAKSİ", 17, { renk: "#e6a700" }),
  // Araç
  akaryakit: N("arac", "Akaryakıt", "akaryakit", 15),
  lpg: N("arac", "LPG / Otogaz", "y:LPG", 16),
  sarj: N("arac", "Elektrikli Şarj İstasyonu", "simsek", 16, { renk: "#0c8599" }),
  otopark: N("arac", "Otopark", "otopark", 17, { renk: "#1d5bb8" }),
  servis: N("arac", "Oto Servis", "anahtar", 17),
  lastik: N("arac", "Lastikçi", "lastik", 17),
  yikama: N("arac", "Oto Yıkama", "yikama", 17),
  muayene: N("arac", "Araç Muayene İstasyonu", "araba", 15),
  // Acil ve Güvenlik
  polis: N("acil", "Polis", "polis", 15),
  jandarma: N("acil", "Jandarma", "polis", 15, { renk: "#2b8a3e" }),
  itfaiye: N("acil", "İtfaiye", "alev", 15, { renk: "#e03131" }),
  acilservis: N("acil", "Acil Servis", "arti", 15, { renk: "#e03131" }),
  toplanma: N("acil", "Afet Toplanma Alanı", "insan", 16, { renk: "#2b8a3e" }),
  // Sanayi ve İş Yerleri
  sanayisitesi: N("sanayi", "Sanayi Sitesi", "fabrika", 14),
  otosanayi: N("sanayi", "Oto Sanayi", "anahtar", 15),
  mobilyaimalat: N("sanayi", "Mobilya İmalatçısı", "koltuk", 17),
  // Diğer
  diger: N("diger", "Diğer", "bilgi", 16),
};
for (const t of Object.values(NESNE)) if (!t.renk) t.renk = (KATEGORI[t.kat] || KATEGORI.diger).renk;
export const SAHIP = { o: "Özel", v: "Vakıf" };
/* Otopark bilgileri (yalnız t = "otopark"): tip (yapısı), uc (otopark türü; simgenin rengini belirler), izin (1: personel otoparkını ben kullanabiliyorum), kap (araç),
   giris [enlem, boylam] (yolun üstündeki giriş), ait [POI kimlikleri] (hangi yerlerin kendi otoparkı) */
export const OTO_TIP = { acik: "Açık", katli: "Katlı", yeralti: "Yeraltı", yol: "Yol kenarı" };
export const OTO_UC = { yok: { ad: "Ücretsiz", renk: "#2b8a3e" }, var: { ad: "Ücretli", renk: "#1d5bb8" }, mus: { ad: "Müşteri Otoparkı", renk: "#6b7280" }, per: { ad: "Personel Otoparkı", renk: "#9c3d2e" } };
export const OTO_ALAN = ["tip", "uc", "izin", "kap", "giris", "ait"];
// haritadaki yerin simgesi (otoparkta renk ücrete göre)
export const yerSvg = p => { const t = NESNE[p.t], u = p.t === "otopark" && OTO_UC[p.uc]; return poiSvg(u ? Object.assign({}, t, { renk: u.renk }) : t, null, p.s); };
export const nesneListesi = () => Object.entries(NESNE).map(([id, t]) => Object.assign({ id }, t));
export const kategoriListesi = () => Object.entries(KATEGORI).map(([id, k]) => Object.assign({ id }, k));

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
  // v0.39: yeni türlerin logoları
  arti: { ad: "Artı", sv: c => '<path d="M9.5 4h5v5.5H20v5h-5.5V20h-5v-5.5H4v-5h5.5z"/>' },
  kalp: { ad: "Kalp", sv: c => '<path d="M12 21C5 15.5 2 12 2 8a5 5 0 0 1 10-1 5 5 0 0 1 10 1c0 4-3 7.5-10 13z"/>' },
  dis: { ad: "Diş", sv: c => '<path d="M7 3c2 0 3 1 5 1s3-1 5-1c3 0 4 3 3.5 6-.5 2.5-1.5 4-2 7-.4 2.5-1 5-2.5 5-1.5 0-1.5-5-4-5s-2.5 5-4 5c-1.5 0-2.1-2.5-2.5-5-.5-3-1.5-4.5-2-7C3 6 4 3 7 3z"/>' },
  damla: { ad: "Damla", sv: c => '<path d="M12 2q7 8.5 7 13a7 7 0 0 1-14 0q0-4.5 7-13z"/>' },
  kitap: { ad: "Kitap", sv: c => '<path d="M2 5c3.2-1.6 6.6-1.6 9 .5V20c-2.4-2-5.8-2-9-.5zM22 5c-3.2-1.6-6.6-1.6-9 .5V20c2.4-2 5.8-2 9-.5z"/>' },
  semsiye: { ad: "Şemsiye", sv: c => '<path d="M2 12a10 9 0 0 1 20 0z"/><path d="M12 12v7a2 2 0 0 1-4 0" fill="none" stroke="#fff" stroke-width="2"/>' },
  hesap: { ad: "Hesap makinesi", sv: c => `<rect x="5" y="2" width="14" height="20" rx="2"/><rect x="7" y="4" width="10" height="4" fill="${c}"/><g fill="${c}"><rect x="7" y="10" width="2.5" height="2.5"/><rect x="10.75" y="10" width="2.5" height="2.5"/><rect x="14.5" y="10" width="2.5" height="2.5"/><rect x="7" y="14" width="2.5" height="2.5"/><rect x="10.75" y="14" width="2.5" height="2.5"/><rect x="14.5" y="14" width="2.5" height="6"/><rect x="7" y="18" width="6.25" height="2.5"/></g>` },
  belge: { ad: "Belge", sv: c => `<path d="M5 2h10l4 4v16H5z"/><path d="M8 9h8M8 12.5h8M8 16h5" stroke="${c}" stroke-width="1.6"/>` },
  terazi: { ad: "Terazi", sv: c => '<rect x="11" y="3" width="2" height="16"/><rect x="6" y="19" width="12" height="2.5" rx="1"/><path d="M3 6h18" stroke="#fff" stroke-width="2"/><path d="M5 7 2 13h6zM19 7l-3 6h6z"/><path d="M2 13a3 2 0 0 0 6 0zM16 13a3 2 0 0 0 6 0z"/>' },
  kurum: { ad: "Resmi bina", sv: c => '<path d="M12 2 22 7v2H2V7z"/><rect x="4" y="10" width="2.6" height="8"/><rect x="8.5" y="10" width="2.6" height="8"/><rect x="12.9" y="10" width="2.6" height="8"/><rect x="17.4" y="10" width="2.6" height="8"/><rect x="2" y="19" width="20" height="3"/>' },
  hac: { ad: "Haç", sv: c => '<path d="M10.5 2h3v4h4v3h-4v13h-3V9h-4V6h4z"/>' },
  top: { ad: "Futbol topu", sv: c => `<circle cx="12" cy="12" r="9.5"/><path d="M12 7.5l3.6 2.6-1.4 4.2H9.8L8.4 10.1z" fill="${c}"/><path d="M12 7.5V3M15.6 10.1l4-1.5M14.2 14.3l2.6 3.7M9.8 14.3l-2.6 3.7M8.4 10.1l-4-1.5" stroke="${c}" stroke-width="1.3"/>` },
  basket: { ad: "Basketbol topu", sv: c => `<circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5v19M5.5 5q4 7 0 14M18.5 5q-4 7 0 14" fill="none" stroke="${c}" stroke-width="1.5"/>` },
  tenis: { ad: "Tenis topu", sv: c => `<circle cx="12" cy="12" r="9.5"/><path d="M4.5 6q5 6 0 12M19.5 6q-5 6 0 12" fill="none" stroke="${c}" stroke-width="1.8"/>` },
  havuz: { ad: "Havuz", sv: c => '<path d="M8 13V5a2 2 0 0 1 4 0M14 13V5a2 2 0 0 1 4 0M8 8h10" fill="none" stroke="#fff" stroke-width="2"/><path d="M2 15q2.5-2 5 0t5 0 5 0 5 0v2.6q-2.5-2-5 0t-5 0-5 0-5 0zM2 19.5q2.5-2 5 0t5 0 5 0 5 0V22H2z"/>' },
  dambil: { ad: "Dambıl", sv: c => '<rect x="1.5" y="9" width="3" height="6" rx="1"/><rect x="4.5" y="6.5" width="3.5" height="11" rx="1"/><rect x="8" y="10.8" width="8" height="2.4"/><rect x="16" y="6.5" width="3.5" height="11" rx="1"/><rect x="19.5" y="9" width="3" height="6" rx="1"/>' },
  anit: { ad: "Anıt", sv: c => '<path d="M10 2h4l1.5 16h-7z"/><rect x="6" y="18" width="12" height="2"/><rect x="4" y="20" width="16" height="2"/>' },
  heykel: { ad: "Heykel", sv: c => '<circle cx="12" cy="4" r="2.2"/><path d="M9 7h6l-1 8h-4z"/><rect x="7" y="16" width="10" height="2"/><rect x="5" y="19" width="14" height="3"/>' },
  film: { ad: "Film", sv: c => `<rect x="2" y="5" width="20" height="14" rx="2"/><g fill="${c}"><rect x="4" y="7" width="2" height="2"/><rect x="4" y="11" width="2" height="2"/><rect x="4" y="15" width="2" height="2"/><rect x="18" y="7" width="2" height="2"/><rect x="18" y="11" width="2" height="2"/><rect x="18" y="15" width="2" height="2"/></g><path d="M10 9v6l5-3z" fill="${c}"/>` },
  maske: { ad: "Maske", sv: c => `<path d="M4 4h16v8a8 8 0 0 1-16 0z"/><g fill="${c}"><ellipse cx="9" cy="9" rx="1.8" ry="1.2"/><ellipse cx="15" cy="9" rx="1.8" ry="1.2"/><path d="M7.5 14q4.5 4 9 0z"/></g>` },
  tablo: { ad: "Tablo", sv: c => `<rect x="2" y="4" width="20" height="16" rx="1"/><path d="M4 18l5-6 4 4 3-3 4 5z" fill="${c}"/><circle cx="16" cy="8.5" r="1.8" fill="${c}"/>` },
  salincak: { ad: "Salıncak", sv: c => '<path d="M3 21 7 5M21 21 17 5" fill="none" stroke="#fff" stroke-width="2.2"/><rect x="5" y="3" width="14" height="2.4"/><path d="M10 5v9M14 5v9" stroke="#fff" stroke-width="1.4"/><rect x="9" y="14" width="6" height="2"/>' },
  orman: { ad: "Ağaçlar", sv: c => '<path d="M7 2l5 8H9.5l3.5 6H1l3.5-6H2z"/><path d="M17 4l4.5 7H19l3 5h-7.5l1.8-3H14.5z"/><rect x="6" y="16" width="2" height="5"/><rect x="17" y="16" width="2" height="5"/>' },
  cop: { ad: "Çöp", sv: c => `<rect x="4" y="5" width="16" height="2.5" rx="1"/><path d="M9 3h6v2H9z"/><path d="M5.5 8.5h13L17 21H7z"/><path d="M10 11v7M14 11v7" stroke="${c}" stroke-width="1.5"/>` },
  mezar: { ad: "Mezar taşı", sv: c => `<path d="M6 21V9a6 6 0 0 1 12 0v12z"/><path d="M11 8h2v2h2v2h-2v4h-2v-4H9v-2h2z" fill="${c}"/><rect x="3" y="20" width="18" height="2"/>` },
  market: { ad: "Alışveriş arabası", sv: c => '<path d="M1.5 3h3.2l2.6 11.5h11.4l2.3-8.5H6.3" fill="none" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/><circle cx="9" cy="19" r="2"/><circle cx="17" cy="19" r="2"/>' },
  elma: { ad: "Elma", sv: c => '<path d="M12 7c-2-2-8-1.5-8 5 0 5 3.5 9 5.5 9 1 0 1.5-.5 2.5-.5s1.5.5 2.5.5c2 0 5.5-4 5.5-9 0-6.5-6-7-8-5z"/><path d="M12 7c0-2 1-4 3-5" fill="none" stroke="#fff" stroke-width="1.8"/>' },
  et: { ad: "Et", sv: c => `<path d="M14 2.5a7.5 7.5 0 0 1 0 15c-1 0-2 .5-3 1.5L8 22l-3-3 3-3c1-1 1.5-2 1.5-3A7.5 7.5 0 0 1 14 2.5z"/><circle cx="14.5" cy="9.5" r="2.4" fill="${c}"/>` },
  cekic: { ad: "Çekiç", sv: c => '<path d="M3 5h9l3-3 4 4-3 3v2h-3l-2-2H3z"/><rect x="10.5" y="10" width="3" height="12" rx="1"/>' },
  ekran: { ad: "Ekran", sv: c => `<rect x="2" y="4" width="20" height="13" rx="1.5"/><rect x="4" y="6" width="16" height="9" fill="${c}"/><rect x="8" y="19" width="8" height="2" rx="1"/>` },
  giysi: { ad: "Tişört", sv: c => '<path d="M8 3 2 6.5l2.5 4L7 9.5V21h10V9.5l2.5 1 2.5-4L16 3q-4 3.5-8 0z"/>' },
  ayakkabi: { ad: "Ayakkabı", sv: c => '<path d="M2 17V8h5q1 3.5 5 4l7 1.5a3 3 0 0 1 3 3v.5z"/><rect x="2" y="18" width="20" height="2.6" rx="1"/>' },
  elmas: { ad: "Elmas", sv: c => `<path d="M7 4h10l4 5-9 12L3 9z"/><path d="M3 9h18M9.5 4 8 9l4 12 4-12-1.5-5" fill="none" stroke="${c}" stroke-width="1.2"/>` },
  kalem: { ad: "Kalem", sv: c => '<path d="M16 2.5l5.5 5.5L9 20.5 2.5 22 4 15.5z"/>' },
  koltuk: { ad: "Koltuk", sv: c => '<path d="M5 8a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v3H5z"/><path d="M2 11a2 2 0 0 1 4 0v2h12v-2a2 2 0 0 1 4 0v7H2z"/><rect x="3" y="18" width="2" height="3"/><rect x="19" y="18" width="2" height="3"/>' },
  fincan: { ad: "Fincan", sv: c => '<path d="M3.5 8h12.5v6a5 5 0 0 1-5 5H8.5a5 5 0 0 1-5-5z"/><path d="M16 9.5h1.5a2.5 2.5 0 0 1 0 5H16" fill="none" stroke="#fff" stroke-width="2"/><rect x="2.5" y="20" width="15" height="2" rx="1"/><path d="M8 2.5q-1 1.5 0 3M11.5 2.5q-1 1.5 0 3" fill="none" stroke="#fff" stroke-width="1.4"/>' },
  burger: { ad: "Hamburger", sv: c => '<path d="M3 10a9 7 0 0 1 18 0z"/><rect x="2" y="12" width="20" height="2.5" rx="1.2"/><path d="M3 16h18v1a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z"/>' },
  pasta: { ad: "Pasta", sv: c => '<rect x="3" y="13" width="18" height="8" rx="1"/><path d="M5 13V9.5h14V13z"/><rect x="11" y="4" width="2" height="4.5"/><path d="M12 1.5q1.5 1.5 0 2.5-1.5-1 0-2.5z"/>' },
  ekmek: { ad: "Ekmek", sv: c => `<path d="M2 11c0-4 4.5-6.5 10-6.5S22 7 22 11c0 1-.8 1.6-1.5 1.8V20H3.5v-7.2C2.8 12.6 2 12 2 11z"/><path d="M8 8.5l1.5 3M12 8l1.5 3M16 8.5l1.5 3" stroke="${c}" stroke-width="1.4"/>` },
  simsek: { ad: "Şimşek", sv: c => '<path d="M13.5 2 5 13.5h5.5L9.5 22 19 9.5h-5.5z"/>' },
  anahtar: { ad: "İngiliz anahtarı", sv: c => '<path d="M20.5 6.5l-3 3-2.5-.5-.5-2.5 3-3a5 5 0 0 0-6.5 6.3L3.5 17.3a2.1 2.1 0 0 0 3 3l7.5-7.5a5 5 0 0 0 6.5-6.3z"/>' },
  lastik: { ad: "Lastik", sv: c => `<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="5.2" fill="${c}"/><circle cx="12" cy="12" r="2.2"/>` },
  yikama: { ad: "Yıkama", sv: c => '<path d="M7 2q3 4 3 6a3 3 0 0 1-6 0q0-2 3-6zM17 2q3 4 3 6a3 3 0 0 1-6 0q0-2 3-6z"/><path d="M3 16l2-3.5h14l2 3.5v5h-3v-2H6v2H3z"/>' },
  araba: { ad: "Araba", sv: c => `<path d="M3 13l2.2-5.5A2 2 0 0 1 7 6.2h10a2 2 0 0 1 1.8 1.3L21 13v6h-3v-2H6v2H3z"/><g fill="${c}"><circle cx="7" cy="14" r="1.4"/><circle cx="17" cy="14" r="1.4"/><path d="M6 11.5l1.4-3.5h9.2l1.4 3.5z"/></g>` },
  alev: { ad: "Alev", sv: c => '<path d="M12 2c1 4 6.5 6 6.5 12a6.5 6.5 0 0 1-13 0c0-3 1.5-5 3-6 0 2 1 3.2 2.2 3.2 0-3-.9-6 1.3-9.2z"/>' },
  insan: { ad: "İnsanlar", sv: c => '<circle cx="7.5" cy="5.5" r="2.6"/><circle cx="16.5" cy="5.5" r="2.6"/><path d="M3 21v-7.5a4.5 4.5 0 0 1 9 0V21zM12 21v-7.5a4.5 4.5 0 0 1 9 0V21z"/>' },
  fabrika: { ad: "Fabrika", sv: c => '<path d="M2 21V10l5 3v-3l5 3v-3l5 3V3h4v18z"/>' },
};
// "y:…" logosu: tür simgesinde kısa yazı (A, İ, ATM, PTT…)
const yaziLogo = t => { const n = [...t].length, fs = n <= 1 ? 17 : n === 2 ? 12.5 : n === 3 ? 9.5 : 7.2, y = n <= 1 ? 18.2 : n === 2 ? 16.4 : n === 3 ? 15.4 : 14.6;
  return `<text x="12" y="${y}" font-size="${fs}" font-weight="700" font-family="Arial,Helvetica,sans-serif" text-anchor="middle" fill="#fff">${t.replace(/[<&>"]/g, "")}</text>`; };
// POI simgesi: tür renginde daire, içinde logo; s ("o" özel / "v" vakıf) sağ üstte küçük rozet
export function poiSvg(t, lg, s) {
  const r = (t && t.renk) || "#868e96", k = LOGO[lg] ? lg : LOGO[t && t.lg] ? t.lg : (lg || (t && t.lg) || "");
  const ic = `<g transform="translate(9 9) scale(.9167)" fill="#fff">${k.startsWith("y:") ? yaziLogo(k.slice(2)) : (LOGO[k] || LOGO.bilgi).sv(r)}</g>`;
  const roz = s === "o" || s === "v" ? `<circle cx="32.5" cy="7.5" r="7" fill="#fff" stroke="${r}" stroke-width="1.6"/><text x="32.5" y="11" font-size="9.5" font-weight="700" font-family="Arial,Helvetica,sans-serif" text-anchor="middle" fill="${r}">${s === "o" ? "Ö" : "V"}</text>` : "";
  return `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="${r}" stroke="#fff" stroke-width="3"/>${ic}${roz}</svg>`;
}
