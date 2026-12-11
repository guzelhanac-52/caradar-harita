# Caradar harita biçimi (sürüm 1)

Bu klasör Caradar ME uygulamasıyla düzenlenir. "Caradar'a aktar" ile aynı biçimde caradar deposunun harita/ klasörüne kopyalanır.
İlk veri Ankara için OpenStreetMap'ten bir kez alındı (ODbL); sonrası tamamen bu dosyalarla yönetilir, OSM ile bağlantı yoktur.

## meta.json
```json
{ "bicim": "caradar-harita", "surum": 1, "ad": "Ankara",
  "kutu": [güney, batı, kuzey, doğu], "karo": 0.05,
  "karolar": ["0_0", "0_1", ...], "guncelleme": "2026-12-10T03:31:00Z",
  "nesneTurleri": [{ "id": "akaryakit", "ad": "Akaryakıt", "renk": "#e8590c", "lg": "akaryakit", "z": 15 }] }
```

## karo/{i}_{j}.json
Harita 0,05°'lik karolara bölünür: `i = floor((enlem - kutu[0]) / karo)`, `j = floor((boylam - kutu[1]) / karo)`.
Bir nokta konumunun karosundadır; bir yol ilk noktasının karosundadır (diğer noktaları başka karoda olabilir — hepsini yükle).
Kimlikler (id) bütün haritada tektir; yeni eklenenler zamana dayalı büyük sayılardır.

```json
{ "n": [[id, enlem, boylam], ...],
  "y": [{ "id": 1, "n": [nokta id, ...], "tur": "ana", "ad": "…", ... }],
  "u": [{ "id": 2, "t": "radar", "lat": 39.9, "lon": 32.8, "yon": 90, "hiz": 70, "not": "…" }],
  "l": [{ "id": 3, "lat": 39.9, "lon": 32.8, "yon": 90, "c": "b", "r": [{ "t": "Kızılay", "a": "ul" }] }],
  "o": [{ "id": 4, "t": "akaryakit", "lat": 39.9, "lon": 32.8, "ad": "Örnek Petrol", "lg": "yildiz" }] }
```

### Noktalar (`n`)
Kavşakta yollar aynı nokta kimliğini paylaşır.

### Yollar (`y`)
| alan | anlamı |
|---|---|
| `n` | sıralı nokta kimlikleri (yolun yönü bu sıradır) |
| `tur` | `otoyol` (Otoyol), `sehirlerarasi` (Şehirlerarası karayolu), `anacadde`, `cadde`, `sokak`, `icyol` (site/otopark/servis içi), `ozelicyol` (yolu var ama girilmez), `toprak`, `yaya` |
| `bag` | 1 = rampa / giriş-çıkış yolu (tür, bağlandığı yolun türüdür) |
| `ad`, `no` | yol adı, yol numarası (ör. O-20) |
| `serit` | toplam şerit sayısı |
| `hiz` | hız sınırı (km/s) |
| `gen` | genişlik (metre) |
| `tek` | 1 = yalnız `n` sırası yönünde tek yön, -1 = ters yönde tek yön |
| `donel`, `kopru`, `tunel` | 1 = dönel kavşak / köprü / tünel |

Değeri olmayan alan yazılmaz. Düzenleyicide başka anahtarlar da eklenebilir.

### Uyarılar (`u`)
`t`: Caradar'daki tür anahtarları — `radar`, `seyyar`, `edsRed`, `avgA`, `avgB`, `polis`, `kasis`, `cukur`, `viraj`, `okul`, `yaya`, `kaza`, `kazab`, `isik`, `isikU`, `hizsin`.
`yon`: uyarının geçerli olduğu gidiş yönü (derece, kuzey=0; yoksa iki yön), `hiz`: sınır (km/s).
Ortalama hız: bitiş (`avgB`) başlangıca (`avgA`) bağlıdır: `a` = başlangıcın `id`'si, `m` = yol boyunca başlangıç→bitiş mesafesi (metre; yol bağlantısı bulunamazsa yazılmaz). Hız sınırı başlangıcın `hiz`'idir. Başlangıçta `tm` varsa tabelada yazan mesafedir (metre, elle girilir); duyuru ve ekran için önce `tm`, yoksa bitişin `m`'si kullanılır.

`d`: bağlı olduğu yol noktasının kimliği. Uyarı ve tabelalar yol noktalarına bağlıdır; `lat`/`lon` her zaman o noktanın konumudur (okuyan uygulama `d`'yi bilmek zorunda değil). Aynı noktada birden çok uyarı/tabela olabilir.

### Dönüş yasakları (`r`)
`{ "id", "a", "v", "b", "lat", "lon" }`: `v` kavşak noktası, `a` gelinen kolun kavşağa komşu noktası, `b` gidilen kolun kavşağa komşu noktası (hepsi yol noktası kimliği). Anlamı: **a'dan gelip v'de b'ye dönmek yasak.** `a` = `b` ise o koldan geri dönüş (U dönüşü) yasaktır. `lat`/`lon` kavşağın konumudur (karoya yerleştirmek için). Yol bölünse de noktalar aynı kaldığı için yasak bozulmaz. `r` listesi boşsa karoda yazılmaz.

### Yön tabelaları (`l`)
`c`: renk — `b` mavi, `g` yeşil, `w` beyaz, `k` kahverengi. `r`: satırlar, her biri `t` (yazı) ve `a` (ok: `u` düz, `ul` sol çapraz, `ur` sağ çapraz, `l` sola, `r` sağa); isteğe bağlı `z` (yazının zemin kutusu rengi, `c` ile aynı harfler; yoksa yazı tabela renginde, zeminsiz) ve `lg` (yazının sonundaki logo: `havalimani`, `otogar`, `hastane`, `tren`, `metro`, `liman`, `sanayi`, `universite`, `otopark`). `yon`: tabelanın baktığı gidiş yönü. `h` (isteğe bağlı): tabela bir ayrımdaysa hangi kola sapanlar için olduğu — kolun ilk yol noktasının kimliği; `hl`: o noktanın `[lat, lon]`'u (kaydederken yazılır). `h` yoksa tabela o yönden gelen herkes içindir; varsa sadece o kola sapanlar içindir (navigasyonda rota `lat/lon`'dan geçip `hl`'ye gidiyorsa göster). `d`: bağlı yol noktası (uyarılardaki gibi).

### POI'ler — önemli yerler (`o`) ve türleri (`meta.json` → `nesneTurleri`)
Akaryakıt, hastane, eczane, otopark, otogar, havalimanı, tren garı, metro, AVM, cami, okul, park, polis. Sesli uyarı yoktur; yalnız haritada görünür (sürüşte ve serbest gezmede).
Türler düzenleyicinin kodunda tanımlıdır (`js/nesneler.js`), kullanıcı arayüzden tür eklemez. `o[].t` türün `id`'sidir.
Alanlar: `ad` (yerin adı, isteğe bağlı), `lg` (türün varsayılan logosundan farklı logo seçildiyse logo anahtarı; yoksa türün `lg`'si). Tür alanları: `ad`, `renk` (simge zemini), `lg` (varsayılan logo), `z` (en az bu yakınlıkta göster; uzaktan yalnız büyük yerler görünür).
Simge: tür renginde daire, içinde beyaz logo (çizimler `js/nesneler.js` → `LOGO`, `poiSvg`).
İlk veri OSM'den bir kerelik alındı (`araclar/v25_poi.py`); sonrası elle düzenlenir.

## Okuma (Caradar için)
En güncel sürüm: `GET https://api.github.com/repos/guzelhanac-52/caradar/commits/main` → `sha`;
sonra `https://raw.githubusercontent.com/guzelhanac-52/caradar/{sha}/harita/meta.json` ve `.../harita/karo/{k}.json`.
(GitHub Pages üzerinden `harita/...` de okunabilir ama birkaç dakika gecikmeli olabilir.)
