# Caradar Harita

Caradar'dan bağımsız, kendi ikonuyla kurulan harita düzenleyici (iD benzeri). Ankara yol haritası bu deponun `harita/` klasöründedir.

- **Kaydet**: haritayı bu depoya yazar. Caradar etkilenmez.
- **Caradar'a aktar**: kaydedilmiş haritayı `caradar` deposunun `harita/` klasörüne gönderir. Caradar'a başka hiçbir yoldan dokunulmaz.

## Kurulum
1. GitHub'da Settings → Pages → Branch: `main`, `/ (root)` → Save. Adres: `https://guzelhanac-52.github.io/caradar-harita/`
2. Telefonda/tablette aç → iPhone: Paylaş → Ana Ekrana Ekle; Android/bilgisayar: Uygulamayı yükle.
3. GitHub → Settings → Developer settings → Fine-grained tokens → Generate:
   *Only select repositories* → `caradar-harita` ve `caradar`, *Contents: Read and write*.
   Uygulamada sağdaki GitHub düğmesi → anahtarı yapıştır. Her cihazda bir kez.

## Kullanım
Yola tıkla → ad, tür, şerit, hız sınırı, genişlik. Noktayı sürükle → kavşaktaki yollar birlikte gelir.
Böl (X), Ayır (D), Birleştir (C), Ters çevir (V), Sil (Del). Üstte Yol çiz (2), Uyarı (3), Tabela (4). Nesne düğmesi, sisteme nesne türü (js/nesneler.js) eklenince görünür.
Arka plan: Esri / Bing uydu; "Arka plan kaydırma" yalnız uyduyu kaydırır.

## Geliştirme
Derleme yok. Yerelde: `python3 -m http.server` → `http://localhost:8000/?yerel` (harita yerel klasörden okunur, kaydedilmez).
Harita biçimi: `harita/BICIM.md`. İlk veri `araclar/osm_donustur.py` ile bir kez üretildi.

## Sürüm
Sol üstte görünür (`js/uygulama.js` → `SURUM`). Her güncellemede artırılır (v0.1, v0.2, …); commit mesajı sürümle başlar.
