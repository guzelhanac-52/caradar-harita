/* Zemin alanları — sistemin parçası, kullanıcı arayüzden tür eklemez.
   Haritaya yazılan: a[] = { id, t (tür), p: [[lat, lon], ...] (kapalı çokgen, son nokta ilkine bağlanır), ad? }.
   Renkler kullanıcı tarafından seçilebilir: meta.json → "alanRenk" { tür: "#rrggbb" }; yoksa buradaki renk.
   Alanlar: ad, renk (varsayılan), sira (küçük olan önce, yani altta çizilir). */
export const ALAN = {
  tarla: { ad: "Çayır / yeşil alan", renk: "#cdebb0", sira: 1 },
  orman: { ad: "Orman / ağaçlık", renk: "#add19e", sira: 2 },
  sanayi: { ad: "Sanayi", renk: "#ebdbe8", sira: 3 },
  ticari: { ad: "Ticari alan", renk: "#f2dad9", sira: 3 },
  askeri: { ad: "Askeri alan", renk: "#f0c8c0", sira: 3 },
  egitim: { ad: "Okul / üniversite", renk: "#fff4c2", sira: 4 },
  saglik: { ad: "Hastane alanı", renk: "#ffe0e6", sira: 4 },
  mezarlik: { ad: "Mezarlık", renk: "#aacbaf", sira: 5 },
  park: { ad: "Park / bahçe", renk: "#c8facc", sira: 6 },
  spor: { ad: "Spor alanı / stadyum", renk: "#aae0cb", sira: 7 },
  otopark: { ad: "Otopark", renk: "#d5dfee", sira: 7.5 },
  su: { ad: "Su / göl / gölet", renk: "#aad3df", sira: 8 },
};
export const ZEMIN = "#f2efe9"; // alan olmayan yerlerin rengi (Caradar için; editörde uydu görünür)
export const STIL_ID = -1;     // renk seçimleri veride tek bir "s" kaydında durur (geri al / kaydet ile birlikte çalışsın diye)
export const alanRenk = (v, t) => (v.e.get(STIL_ID)?.renk || {})[t] || ALAN[t]?.renk || "#cccccc";
