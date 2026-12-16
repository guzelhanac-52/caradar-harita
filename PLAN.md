# Güncelleme planı

Sırayla yapılır. Her madde bitince sürüm artar ve buraya işlenir.

| # | Konu | Durum | Sürüm |
|---|---|---|---|
| 1 | Yol türleri güncellendi | ✅ Bitti | v0.2 |
| 2 | Yol düzenleme ekranı kontrol / düzeltme | ✅ Bitti | v0.3 |
| 3 | Şerit bilgisinin tartışılması | ⏸ Ertelendi | |
| 4 | Haritaya nesne / yol ekleme sisteminin kontrolü | ✅ Bitti | v0.9–v0.19 |
| 5 | Trafik tabela türleri | ✖ Vazgeçildi (elimizdekiler yeter) | |
| 6 | Yön tabelası ekleyebilme, düzenleyebilme | ✅ Bitti | v0.21–v0.24 |
| 7 | Kırmızı ışık | ✅ Bitti | v0.12, v0.20 |
| 8 | Yaya geçidi (şerit bilgisine göre değerlendirilecek) | ⬜ | |
| 9 | Radar benzeri uyarı türleri ekleyebilme, düzenleyebilme | ✅ Bitti | v0.9–v0.17 |

## Kalan yapılacaklar (ikinci liste)
| # | Konu | Durum |
|---|---|---|
| K1 | Modern stildeki düzenlemeler klasiğe, klasiktekiler moderne nasıl yansıyacak (tartış) | ✅ Karar verildi (aşağıda) |
| K2 | POI'ler (önemli yerler) olacak mı? (tartış) | ✅ Eklendi (v0.25) |
| K3 | Başka harita editörlerini tara, alınacak fikirler | ✅ Seçilen: dönüş yasakları (K6) |
| K4 | Caradar'a eklenecekler notlarını (CARADAR_ICIN.md) gözden geçir | ✅ Gözden geçirildi |
| K5 | Harita zemin renklendirmesi olacak mı? (tartış) | ✅ Karar: kendi zemin alanlarımız, renkleri bizim seçtiğimiz (v0.28 editör); ilk veri OSM'den alındı: 13.588 alan (v0.29); Caradar notu 4c |
| K6 | Dönüş yasakları (kavşakta "buradan sola dönülmez") | ✅ Editörde (v0.26); Caradar notu 4b |
| K7 | Yollara kavis verme (köşeleri yumuşatma) | ✖ Kaldırıldı (v0.27, kullanımı zor) |

## Bundan sonraki sıra (11.12.2026)
| # | İş | Kim / nerede | Durum |
|---|---|---|---|
| S1 | Haritayı klasik stilde düzenleme | Kullanıcı, Caradar ME'de | ⏳ Başladı |
| S1c | **Caradar bildirimleri:** Caradar'da "uyarı ekle" haritayı değiştirmez, editörde Bildirimler listesine düşer (konum + tür + yön); Ekle / Sil | Editör ✅ v0.34; Caradar notu 7c | ⏳ Caradar tarafı |
| S1b | (en sona) **OSM'den yenilikleri öner** aracı: güncel OSM'yi indirip haritayla karşılaştırır, "OSM'de yeni yol var / yol kalkmış" listesi; her biri için Ekle / Geç. Kullanıcı onaylamadan hiçbir şey değişmez. Ayda bir kullanılır. Caradar'a geçmeden önce yapılır. | Claude, editörde | ⬜ |
| S2 | Haritayı Caradar'da yayınlama (Caradar'ın haritayı okuması: CARADAR_ICIN.md 1, 2, 4c…) | Caradar sayfasında | ⬜ |
| S3 | Modern stil: ayrı mı olacak, yoksa klasikle istenince geçilen bir görünüm mü? (tartış) | Birlikte | ⬜ |

## Notlar
- Şerit (3): Çift yönlü yolda gidiş/geliş ayrımı (ör. 2+1) için öneri: yön seçimine göre "A → B şerit" ve "B → A şerit" kutuları. Böyle bir yola denk gelince karar verilecek.
- 3 ve 8 birbirine bağlı: yaya geçidi, şerit bilgisi kararından sonra yapılır.
- 5, 7 ve 9 birlikte ele alınabilir (hepsi yola bağlı nokta işaretleri).
- Caradar'a dokunulmaz. Caradar'ın yeni bilgileri okuması Caradar sayfasında yapılır.

## Yapılanlar (plan dışı)
- v0.8: arama sağdaki düğmede, nokta menüsü (Devam ettir / Böl / Ayır / Noktayı sil)
- v0.9: uyarı ve tabelalar yol noktalarına bağlı; ekleme noktadan (Bu noktaya ekle); boşluğa bırakılamaz

## İleride (asıl iş bitince)
- Modern stilde yol kenarını uyduya göre sürükleyip genişlik ayarlama, gidiş-geliş ayrım çizgisini kaydırma
- Taralı alan çizme
- Yaya geçidi zebrası (8. madde ile birlikte)

## Stiller
- Klasik stil: uydu üstünde renkli yol çizgileri
- Modern stil: koyu zemin, yollar şerit sayısına göre gerçek genişlikte, şerit çizgileri
- Karar (K1): Klasik asıl haritadır; modern onun üstüne ayrı kaydedilen bir katmandır ("kılıf").
  - Klasikte yapılan her şey (yol ekleme, silme, bölme, taşıma, tür, hız, uyarı, tabela) moderne geçer.
  - Modernde yapılan hiçbir şey klasiği değiştirmez.
  - İnce ayar yapılmış yol, modernde kendi şeklini (kenarların uydudaki gerçek yeri) saklar; klasik çizgi hafif kaydırılsa da bozulmaz.
  - Ayar yapılmamış yollar modernde klasikten otomatik çizilir (şerit sayısı × 3,3 m).
  - Klasik yol silinirse o yolun modern ayarı da silinir.
  - Modern ayar klasik çizgiden çok uzaklaşırsa (ör. 5 m'den fazla) editör o yolu işaretler; "Modern ayarı sıfırla" ile yeniden otomatiğe döner.
