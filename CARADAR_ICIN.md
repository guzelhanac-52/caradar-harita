# Caradar için hatırlatmalar

Bu dosya Caradar ME'de (harita editörü) yapılan değişikliklerden Caradar tarafında yapılması gerekenleri toplar.
Kullanıcının izniyle (16.12.2026) Caradar kodu bu sohbetten, parça parça değiştiriliyor. Yapılan maddeyi ✅ ile işaretle.
Maddeler yapılma sırasına göredir: 1 olmadan ötekilerin çoğu işe yaramaz.

> **Bugünkü durum (Caradar kodu okunarak, 11.12.2026):** Caradar editörün haritasını henüz hiç okumuyor.
> Yolları, ışıkları, kasisleri ve radarları canlı olarak OSM'den (Overpass) çekiyor; zemin haritası da OSM karoları.
> Navigasyon rotası OSRM'den (OSM verisi) geliyor. Editörde yapılan hiçbir değişiklik bu yüzden Caradar'da görünmüyor.

## A. Temel bağlantı

| # | Hatırlatma | Durum |
|---|---|---|
| 1 | **Editörün haritasını oku:** Caradar haritayı doğrudan caradar-harita deposundan okur (v0.66; "Caradar'a aktar" kaldırıldı). Caradar `harita/meta.json` + `harita/karo/{i}_{j}.json` okusun (nasıl okunacağı: `harita/BICIM.md` → "Okuma"). Karolar 0,05° (~5 km); yalnız aracın çevresindeki karolar indirilsin ve cihazda saklansın (çevrimdışı da çalışsın). Yeni sürüm `meta.json` değişince anlaşılır. Harita kutusu (Ankara) dışında eskisi gibi OSM kullanılabilir. | ✅ Caradar v0.62 |
| 2 | **Yolları ve uyarıları buradan al:** Haritanın içindeyken yol eşleştirme (hız sınırı, yol adı, tek yön) editörün yollarından (`y`), radar/ışık/kasis/ortalama hız gibi uyarılar editörün uyarılarından (`u`) gelsin; bu alanda Overpass'tan uyarı çekmeye gerek kalmaz. Kullanıcının Caradar'da kendi eklediği noktalar kalsın mı, karar Caradar sayfasında. | ✅ Caradar v0.62 (kendi noktaların da kalıyor) |
| 3 | **Yol türü adları (editör v0.2):** `otoyol`, `sehirlerarasi`, `anacadde`, `cadde`, `sokak`, `icyol`, `ozelicyol` (girilmez), `toprak`, `yaya`. Rampa ayrı tür değil: `bag: 1`. Hız sınırı `hiz`, tek yön `tek` (1 = çizim yönünde, -1 = ters), şerit `serit`, köprü `kopru`, tünel `tunel`. Yollar klasik stilde çizilecekse renkler editördeki `js/veri.js` → `TUR`'dan alınsın. | ✅ v0.62 yol eşleme, v0.63 klasik stil renkleri |
| 4a | **İleriye uyumlu oku:** Tanımadığın alanı atla, hata verme; olmayan alan için varsayılanı kullan. `meta.json` → `surum` 1'den büyükse o haritayı kullanma, elindeki son haritayla devam et (kurallar: `harita/BICIM.md` → "Uyumluluk kuralları"). | ✅ Caradar v0.62 |
| 4 | **`d` alanı (bilgi):** Uyarı ve tabelalarda bağlı olduğu yol noktasının kimliği. `lat`/`lon` her zaman doğru; `d` yok sayılabilir. | ✅ (bilgi) |

| 4b | **Navigasyon kendi haritamızla rota bulsun + dönüş yasakları:** Bugün rota OSRM'den (OSM) geliyor; editörde işaretlenen dönüş yasakları (`r`), kapatılan/eklenen yollar, tek yönler OSRM'ye hiç ulaşmaz, navigasyon yasak bir dönüşe yol tarif edebilir. Harita kutusu içinde rota editörün yollarıyla bulunsun (tek yön `tek`, girilmez `ozelicyol`, yaya `yaya` hariç; ama `ozelicyol` yolunda `izin: 1` varsa kullanıcının giriş izni vardır, o yol kullanılabilir; `bariyer` uyarısı olan noktadan da yalnız `izin: 1` olan yol üzerindeyse geçilsin) ve `r`'deki dönüşler atlanmasın: `a` noktasından gelip `v` kavşağında `b` noktasına geçiş yasak. Hız için `hiz` (yoksa türün varsayılanı) kullanılabilir. Büyük iş; 1 ve 2'den sonra. | ⬜ |

| 4c | **Zemin haritasını kendimiz çizelim (OSM karoları yerine):** Klasik stilde arka plan OSM karosu değil, editörün verisinden çizilsin: önce düz zemin rengi `#f2efe9`, üstüne zemin alanları (`a`: park, orman, su, sanayi, okul…), en üstte yollar. Renkler `meta.json` → `alanRenk` (editörde seçilen), yoksa `harita/BICIM.md`'deki varsayılan tablo; çizim sırası da orada. Böylece harita internetsiz de tam görünür (karolar cihazda). Harita kutusu dışında OSM karosu kalabilir. Kasmaması için: her alanın çizim yolu bir kez kurulup saklansın, aynı türdekiler tek seferde boyansın, ekranda birkaç pikselden küçük kalanlar çizilmesin (editördeki `js/harita.js` → `drawAlanlar` böyle). 13.600 civarı alan var, ~4 MB. **Kavşak alanları** (`t: "kavsak"`) zemin değil: yollardan sonra, kavşaktaki en büyük yolun renginde dolu çizilir (`harita/BICIM.md`; editörde `drawKavsak`). 1'den sonra. | ✅ Caradar v0.63 (yakınlık 13 ve üstü) |

## B. Uyarılar

| # | Hatırlatma | Durum |
|---|---|---|
| 5 | **Ad önerisi:** `seyyar` → "Sık kurulan seyyar radar noktası". `edsRed` → "Kırmızı ışık ihlal kamerası" (editörde trafik ışığına bağlı eklenir). | ✅ Caradar v0.62 |
| 6 | **Ortalama hız tespiti:** Başlangıçta sesli uyarı: "Dikkat, ortalama hız tespit sistemi başlangıcı. 2,3 km boyunca, hız sınırı 70." Ölçüm sürerken ekranda bitişe kalan mesafe gösterilsin. Veri: bitiş uyarısında (`t: "avgB"`) `a` = başlangıcın kimliği, `m` = yol boyunca başlangıç→bitiş mesafesi (metre). Hız sınırı başlangıçtaki `hiz`. Duyurulacak mesafe: başlangıçta `tm` (tabelada yazan, elle girilmiş) varsa o, yoksa bitişin `m`'si. Eşleştirme `a` ile yapılır (en yakın başlangıcı aramaya gerek yok). | ✅ v0.62 sesli uyarı + uzunluk; ekranda kalan mesafe sonra |
| 7b | **Yeni uyarı türleri (editör v0.33):** `pts` → sesli "Dikkat, plaka takip sistemi" (simge editördeki `js/ikonlar.js` → `IC.pts`). `bariyer` → sesli "Dikkat, bariyer" (`IC.bariyer`). Yön (`yon`) varsa yalnız o yönden gelene. | ✅ Caradar v0.62 (ses şimdilik telefonun sesi) |
| 7c | **"Uyarı ekle" haritayı değiştirmesin, editöre bildirim göndersin (editör v0.34):** Sürüşte uyarı ekleyince Caradar kendi haritasına eklemesin; konum, tür ve aracın yönü **caradar-harita** deposuna `bildirim/{zaman}-{rastgele}.json` olarak yazılsın (biçim: `harita/BICIM.md` → "Kullanıcı bildirimleri"). Yazma: GitHub `PUT /repos/guzelhanac-52/caradar-harita/contents/bildirim/…` (içerik base64, mesaj "Bildirim: pts"). Anahtar: Caradar Ayarları'nda girilen fine-grained anahtar (yalnız caradar-harita, Contents: Read and write), cihazda saklanır. İnternet yoksa bildirim cihazda sırada beklesin, bağlanınca gönderilsin. Ekranda kısa onay: "Bildirim gönderildi, editörde bakılacak". Editörde kullanıcı Ekle derse uyarı haritaya girer, bir sonraki aktarımla Caradar'a gelir. | ⬜ |
| 7 | **İhlal kameralı ışıkta tek uyarı:** Trafik ışığının (`t: "isik"`) aynı noktasında ihlal kamerası (`t: "edsRed"`, aynı `d`) varsa "Dikkat, ışık var" denmesin; tek uyarı olarak "Dikkat, kırmızı ışık ihlal sistemi" densin. Haritada da tek simge (ışıklı EDS). Kameranın yönü yoksa ışığın yönü kullanılır. | ✅ Caradar v0.62 |

## C. Yön tabelaları

| # | Hatırlatma | Durum |
|---|---|---|
| 8 | **Kime gösterilecek:** Tabela (`l`) `lat/lon` noktasında, `yon` yönünde gelen araçlar içindir. `h`/`hl` varsa yalnız o kola sapanlar içindir: `hl` = sapılacak kolun ilk noktası `[lat, lon]`. **Navigasyon açıkken:** rota tabelanın noktasından geçip `hl`'ye gidiyorsa göster ("500 m sonra sağa çık: Şaşmaz – İstanbul – Batıkent"), düz devam ediyorsa gösterme. Rota OSRM'den (OSM) geldiği için çizgisi editörün yolundan birkaç metre sapabilir: eşleştirmede ~20 m pay bırakılsın. **Navigasyon kapalıyken:** o yönden gelen herkese göster. | ✅ |
| 9 | **Çizim editördekiyle aynı olsun:** Caradar'daki `signSvg` eski (satır arası çizgiler, her satırda ok; `z` ve `lg` yok). Editördeki `js/ikonlar.js` içinden `signSvg`, `tekOk`, `SGLOGO`, `logoSvg`, `yaziGen` aynen alınsın: ara çizgi yok; bütün satırların oku aynıysa altta tek ok; yazı zemin kutusu (`z`), yazı sonunda logo (`lg`). Sesli okuma tek okluysa tek seferde: "Şaşmaz, İstanbul, Batıkent: sağ çapraz". | ✅ |

## D. POI'ler

| # | Hatırlatma | Durum |
|---|---|---|
| 10 | **POI'ler (önemli yerler):** Haritada `o` olarak 5600+ yer var (akaryakıt, hastane, eczane, otopark, otogar, havalimanı, tren, metro, AVM, cami, okul, park, polis). Arama için değil, **görmek için**: sürüşte ve serbest gezmede simge. Türün `z` değerinden uzakta gösterilmesin. Sürüşte küçük ve soluk; uyarılar her zaman üstte. Yakınken (≈ z17) altında `ad`. Serbest gezmede simgeye basınca adı ve türü çıksın. Ayarlarda POI aç/kapa. Simge çizimi editördeki `js/nesneler.js` → `poiSvg`, `LOGO`, `NESNE` aynen alınsın. | ✅ |

## E. Tek harita (v0.38 / Caradar v0.69) ✅
Caradar haritayı artık editörün kendi koduyla çiziyor: `js/harita.js` (Harita çizim yöntemleri), `veri.js`, `alanlar.js`,
`ikonlar.js`, `nesneler.js` Caradar'da açılışta yüklenir (aynı site, telefonda saklanır). Yollar, alanlar, binalar, kavşaklar,
tek yön okları, yol adları, simgeler, tabelalar ve yerler iki uygulamada aynı koddan çıkar. Bu dosyalarda dikkat:
- `Harita` çizim yöntemleri yalnız şu alanlara dayansın: `fg, dpr, w, h, z, cx, cy, v, st, goster, bina, alanOpak, onizleme, tamIcinde`.
- Dışa açılan adlar (`Harita`, `Veri`, `NESNE`, `IC`, `signSvg`, `signMini`, `limIcon`, `radarIcon`, `avgIcon`, `SGCOL`, `SGARR`) değişmesin.
- Uyarılar, tabelalar ve yerler Caradar'da tuvale değil işaret olarak konur (dönen haritada dik dursun, dokunulsun), simgeleri yine buradan.

## İleride (şimdi değil)
- **Modern stil:** Caradar şimdilik yalnız klasik stilde. Modern katman editörde yapılınca ayrıca konuşulur.

Veri biçiminin tamamı: `harita/BICIM.md`.
