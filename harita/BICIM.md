# Caradar harita biçimi (sürüm 1)

Bu klasör Caradar ME uygulamasıyla düzenlenir. "Caradar'a aktar" ile aynı biçimde caradar deposunun harita/ klasörüne kopyalanır.
İlk veri Ankara için OpenStreetMap'ten bir kez alındı (ODbL); sonrası tamamen bu dosyalarla yönetilir, OSM ile bağlantı yoktur.

## Uyumluluk kuralları (ileride yeni alanlar eklenirken eski veri bozulmasın)
1. **Yeni bilgi hep yeni, isteğe bağlı bir alan olarak eklenir** (ör. POI'ye `tel`). Eski kayıtlarda o alan yoktur; yokluğu her zaman "bilinmiyor / varsayılan" demektir.
2. **Var olan bir alanın adı ya da anlamı değiştirilmez, alan silinmez.** Gerekirse yeni ad verilir, eskisi okunmaya devam eder.
3. **Okuyan taraf (editörün eski sürümü, Caradar) tanımadığı alanı atlar ama silmez:** editör kaydederken tanımadığı alanları aynen geri yazar (v0.31'den beri).
4. `meta.json` → `surum` (biçim sürümü) yalnız 2. kural çiğnenmek zorunda kalınırsa artar. Editör kendi bildiğinden yeni sürümlü haritayı kaydetmez; Caradar da tanımadığı sürümü okumaz, eski haritasıyla devam eder.
5. Alan adı olarak `k`, `x`, `y`, `bb`, `m`, `b`, `yol`, `yolO` kullanılmaz (editörün iç alanları; uyarıdaki `m`, yasaktaki `b` gibi önceden tanımlı olanlar hariç).

## meta.json
```json
{ "bicim": "caradar-harita", "surum": 1, "ad": "Ankara",
  "kutu": [güney, batı, kuzey, doğu], "karo": 0.05,
  "karolar": ["0_0", "0_1", ...], "guncelleme": "2026-12-10T03:31:00Z",
  "nesneTurleri": [{ "id": "akaryakit", "kat": "arac", "ad": "Akaryakıt", "renk": "#e8590c", "lg": "akaryakit", "z": 15 }],
  "nesneKategorileri": [{ "id": "arac", "ad": "Araç", "renk": "#e8590c" }],
  "alanRenk": { "su": "#3366ff" } }
```

### Tür kataloğu (`meta.json`, editör v0.37)
Editörün türleri Caradar'a buradan gider; Caradar kodu değişmeden yeni türü görür, söyler ve çizer:
- `uyariTurleri`: `[{ id, ad, ses, menzil, kamera?, lim?, svg }]` — `ses`: sesli uyarıda söylenen ad ("Dikkat, ileride {ses} var."), `menzil`: kaç metreden uyarılır, `kamera`: 1 ise iki kez söylenir, `lim`: hız sınırı girilir, `svg`: 40×40 simge.
- `yolTurleri`: `[{ id, ad, renk, kenar, gen, sira, min, kesik?, arac?, hizV? }]` — `arac`: arabayla girilir (yol eşlemede kullanılır), `hizV`: levha yoksa varsayılan sınır.
- `alanTurleri`: `[{ id, ad, renk, sira }]`.
Editör açılışta kendi türleri depodakinden farklıysa `meta.json`'u kendisi günceller (anahtar varsa). Caradar kendi bildiği türlerde kendi simge ve kayıtlı sesini kullanır; bilmediklerinde katalogdakini.

## karo/{i}_{j}.json
Harita 0,05°'lik karolara bölünür: `i = floor((enlem - kutu[0]) / karo)`, `j = floor((boylam - kutu[1]) / karo)`.
Bir nokta konumunun karosundadır; bir yol ilk noktasının karosundadır (diğer noktaları başka karoda olabilir — hepsini yükle).
Kimlikler (id) bütün haritada tektir; yeni eklenenler zamana dayalı büyük sayılardır.

```json
{ "n": [[id, enlem, boylam], ...],
  "y": [{ "id": 1, "n": [nokta id, ...], "tur": "ana", "ad": "…", ... }],
  "u": [{ "id": 2, "t": "radar", "lat": 39.9, "lon": 32.8, "yon": 90, "hiz": 70, "not": "…" }],
  "l": [{ "id": 3, "lat": 39.9, "lon": 32.8, "yon": 90, "c": "b", "r": [{ "t": "Kızılay", "a": "ul" }] }],
  "o": [{ "id": 4, "t": "akaryakit", "lat": 39.9, "lon": 32.8, "ad": "Örnek Petrol", "lg": "yildiz" },
        { "id": 5, "t": "lise", "lat": 39.9, "lon": 32.8, "ad": "Örnek Lisesi", "s": "o" }],
  "a": [{ "id": 5, "t": "park", "ad": "Gençlik Parkı", "p": [[39.938, 32.846], [39.938, 32.852], [39.935, 32.850]] }] }
```

### Noktalar (`n`)
Kavşakta yollar aynı nokta kimliğini paylaşır.

### Yollar (`y`)
| alan | anlamı |
|---|---|
| `n` | sıralı nokta kimlikleri (yolun yönü bu sıradır) |
| `tur` | `otoyol` (Otoyol), `sehirlerarasi` (Şehirlerarası karayolu), `anacadde`, `cadde`, `sokak`, `icyol` (site/servis içi), `otoparkyolu` (otoparkın içindeki ve otoparka giren yol, v0.48), `ozelicyol` (yolu var ama girilmez), `toprak`, `yaya` |
| `bag` | 1 = rampa / giriş-çıkış yolu (tür, bağlandığı yolun türüdür) |
| `ad`, `no` | yol adı, yol numarası (ör. O-20) |
| `serit` | toplam şerit sayısı |
| `hiz` | hız sınırı (km/s) |
| `gen` | genişlik (metre) |
| `tek` | 1 = yalnız `n` sırası yönünde tek yön, -1 = ters yönde tek yön |
| `donel`, `kopru`, `tunel` | 1 = dönel kavşak / köprü / tünel |
| `izin` | 1 = (yalnız `ozelicyol`'da) kullanıcının giriş izni var: navigasyon bu yoldan geçebilir (v0.33) |

Değeri olmayan alan yazılmaz. Düzenleyicide başka anahtarlar da eklenebilir.

### Uyarılar (`u`)
`t`: Caradar'daki tür anahtarları — `radar`, `seyyar`, `edsRed`, `avgA`, `avgB`, `polis`, `kasis`, `cukur`, `viraj`, `okul`, `yaya`, `kaza`, `kazab`, `isik`, `isikU`, `hizsin`, `pts` (plaka takip sistemi, v0.33), `bariyer` (yolu kesen bariyer, v0.33).
`yon`: uyarının geçerli olduğu gidiş yönü (derece, kuzey=0; yoksa iki yön), `hiz`: sınır (km/s).
Ortalama hız: bitiş (`avgB`) başlangıca (`avgA`) bağlıdır: `a` = başlangıcın `id`'si, `m` = yol boyunca başlangıç→bitiş mesafesi (metre; yol bağlantısı bulunamazsa yazılmaz). Hız sınırı başlangıcın `hiz`'idir. Başlangıçta `tm` varsa tabelada yazan mesafedir (metre, elle girilir); duyuru ve ekran için önce `tm`, yoksa bitişin `m`'si kullanılır.

`d`: bağlı olduğu yol noktasının kimliği. Uyarı ve tabelalar yol noktalarına bağlıdır; `lat`/`lon` her zaman o noktanın konumudur (okuyan uygulama `d`'yi bilmek zorunda değil). Aynı noktada birden çok uyarı/tabela olabilir.

### Dönüş yasakları (`r`)
`{ "id", "a", "v", "b", "lat", "lon" }`: `v` kavşak noktası, `a` gelinen kolun kavşağa komşu noktası, `b` gidilen kolun kavşağa komşu noktası (hepsi yol noktası kimliği). Anlamı: **a'dan gelip v'de b'ye dönmek yasak.** `a` = `b` ise o koldan geri dönüş (U dönüşü) yasaktır. `lat`/`lon` kavşağın konumudur (karoya yerleştirmek için). Yol bölünse de noktalar aynı kaldığı için yasak bozulmaz. `r` listesi boşsa karoda yazılmaz.

### Yön tabelaları (`l`)
`c`: renk — `b` mavi, `g` yeşil, `w` beyaz, `k` kahverengi. `r`: satırlar, her biri `t` (yazı; `\n` ile en çok 3 alt satıra bölünebilir, okumayan sürüm boşluk gibi gösterir) ve `a` (ok: `u` düz, `ul` sol çapraz, `ur` sağ çapraz, `l` sola, `r` sağa, `d` aşağı = bu şerit (editör v0.52, Caradar v0.83; tanımayan sürüm düz gösterir)); isteğe bağlı `z` (yazının zemin kutusu rengi, `c` ile aynı harfler; yoksa yazı tabela renginde, zeminsiz) ve `lg` (yazının sonundaki logo: `havalimani`, `otogar`, `hastane`, `tren`, `metro`, `liman`, `sanayi`, `universite`, `otopark`, `kayak`) (aynı `z` ve `a` ile art arda gelen satırlar tek kutuda birleşik çizilir, logo kutunun içinde) ve `lv` (bu satır altta ayrı bir levha başlatır; değeri o levhanın rengi, `c` ile aynı harfler — ilk satırda yok sayılır; okumayan eski sürüm tek levha çizer). `yon`: tabelanın baktığı gidiş yönü. `h` (isteğe bağlı): tabela bir ayrımdaysa hangi kola sapanlar için olduğu — kolun ilk yol noktasının kimliği; `hl`: o noktanın `[lat, lon]`'u (kaydederken yazılır). `h` yoksa tabela o yönden gelen herkes içindir; varsa sadece o kola sapanlar içindir (navigasyonda rota `lat/lon`'dan geçip `hl`'ye gidiyorsa göster). `d`: bağlı yol noktası (uyarılardaki gibi).

### POI'ler — önemli yerler (`o`) ve türleri (`meta.json` → `nesneTurleri`)
Akaryakıt, hastane, eczane, otopark, otogar, havalimanı, tren garı, metro, AVM, cami, okul, park, polis. Sesli uyarı yoktur; yalnız haritada görünür (sürüşte ve serbest gezmede).
Türler düzenleyicinin kodunda tanımlıdır (`js/nesneler.js`), kullanıcı arayüzden tür eklemez. `o[].t` türün `id`'sidir.
Alanlar: `ad` (yerin adı, isteğe bağlı), `lg` (türün varsayılan logosundan farklı logo seçildiyse logo anahtarı; yoksa türün `lg`'si). Tür alanları: `ad`, `renk` (simge zemini), `lg` (varsayılan logo), `z` (en az bu yakınlıkta göster; uzaktan yalnız büyük yerler görünür).
Simge: tür renginde daire, içinde beyaz logo (çizimler `js/nesneler.js` → `LOGO`, `poiSvg`).
İlk veri OSM'den bir kerelik alındı (`araclar/v25_poi.py`); sonrası elle düzenlenir.

### Zemin alanları (`a`) ve renkleri (`meta.json` → `alanRenk`)
Haritanın zemin boyası: park, orman, su gibi alanlar. `t`: tür, `ad`: isteğe bağlı ad, `p`: köşeler `[[enlem, boylam], ...]` (kapalı çokgen, ilk köşe sonda tekrar edilmez). Alan ilk köşesinin karosundadır; köşeleri başka karolara taşabilir (hepsini yükle). `a` listesi boşsa karoda yazılmaz.
Türler (`js/alanlar.js` → `ALAN`) ve varsayılan renkleri:

| `t` | Ad | Varsayılan renk | Çizim sırası |
|---|---|---|---|
| `tarla` | Çayır / yeşil alan | `#cdebb0` | 1 |
| `orman` | Orman / ağaçlık | `#add19e` | 2 |
| `sanayi` | Sanayi | `#ebdbe8` | 3 |
| `ticari` | Ticari alan | `#f2dad9` | 3 |
| `askeri` | Askeri alan | `#f0c8c0` | 3 |
| `egitim` | Okul / üniversite | `#fff4c2` | 4 |
| `saglik` | Hastane alanı | `#ffe0e6` | 4 |
| `mezarlik` | Mezarlık | `#aacbaf` | 5 |
| `park` | Park / bahçe | `#c8facc` | 6 |
| `spor` | Spor alanı / stadyum | `#aae0cb` | 7 |
| `su` | Su / göl / gölet | `#aad3df` | 8 |

Renk: `meta.json` → `alanRenk[t]` varsa o (kullanıcı editörde seçti), yoksa yukarıdaki varsayılan. Alanların altındaki boş zemin rengi `#f2efe9`.
Çizim: önce zemin rengi, sonra alanlar küçük sıradan büyüğe (aynı sırada büyük alan önce), en üstte yollar.
**Kavşak alanı** (`t: "kavsak"`, v0.32): ortası açık büyük kavşağın (iki bölünmüş yolun kesiştiği kutu) içi. Ek alan `n`: köşelerin yol noktası kimlikleri (sırayla); `p` her zaman bu noktaların konumudur (kaydederken yazılır). Zemin alanlarıyla değil **yollarla birlikte** çizilir: yollar çizildikten sonra, kavşaktaki en büyük yolun (`bag` olmayan, en yüksek `sira`) dolgu renginde dolu çokgen, kenarları da aynı renkte yol genişliğinde çizgi. Yalnız görünüştür, navigasyonu etkilemez. `alanRenk`'te rengi yoktur.
İlk veri OSM'den bir kerelik alındı (`araclar/v29_alan.py`, yalnız dış sınırlar, ~2,5 m sadeleştirilmiş); sonrası elle düzenlenir.

## Binalar (`bina/`, v0.35)
Binalar ayrı klasörde durur (karolar küçük kalsın; yalnız yakınken gerekir). İlk veri OSM'den bir kez alındı (`araclar/v35_bina.py`).
`bina/liste.json`: `{ "bicim": "caradar-bina", "surum": 1, "karolar": ["0_0", ...] }` — binası olan karolar (karo numarası haritanınkiyle aynı).
`bina/{i}_{j}.json`: `{ "b": [[id, enlem0, boylam0, Δenlem1, Δboylam1, ...], ...] }` — yer kazanmak için tam sayı, milyonda bir derece:
ilk köşe tam değer, sonrakiler bir öncekinden farktır. Halka kapalıdır (son köşe ilkine bağlanır, tekrar yazılmaz). Bina ilk köşesinin karosundadır.
Çizim: zemin alanlarının üstünde, yolların altında; dolgu `#d9d0c9`, kenar `#c4b5aa`; yakınlık 15 ve üstü.
`meta.json`'da yer almaz (editör kaydederken meta'yı yeniden yazar). "Caradar'a aktar" bina dosyalarından yalnız farklı olanları gönderir.

## Kullanıcı bildirimleri (`bildirim/`, haritanın dışında)
Caradar'da sürüşte "uyarı ekle"ye basılınca harita değişmez; bildirim **caradar-harita** deposunun kökündeki `bildirim/` klasörüne **tek dosya** olarak yazılır, editörde "Bildirimler" listesine düşer. Kullanıcı bakıp **Ekle** (en yakın yola uyarı olur; harita Kaydet'lenince bildirim dosyası silinir) ya da **Sil** der.
Dosya adı: `bildirim/{zaman}-{rastgele}.json`, ör. `bildirim/20261216T083012Z-k3f9.json` (her bildirim ayrı dosya: aynı anda gelenler çakışmaz).
```json
{ "bicim": "caradar-bildirim", "surum": 1, "t": "pts", "lat": 39.92081, "lon": 32.85412,
  "yon": 87, "hiz": 70, "zaman": "2026-12-16T08:30:12Z", "not": "sağ şeritte" }
```
`t`: uyarı türü (uyarılardaki anahtarlar), `lat`/`lon`: aracın o anki konumu, `yon`: aracın gidiş yönü (derece, kuzey=0; isteğe bağlı, editör tek yönlü yolları ve uyarının yönünü buna göre seçer), `hiz`: (isteğe bağlı) radar/ortalama hız için sınır, `not`: (isteğe bağlı) kısa açıklama. Uyumluluk kuralları burada da geçerli.

## Okuma (Caradar için)
Caradar haritayı doğrudan bu depodan okur ("Caradar'a aktar" v0.36'da kaldırıldı):
`GET https://api.github.com/repos/guzelhanac-52/caradar-harita/commits/main` → `sha` (dakikada bir; değişmediyse 304),
değiştiyse `git/trees/{tree}?recursive=1` ile dosyaların içerik kimlikleri; yalnız kimliği değişen dosyalar
`https://raw.githubusercontent.com/guzelhanac-52/caradar-harita/{sha}/harita/...` adresinden indirilir.

### POI kategorileri ve işletme (v0.39, ekleme)
- Her POI türünün bir ana kategorisi var (`kat`, `nesneKategorileri`). Eski tür anahtarları (hastane, okul, park…) aynen geçerli.
- Otopark (`t: "otopark"`, v0.47, hepsi isteğe bağlı): `tip` (`acik`, `katli`, `yeralti`, `yol`), `uc` (`yok` ücretsiz, `var` ücretli, `mus` müşteri otoparkı, `per` personel otoparkı (v0.48); simge rengi yeşil / mavi / gri / kiremit), `izin` (`1`: personel otoparkını kullanma iznim var, v0.50; yalnız `uc: "per"` iken, Caradar yalnız bunları önerir), `kap` (araç sayısı), `giris` `[enlem, boylam]` (yoldan girilen nokta; yoksa en yakın yol), `ait` (kendi otoparkı olduğu POI'lerin kimlikleri; silinmiş POI yok sayılır). `ara.json`'da otopark satırının 6. öğesi bu bilgilerdir; orada `ait` `[[enlem, boylam, ad], ...]` olur. Otoparkın zemini ayrıca `a[]` içinde `otopark` türünde alandır.
- `o[].s` (isteğe bağlı): `"o"` özel, `"v"` vakıf. Yoksa devlet / belirtilmemiş. Simgenin sağ üstünde Ö / V rozeti.
- Logo `"y:…"` ile başlıyorsa simgede o kısa yazı çizilir (ör. `"y:ATM"`).

### Arama dizini: `harita/ara.json` (v0.40, ekleme)
Caradar'daki arama bunu okur; editör her kayıtta `js/ara.js` → `araIndex` ile yeniden yazar (elle: `node araclar/ara_uret.mjs`).
`{ "bicim": "caradar-ara", "surum": 1, "o": [[tür, enlem, boylam, ad, işletme?]], "y": [[ad, yol türü, enlem, boylam]] }`
— `o`: bütün POI'ler; `y`: adı olan yollar (aynı ad ~2 km'lik gözde bir kez, yolun ortasındaki nokta).

### Kutunun dışındaki güzergâhlar: `harita/kapsam.json` (ekleme, isteğe bağlı)
`{ "surum": 1, "k": [{ "ad", "r", "p": [[enlem, boylam], ...] }] }`: `kutu`nun dışında kendi haritamızın geçerli olduğu yerler. `p` çok noktaysa yolun iki yanında `r` metrelik şerit, tek noktaysa `r` yarıçaplı daire. Şeridin karoları her zamanki `karo/` klasöründedir ve `karolar` listesindedir; `kutu` değişmez (karo numaraları ona göredir). Caradar (v0.79) şeritte yol eşleme ve uyarıları buradan alır, yollarımızı OSM resminin üstüne çizer (zemin boyanmaz). Dosya yoksa yalnız `kutu` geçerlidir. Editör bu dosyaya dokunmaz. Yeni güzergâh: `araclar/v51_yol_ekle.mjs`.
**İlçe (`a`, isteğe bağlı, Caradar v0.80):** `"a": [{ "ad", "p": [[enlem, boylam], ...] }]` kapalı çokgen. Sınırın içi tamamen bizimdir: zemin, alanlar, binalar ve yollar kendi haritamızdan çizilir (kutunun içi gibi), dışında OSM kalır. Eski okuyucular bu alanı yok sayar. Yeni ilçe: `araclar/v52_ilce_ekle.mjs`. Bina numaraları (`bina/`) ayrı bir ad alanıdır; karo kayıtlarının numaralarıyla karşılaştırılmaz.
