"""v0.2: yol türlerini yeni listeye çevir; özel iç yolları ve toprak yolları ilk OSM özütünden BİR KEZ ekle.

Kullanım (pyosmium gerekli, ilk aktarımda kullanılan aynı özüt dosyası):
    python v02_turler.py central_anatolia-latest.osm.pbf ../harita

İlk aktarımdaki nokta numaraları aynı dosyadan aynı sırayla yeniden üretilir; böylece yeni yollar
mevcut yollara ortak noktalardan (kavşak) bağlanır. Yalnız bir kez çalıştırılır.
"""
import json, math, os, re, sys, glob
import osmium

S, W, N, E = 39.75, 32.50, 40.08, 33.05
HW = {"motorway", "trunk", "primary", "secondary", "tertiary", "unclassified", "residential", "living_street", "service"}
LINK = {"motorway_link", "trunk_link", "primary_link", "secondary_link", "tertiary_link"}
BADSVC = {"parking_aisle", "driveway", "drive-through", "emergency_access"}
ESKI = {"otoyol": "otoyol", "ekspres": "sehirlerarasi", "ana": "anacadde", "ikincil": "cadde", "ucuncul": "cadde",
        "yerel": "sokak", "konut": "sokak", "yasam": "sokak", "servis": "icyol"}
TAG_ORDER = ["tur", "bag", "ad", "no", "serit", "hiz", "gen", "tek", "donel", "kopru", "tunel"]

def inb(a, b): return S <= a <= N and W <= b <= E
def num(v, cast=float):
    if v is None: return None
    m = re.match(r"^\s*(\d+(?:[.,]\d+)?)\s*(m|km/h|kmh)?\s*$", v)
    if not m: return None
    x = cast(float(m.group(1).replace(",", ".")))
    return x if x > 0 else None

pbf, out = sys.argv[1], sys.argv[2]
meta = json.load(open(os.path.join(out, "meta.json"), encoding="utf-8"))
KARO = meta["karo"]
tiles = {}
for f in glob.glob(os.path.join(out, "karo", "*.json")):
    tiles[os.path.basename(f)[:-5]] = json.load(open(f, encoding="utf-8"))
nodes = {}
for t in tiles.values():
    for i, a, b in t["n"]: nodes[i] = (a, b)

# 1) türleri çevir
say = {}
for t in tiles.values():
    for y in t["y"]:
        if y["tur"] in ESKI: y["tur"] = ESKI[y["tur"]]
        say[y["tur"]] = say.get(y["tur"], 0) + 1
print("çevrildi:", say)

# 2) OSM özütünden: ilk aktarımın numaralarını yeniden üret + yeni yolları topla
nid, yeni, kontrol = {}, [], {"ayni": 0, "farkli": 0}
for o in osmium.FileProcessor(pbf).with_locations():
    if not o.is_way(): continue
    t = o.tags; hw = t.get("highway")
    locs = [(n.ref, round(n.location.lat, 6), round(n.location.lon, 6)) for n in o.nodes if n.location.valid()]
    if len(locs) < 2 or not any(inb(a, b) for _, a, b in locs): continue
    drivable = hw in HW or hw in LINK
    if drivable and t.get("area") != "yes" and t.get("service") not in BADSVC and t.get("access") not in ("private", "no"):
        for r, a, b in locs:
            if r not in nid:
                nid[r] = len(nid) + 1                      # ilk aktarımla aynı sıra
                p = nodes.get(nid[r])                      # doğrulama: aynı yerde mi?
                if p and (abs(p[0] - a) > 2e-6 or abs(p[1] - b) > 2e-6): kontrol["farkli"] += 1
                elif p: kontrol["ayni"] += 1
        continue
    if t.get("area") == "yes": continue
    if drivable and t.get("access") in ("private", "no"):
        yeni.append(("ozelicyol", hw in LINK, locs, dict(t)))
    elif hw == "track" and t.get("access") not in ("private", "no"):
        yeni.append(("toprak", False, locs, dict(t)))

print("numara doğrulaması:", kontrol)
if kontrol["farkli"] > 50: sys.exit("Numaralar ilk aktarımla uyuşmuyor; farklı bir özüt dosyası mı?")
nxt = max(i for i in nodes if i < 10**12)
for t in tiles.values():
    for k in ("y", "u", "l", "o"):
        for e in t.get(k, []):
            if e["id"] < 10**12: nxt = max(nxt, e["id"])
nxt += 1
def karo(lat, lon):
    k = f"{math.floor((lat - S) / KARO)}_{math.floor((lon - W) / KARO)}"
    return tiles.setdefault(k, {"n": [], "y": [], "u": [], "l": []})

eklenen = {"ozelicyol": 0, "toprak": 0}; bagli = 0; uyusmaz = 0
for tur, link, locs, t in yeni:
    ids = []
    for r, a, b in locs:
        if r in nid and nid[r] in nodes:
            i = nid[r]; pa, pb = nodes[i]
            if abs(pa - a) > 2e-6 or abs(pb - b) > 2e-6: uyusmaz += 1
            bagli += 1
        elif r in nid:
            i = nid[r]  # kullanıcı silmiş olabilir: yeniden ekle
            nodes[i] = (a, b); karo(a, b)["n"].append([i, a, b])
        else:
            i = nxt; nxt += 1; nid[r] = i; nodes[i] = (a, b); karo(a, b)["n"].append([i, a, b])
        if not ids or ids[-1] != i: ids.append(i)
    if len(ids) < 2: continue
    y = {"id": nxt, "n": ids, "tur": tur}; nxt += 1
    if link: y["bag"] = 1
    if t.get("name"): y["ad"] = t["name"]
    if t.get("ref"): y["no"] = t["ref"]
    v = num(t.get("lanes"), int)
    if v: y["serit"] = v
    v = num(t.get("maxspeed"), int)
    if v: y["hiz"] = v
    v = num(t.get("width"))
    if v: y["gen"] = v
    if t.get("oneway") in ("yes", "1", "true"): y["tek"] = 1
    elif t.get("oneway") == "-1": y["tek"] = -1
    if t.get("bridge") not in (None, "no"): y["kopru"] = 1
    if t.get("tunnel") not in (None, "no"): y["tunel"] = 1
    a, b = nodes[ids[0]]; karo(a, b)["y"].append(y); eklenen[tur] += 1
print("eklendi:", eklenen, "mevcut noktaya bağlanan:", bagli, "konumu uyuşmayan:", uyusmaz)

# 3) düzenleyicinin biçiminde yaz (kaydetmede gereksiz fark çıkmasın)
def dump(o): return json.dumps(o, ensure_ascii=False, separators=(",", ":"))
def way(y):
    o = {"id": y["id"], "n": y["n"]}
    for k in TAG_ORDER:
        if y.get(k) not in (None, ""): o[k] = y[k]
    for k in sorted(y):
        if k not in o and y[k] not in (None, ""): o[k] = y[k]
    return o
def pick(e, keys): return {k: e[k] for k in keys if e.get(k) not in (None, "")}
for k, t in tiles.items():
    t["n"].sort(key=lambda e: e[0]); t["y"].sort(key=lambda e: e["id"])
    u = sorted(t.get("u", []), key=lambda e: e["id"]); l = sorted(t.get("l", []), key=lambda e: e["id"]); ob = sorted(t.get("o", []), key=lambda e: e["id"])
    parts = ['{"n":[\n' + ",\n".join(dump(e) for e in t["n"]) + "\n]",
             '"y":[\n' + ",\n".join(dump(way(e)) for e in t["y"]) + "\n]",
             '"u":[\n' + ",\n".join(dump(pick(e, ["id", "t", "lat", "lon", "yon", "hiz", "not"])) for e in u) + "\n]",
             '"l":[\n' + ",\n".join(dump(pick(e, ["id", "lat", "lon", "yon", "c", "r", "not"])) for e in l) + "\n]"]
    if ob: parts.append('"o":[\n' + ",\n".join(dump(pick(e, ["id", "t", "lat", "lon", "not"])) for e in ob) + "\n]")
    with open(os.path.join(out, "karo", k + ".json"), "w", encoding="utf-8") as f: f.write(",".join(parts) + "}\n")
meta["karolar"] = sorted(tiles)
with open(os.path.join(out, "meta.json"), "w", encoding="utf-8") as f: f.write(json.dumps(meta, ensure_ascii=False, indent=1) + "\n")
print(len(tiles), "karo yazıldı")
