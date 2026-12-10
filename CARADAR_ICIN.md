# Caradar için hatırlatmalar

Bu dosya Caradar ME'de (harita editörü) yapılan değişikliklerden Caradar tarafında yapılması gerekenleri toplar.
Caradar'daki işler Caradar sayfasında yapılır; bu depo Caradar'a dokunmaz. Yapılan maddeyi ✅ ile işaretle.

| # | Hatırlatma | Durum |
|---|---|---|
| 1 | **Ortalama hız tespiti:** Başlangıçta sesli uyarı: "Dikkat, ortalama hız tespit sistemi başlangıcı. 2,3 km boyunca, hız sınırı 70." Ölçüm sürerken ekranda bitişe kalan mesafe gösterilsin. Veri: bitiş uyarısında (`t: "avgB"`) `a` = başlangıcın kimliği, `m` = yol boyunca başlangıç→bitiş mesafesi (metre). Hız sınırı başlangıçtaki `hiz`. Duyurulacak mesafe: başlangıçta `tm` (tabelada yazan, elle girilmiş) varsa o, yoksa bitişin `m`'si. Eşleştirme artık `a` ile yapılabilir (en yakın başlangıcı aramaya gerek yok). | ⬜ |
| 2 | **Yol türü adları değişti (editör v0.2):** `otoyol`, `sehirlerarasi`, `anacadde`, `cadde`, `sokak`, `icyol`, `ozelicyol` (girilmez), `toprak`, `yaya`. Eski adlar (`ekspres`, `ana`, `ikincil`, `ucuncul`, `yerel`, `konut`, `yasam`, `servis`) artık yok. Rampa ayrı tür değil: `bag: 1`. Caradar yolları türe göre çiziyorsa bu adları tanımalı. | ⬜ |
| 3 | **Uyarı ve tabelalarda `d` alanı:** Bağlı olduğu yol noktasının kimliği. `lat`/`lon` her zaman doğru; `d` yok sayılabilir. | ⬜ (bilgi) |
| 4 | **Ad önerisi:** `seyyar` → "Sık kurulan seyyar radar noktası". `edsRed` → "Kırmızı ışık ihlal kamerası" (editörde trafik ışığına bağlı eklenir). | ⬜ |
| 5 | **Kırmızı ışık ihlal kamerası olan ışıklarda sesli uyarı:** Bir trafik ışığının (`t: "isik"`) aynı noktasında ihlal kamerası (`t: "edsRed"`, aynı `d`) varsa "Dikkat, ışık var" denmesin; tek uyarı olarak "Dikkat, kırmızı ışık ihlal sistemi" densin. İki ayrı uyarı arka arkaya okunmasın. Haritada da tek simge (ışıklı EDS) gösterilebilir. Kameranın yönü yoksa ışığın yönü kullanılabilir. | ⬜ |
| 6 | **Yön tabelası kime gösterilecek:** Tabela (`l`) `lat/lon` noktasında, `yon` yönünde gelen araçlar içindir. Tabelada `h`/`hl` varsa tabela sadece o kola sapanlar içindir: `hl` = sapılacak kolun ilk noktası `[lat, lon]`. **Navigasyon açıkken:** rota tabelanın noktasından geçip `hl`'ye gidiyorsa göster ("500 m sonra sağa çık: Şaşmaz – İstanbul – Batıkent" gibi), rota düz devam ediyorsa gösterme. **Navigasyon kapalıyken:** o yönden gelen herkese göster. Tabela görünümü: tabela zemini `c`; satırda `z` = yazının zemin kutusu rengi, `lg` = yazının sonundaki logo (havalimanı, otogar, hastane, tren, metro, liman, sanayi, üniversite, otopark). Ayrıntı: `harita/BICIM.md`. | ⬜ |
| 7 | **Yön tabelası çizimi editördekiyle aynı olsun:** Caradar'daki `signSvg` eski (satır arası çizgiler, her satırda ok; `z` ve `lg` yok). Editördeki `js/ikonlar.js` içinden `signSvg`, `tekOk`, `SGLOGO`, `logoSvg`, `yaziGen` aynen alınsın: ara çizgi yok; bütün satırların oku aynıysa altta tek ok (sağa giden ortanın biraz sağında); yazı zemin kutusu (`z`) ve yazı sonunda logo (`lg`). Sesli okuma (`signSpeech`) tek okluysa "Şaşmaz, İstanbul, Batıkent: sağ çapraz" gibi tek seferde söylesin. | ⬜ |

Veri biçiminin tamamı: `harita/BICIM.md`.
