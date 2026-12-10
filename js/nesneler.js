/* Nesne türleri — sistemin parçası, kullanıcı arayüzden eklemez.
   Yeni tür gerektiğinde buraya eklenir. Anahtar haritaya yazılır (o[].t), liste meta.json'a "nesneTurleri" olarak gider.
   Alanlar: ad, sekil ("daire" | "kare" | "elmas" | "ucgen"), renk, yazi (en çok 3 harf / emoji).
   Örnek:  cop: { ad: "Çöp kovası", sekil: "kare", renk: "#0f7a46", yazi: "🗑" }, */
export const NESNE = {
};
export const nesneListesi = () => Object.entries(NESNE).map(([id, t]) => Object.assign({ id }, t));
