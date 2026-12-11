"""v0.25: POI'leri (önemli yerler) OSM'den bir kerelik al, karolara "o" olarak yaz.

Kullanım:  python v25_poi.py ../harita [overpass.json]
overpass.json verilmezse Overpass'tan indirilir (harita kutusu içi).
Mevcut karoların yalnız "o" bölümü yazılır; yollar, uyarılar, tabelalar aynen kalır.
Türler js/nesneler.js ile aynı anahtarları kullanır. Yalnız bir kez çalıştırılır.
"""
import json, math, os, sys, glob, re, urllib.request, urllib.parse

out = sys.argv[1]
meta = json.load(open(os.path.join(out, "meta.json"), encoding="utf-8"))
S, W, N, E = meta["kutu"]; KARO = meta["karo"]

if len(sys.argv) > 2:
    data = json.load(open(sys.argv[2], encoding="utf-8"))
else:
    bb = f"{S},{W},{N},{E}"
    q = f"""[out:json][timeout:300];(
nwr["amenity"~"^(fuel|hospital|pharmacy|bus_station|police|school|place_of_worship|parking)$"]({bb});
nwr["aeroway"="aerodrome"]({bb});
nwr["railway"="station"]({bb});
nwr["shop"="mall"]({bb});
nwr["leisure"="park"]["name"]({bb});
);out center tags;"""
    url = "https://maps.mail.ru/osm/tools/overpass/api/interpreter"
    req = urllib.request.Request(url, data=urllib.parse.urlencode({"data": q}).encode(), headers={"User-Agent": "caradar-harita-araclar"})
    data = json.load(urllib.request.urlopen(req, timeout=400))

def tur(t):
    a = t.get("amenity"); ad = t.get("name:tr") or t.get("name")
    if any(k.startswith(("disused:", "abandoned:", "was:")) for k in t): return None
    if a == "fuel": return "akaryakit"
    if a == "hospital": return "hastane"
    if a == "pharmacy": return "eczane"
    if a == "bus_station": return "otogar" if ad else None
    if a == "police": return "polis"
    if a == "school": return "okul" if ad else None
    if a == "place_of_worship": return "cami" if t.get("religion") == "muslim" else None
    if a == "parking":
        if t.get("access") in ("private", "no", "customers"): return None
        if ad or t.get("parking") in ("multi-storey", "underground"): return "otopark"
        try: return "otopark" if int(t.get("capacity", "0")) >= 100 else None
        except ValueError: return None
    if t.get("aeroway") == "aerodrome": return "havalimani" if ad and (t.get("iata") or re.search(r"havaliman|havaalan|airport", ad, re.I)) else None
    if t.get("railway") == "station":
        if t.get("station") in ("subway", "light_rail") or t.get("subway") == "yes" or t.get("light_rail") == "yes": return "metro"
        return "tren"
    if t.get("shop") == "mall": return "avm" if ad else None
    if t.get("leisure") == "park": return "park"
    return None

K = 111320.0; CL = math.cos(math.radians(39.9))
def m(a, b): return math.hypot((a[1] - b[1]) * K * CL, (a[0] - b[0]) * K)

pois = []
for el in data["elements"]:
    t = el.get("tags", {}); k = tur(t)
    if not k: continue
    if el["type"] == "node": lat, lon = el["lat"], el["lon"]
    elif "center" in el: lat, lon = el["center"]["lat"], el["center"]["lon"]
    else: continue
    if not (S <= lat < N and W <= lon < E): continue
    ad = (t.get("name:tr") or t.get("name") or "").strip()
    pois.append({"t": k, "lat": round(lat, 6), "lon": round(lon, 6), "ad": ad, "_n": el["type"] == "node"})

# aynı türde ve aynı adda (ya da adsız) 60 m içindekiler tek
pois.sort(key=lambda p: (p["t"], not p["ad"], not p["_n"]))
G = {}; keep = []
for p in pois:
    c = (p["t"], int(p["lat"] * 1000), int(p["lon"] * 1000)); dup = False
    for di in (-1, 0, 1):
        for dj in (-1, 0, 1):
            for q in G.get((p["t"], c[1] + di, c[2] + dj), []):
                if m((p["lat"], p["lon"]), (q["lat"], q["lon"])) < 60 and (q["ad"] == p["ad"] or not p["ad"] or not q["ad"]): dup = True; break
            if dup: break
        if dup: break
    if dup: continue
    G.setdefault(c, []).append(p); keep.append(p)

files = {os.path.basename(f)[:-5]: f for f in glob.glob(os.path.join(out, "karo", "*.json"))}
nxt = 0
for f in files.values():
    j = json.load(open(f, encoding="utf-8"))
    for i, a, b in j["n"]: nxt = max(nxt, i) if i < 10**12 else nxt
    for kk in ("y", "u", "l", "o"):
        for e in j.get(kk, []):
            if e["id"] < 10**12: nxt = max(nxt, e["id"])
nxt += 1

by = {}
for p in sorted(keep, key=lambda p: (p["lat"], p["lon"])):
    key = f"{math.floor((p['lat'] - S) / KARO)}_{math.floor((p['lon'] - W) / KARO)}"
    if key not in files: continue
    o = {"id": nxt, "t": p["t"], "lat": p["lat"], "lon": p["lon"]}; nxt += 1
    if p["ad"]: o["ad"] = p["ad"]
    by.setdefault(key, []).append(o)

def dump(o): return json.dumps(o, ensure_ascii=False, separators=(",", ":"))
yazilan = 0
for key, f in files.items():
    txt = open(f, encoding="utf-8").read()
    txt = re.sub(r',"o":\[\n.*?\n\]\}\n$', "}\n", txt, flags=re.S)
    old = json.loads(txt).get("o", [])
    ob = sorted(old + by.get(key, []), key=lambda e: e["id"])
    if not ob: continue
    assert txt.endswith("]}\n")
    txt = txt[:-2] + ',"o":[\n' + ",\n".join(dump({k: e[k] for k in ("id", "t", "lat", "lon", "ad", "lg", "not") if e.get(k) not in (None, "")}) for e in ob) + "\n]}\n"
    open(f, "w", encoding="utf-8").write(txt); yazilan += len(ob)

say = {}
for ps in by.values():
    for p in ps: say[p["t"]] = say.get(p["t"], 0) + 1
print("POI:", yazilan, dict(sorted(say.items(), key=lambda x: -x[1])))
