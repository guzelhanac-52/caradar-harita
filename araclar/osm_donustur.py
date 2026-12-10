"""Ankara yol verisini OSM özütünden BİR KEZ alıp Caradar harita biçimine çevirir.

Kullanım (pyosmium gerekli):
    python osm_donustur.py central_anatolia-latest.osm.pbf ../../harita

Bu betik yalnız ilk veriyi oluşturmak içindir. Sonrasında harita tamamen
düzenleyiciyle (editor/) yönetilir; OSM ile bağlantı yoktur.
"""
import json, math, os, re, sys, datetime
import osmium

S, W, N, E = 39.75, 32.50, 40.08, 33.05          # Ankara kent alanı
KARO = 0.05                                       # karo boyu (derece)
# v0.2 türleri (özel iç yol ve toprak yol için araclar/v02_turler.py'ye bakın)
HW = {"motorway": "otoyol", "trunk": "sehirlerarasi", "primary": "anacadde", "secondary": "cadde",
      "tertiary": "cadde", "unclassified": "sokak", "residential": "sokak",
      "living_street": "sokak", "service": "icyol"}
LINK = {k + "_link": v for k, v in HW.items() if k in ("motorway", "trunk", "primary", "secondary", "tertiary")}
BADSVC = {"parking_aisle", "driveway", "drive-through", "emergency_access"}

def inb(a, b): return S <= a <= N and W <= b <= E
def num(v, cast=float):
    if v is None: return None
    m = re.match(r"^\s*(\d+(?:[.,]\d+)?)\s*(m|km/h|kmh)?\s*$", v)
    if not m: return None
    x = cast(float(m.group(1).replace(",", ".")))
    return x if x > 0 else None

ways, nodes, pts = [], {}, []
for o in osmium.FileProcessor(sys.argv[1]).with_locations():
    if o.is_node():
        t = o.tags
        if not o.location.valid() or not inb(o.location.lat, o.location.lon): continue
        hw, tc = t.get("highway"), t.get("traffic_calming")
        if hw == "speed_camera" or hw == "traffic_signals" or tc:
            pts.append((o.location.lat, o.location.lon, hw, tc, dict(t)))
    elif o.is_way():
        t = o.tags; hw = t.get("highway")
        if hw not in HW and hw not in LINK: continue
        if t.get("area") == "yes" or t.get("service") in BADSVC or t.get("access") in ("private", "no"): continue
        locs = [(n.ref, n.location.lat, n.location.lon) for n in o.nodes if n.location.valid()]
        if len(locs) < 2 or not any(inb(a, b) for _, a, b in locs): continue
        for r, a, b in locs: nodes[r] = (round(a, 6), round(b, 6))
        ways.append(([r for r, _, _ in locs], dict(t)))

# yeni, bize ait numaralar: noktalar 1.., sonra yollar, uyarılar
nid = {}
for wn, _ in ways:
    for r in wn:
        if r not in nid: nid[r] = len(nid) + 1
nxt = len(nid) + 1
kar = {}
def karo(lat, lon):
    k = f"{math.floor((lat - S) / KARO)}_{math.floor((lon - W) / KARO)}"
    return kar.setdefault(k, {"n": [], "y": [], "u": [], "l": []})
for r, i in nid.items():
    a, b = nodes[r]; karo(a, b)["n"].append([i, a, b])
for wn, t in ways:
    hw = t["highway"]
    y = {"id": nxt, "n": [nid[r] for r in wn], "tur": HW.get(hw) or LINK[hw]}
    nxt += 1
    if hw in LINK: y["bag"] = 1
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
    if t.get("junction") == "roundabout": y["donel"] = 1
    if t.get("bridge") not in (None, "no"): y["kopru"] = 1
    if t.get("tunnel") not in (None, "no"): y["tunel"] = 1
    a, b = nodes[wn[0]]; karo(a, b)["y"].append(y)
for lat, lon, hw, tc, t in pts:
    u = {"id": nxt, "lat": round(lat, 6), "lon": round(lon, 6)}; nxt += 1
    if hw == "speed_camera":
        u["t"] = "radar"; v = num(t.get("maxspeed"), int)
        if v: u["hiz"] = v
    elif hw == "traffic_signals": u["t"] = "isik"
    else: u["t"] = "kasis"
    d = num(t.get("direction"), int)
    if d is not None and 0 <= d < 360: u["yon"] = d
    karo(lat, lon)["u"].append(u)

out = sys.argv[2]; os.makedirs(os.path.join(out, "karo"), exist_ok=True)
for k, v in kar.items():
    with open(os.path.join(out, "karo", k + ".json"), "w", encoding="utf-8") as f:
        json.dump(v, f, ensure_ascii=False, separators=(",", ":"))
meta = {"bicim": "caradar-harita", "surum": 1, "ad": "Ankara", "kutu": [S, W, N, E], "karo": KARO,
        "karolar": sorted(kar), "guncelleme": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"),
        "ilkVeri": "OpenStreetMap katkıcıları (ODbL), " + datetime.date.today().isoformat() + " tarihinde bir kez alındı"}
with open(os.path.join(out, "meta.json"), "w", encoding="utf-8") as f:
    json.dump(meta, f, ensure_ascii=False, indent=1)
print(len(nid), "nokta,", len(ways), "yol,", len(pts), "uyarı,", len(kar), "karo")
