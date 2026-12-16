#!/usr/bin/env python3
"""v0.39: POI'leri yeni alt türlere taşır (bir kerelik). Yalnız ada bakar; emin olmadığını genel türde bırakır.
Karo dosyalarında yalnız "o" satırları değişir (biçim aynı kalır). Kullanım: python3 araclar/v39_poi.py [--dene]"""
import json, glob, sys, collections, os
KOK = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "harita", "karo")

def kucuk(s):  # Türkçe küçük harf
    return s.replace("I", "ı").replace("İ", "i").lower()

OZEL_HAST = ["medicana", "memorial", "acıbadem", "bayındır", "lokman hekim", "medical park", "liv hospital", "güven hastanesi", "koru hastanesi",
             "ankara hospital", "özel", "yaşam hastanesi", "çankaya hastanesi", "kavaklıdere umut", "akay hastanesi", "mesa hastanesi", "batıgöz", "dünyagöz", "tobb etü"]

VAKIF = ["bilkent", "başkent üniversitesi", "atılım", "çankaya üniversitesi", "tobb", "ufuk üniversitesi", "lokman hekim", "ankara bilim",
         "yüksek ihtisas", "ostim teknik", "medipol", "türk hava kurumu", "ted üniversitesi", "atılım"]

def yeni(o):
    t, ad = o["t"], kucuk(o.get("ad") or "")
    s = "o" if ad.startswith("özel ") or " özel " in ad or "koleji" in ad or "kolej " in ad else None
    if not ad: return None
    if t == "okul":
        if "kütüphane" in ad: return ("kutuphane", None)
        if "dershane" in ad or "kurs merkezi" in ad or "etüt" in ad: return ("dershane", None)
        if s and ("okulu" in ad or "okulları" in ad) and "yüksekokul" not in ad: return ("okul", s)
        v = "v" if any(k in ad for k in VAKIF) else None
        if "fakülte" in ad: return ("fakulte", v)
        if "enstitü" in ad: return ("enstitu", v)
        if "üniversite" in ad: return ("universite", v)
        if "anaokul" in ad or "kreş" in ad or "anasınıf" in ad or "çocuk yuva" in ad: return ("anaokulu", s)
        il, orta, lise = "ilkokul" in ad, "ortaokul" in ad, "lise" in ad
        if lise and not il and not orta: return ("lise", s)
        if orta and not il and not lise: return ("ortaokul", s)
        if il and not orta and not lise: return ("ilkokul", s)
        return ("okul", s) if s else None
    if t == "hastane":
        if "diyaliz" in ad: return ("diyaliz", s)
        if "ağız ve diş" in ad or "ağız diş" in ad or "diş hastanesi" in ad: return ("adsm", None)
        if "aile sağlığı" in ad: return ("asm", None)
        if "şehir hastanesi" in ad: return ("sehirhast", None)
        if "eğitim ve araştırma" in ad: return ("egitimhast", None)
        if ("tıp merkezi" in ad or "poliklinik" in ad) and "hastane" not in ad: return ("tipmerkezi", None)
        if any(k in ad for k in OZEL_HAST): return ("ozelhast", None)
        if "üniversite" in ad or "tıp fakültesi" in ad: return ("univhast", None)
        if "devlet hastanesi" in ad: return ("devlethast", None)
        if ("tıp merkezi" in ad or "poliklinik" in ad) and "hastane" not in ad: return ("tipmerkezi", None)
        return None
    if t == "polis" and "jandarma" in ad: return ("jandarma", None)
    if t == "cami":
        if "mescid" in ad or "mescit" in ad: return ("mescit", None)
        if "kilise" in ad: return ("kilise", None)
    if t == "park":
        if "çocuk park" in ad: return ("cocukpark", None)
        if "milli park" in ad or "millî park" in ad: return ("millipark", None)
    if t == "otogar" and ("durağı" in ad or "durak" in ad or "hareket noktası" in ad): return ("durak", None)
    if t == "akaryakit" and ("lpg" in ad or "otogaz" in ad or "kadogaz" in ad or "aygaz" in ad or "ipragaz" in ad or "milangaz" in ad): return ("lpg", None)
    return None

dene = "--dene" in sys.argv
say, ornek, dosya = collections.Counter(), collections.defaultdict(list), 0
for f in sorted(glob.glob(os.path.join(KOK, "*.json"))):
    satirlar = open(f, encoding="utf-8").read().split("\n"); icinde, degisti = False, False
    for i, l in enumerate(satirlar):
        if l.startswith('"o":[') or l.endswith(',"o":['): icinde = True; continue
        if icinde and (l.startswith("]")): icinde = False; continue
        if not icinde: continue
        virgul = l.endswith(","); g = l[:-1] if virgul else l
        o = json.loads(g); r = yeni(o)
        if not r: continue
        nt, s = r
        if nt == o["t"] and (not s or o.get("s") == s): continue
        o2 = {}
        for k, v in o.items():  # sıra korunur; s, lg'den sonra (editörün yazdığı sıra)
            o2[k] = nt if k == "t" else v
        if s and "s" not in o2:
            o3 = {}
            for k, v in o2.items():
                if k == "not": o3["s"] = s
                o3[k] = v
            if "s" not in o3: o3["s"] = s
            o2 = o3
        satirlar[i] = json.dumps(o2, ensure_ascii=False, separators=(",", ":")) + ("," if virgul else "")
        say[o["t"] + " → " + nt + (" (özel)" if s else "")] += 1; degisti = True
        if len(ornek[nt]) < 4: ornek[nt].append(o.get("ad"))
    if degisti:
        dosya += 1
        if not dene: open(f, "w", encoding="utf-8").write("\n".join(satirlar))
for k, n in sorted(say.items(), key=lambda x: -x[1]): print(f"{n:5}  {k}")
print("toplam", sum(say.values()), "yer,", dosya, "karo dosyası", "(deneme, yazılmadı)" if dene else "yazıldı")
for k, v in ornek.items(): print(" ", k, v)
