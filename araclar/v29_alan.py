"""v0.29: Zemin alanlarını (park, orman, su, sanayi…) OSM'den bir kerelik al, karolara "a" olarak yaz.

Kullanım:  python v29_alan.py ../harita parca_klasoru
parca_klasoru: Overpass'tan "out geom" ile indirilmiş JSON dosyaları (harita kutusu parça parça).
Mevcut karoların yalnız "a" bölümü yazılır; yollar, uyarılar, tabelalar, POI'ler aynen kalır.
Türler js/alanlar.js ile aynı anahtarları kullanır. Yalnız bir kez çalıştırılır.
Yalnız dış sınırlar alınır (göl içindeki ada gibi delikler atlanır); köşeler ~2,5 m hassasiyetle sadeleştirilir.
"""
import json, math, os, sys, glob, re

out, parca = sys.argv[1], sys.argv[2]
meta = json.load(open(os.path.join(out, "meta.json"), encoding="utf-8"))
S, W, N, E = meta["kutu"]; KARO = meta["karo"]
K = 111320.0; CL = math.cos(math.radians((S + N) / 2))
EPS = 2.5      # sadeleştirme (metre)
ENAZ = 150     # bundan küçük alanlar alınmaz (m²)


def tur(t):
    if any(k.startswith(("disused:", "abandoned:", "was:", "construction")) for k in t): return None
    le, lu, na, am = t.get("leisure"), t.get("landuse"), t.get("natural"), t.get("amenity")
    if na == "water" or lu in ("reservoir", "basin") or t.get("waterway") == "riverbank": return "su"
    if le in ("park", "garden"): return "park"
    if le in ("pitch", "stadium", "sports_centre", "golf_course"): return "spor"
    if lu == "cemetery" or am == "grave_yard": return "mezarlik"
    if am in ("school", "university", "college", "kindergarten"): return "egitim"
    if am == "hospital": return "saglik"
    if lu == "military": return "askeri"
    if lu == "industrial": return "sanayi"
    if lu in ("commercial", "retail"): return "ticari"
    if lu == "forest" or na in ("wood", "scrub"): return "orman"
    if lu in ("grass", "meadow", "recreation_ground", "village_green"): return "tarla"
    return None


def halkalar(parcalar):
    """Uç uca eklenen yol parçalarından kapalı halkalar kur."""
    P = [list(p) for p in parcalar if len(p) >= 2]; R = []
    while P:
        h = P.pop()
        while h[0] != h[-1]:
            for i, q in enumerate(P):
                if q[0] == h[-1]: h += q[1:]
                elif q[-1] == h[-1]: h += q[::-1][1:]
                elif q[-1] == h[0]: h = q + h[1:]
                elif q[0] == h[0]: h = q[::-1] + h[1:]
                else: continue
                P.pop(i); break
            else: break
        if h[0] == h[-1] and len(h) >= 4: R.append(h)
    return R


def xy(p): return ((p[1] - W) * K * CL, (p[0] - S) * K)


def sade(pts):
    """Douglas-Peucker (kapalı halka, son nokta = ilk nokta)."""
    if len(pts) < 5: return pts
    Q = [xy(p) for p in pts]; keep = [False] * len(pts); keep[0] = keep[-1] = True
    # halkayı en uzak noktadan ikiye böl ki ilk/son nokta düz çizgi olmasın
    far = max(range(len(Q)), key=lambda i: (Q[i][0] - Q[0][0]) ** 2 + (Q[i][1] - Q[0][1]) ** 2); keep[far] = True
    st = [(0, far), (far, len(pts) - 1)]
    while st:
        a, b = st.pop()
        if b - a < 2: continue
        ax, ay = Q[a]; bx, by = Q[b]; dx, dy = bx - ax, by - ay; L = math.hypot(dx, dy)
        md, mi = -1, -1
        for i in range(a + 1, b):
            px, py = Q[i]
            d = abs(dy * (px - ax) - dx * (py - ay)) / L if L else math.hypot(px - ax, py - ay)
            if d > md: md, mi = d, i
        if md > EPS: keep[mi] = True; st += [(a, mi), (mi, b)]
    return [p for p, k in zip(pts, keep) if k]


def alan_m2(pts):
    Q = [xy(p) for p in pts]; s = 0
    for (x1, y1), (x2, y2) in zip(Q, Q[1:]): s += x1 * y2 - x2 * y1
    return abs(s) / 2


goruldu = set(); alanlar = []
for f in sorted(glob.glob(os.path.join(parca, "*.json"))):
    for el in json.load(open(f, encoding="utf-8")).get("elements", []):
        key = (el["type"], el["id"])
        if key in goruldu: continue
        goruldu.add(key)
        t = el.get("tags", {}); k = tur(t)
        if not k: continue
        if el["type"] == "way":
            g = [(round(p["lat"], 6), round(p["lon"], 6)) for p in el.get("geometry") or []]
            R = [g] if len(g) >= 4 and g[0] == g[-1] else []
        else:
            if t.get("type") not in ("multipolygon", "boundary"): continue
            R = halkalar([[(round(p["lat"], 6), round(p["lon"], 6)) for p in m.get("geometry") or []]
                          for m in el.get("members", []) if m.get("type") == "way" and m.get("role") in ("outer", "")])
        ad = (t.get("name:tr") or t.get("name") or "").strip()
        for h in R:
            if alan_m2(h) < ENAZ: continue
            h = sade(h)
            if len(h) < 4 or alan_m2(h) < ENAZ: continue
            h = h[:-1]
            # ilk köşe harita kutusu içinde olsun (alan o köşenin karosuna yazılır)
            ic = [i for i, p in enumerate(h) if S <= p[0] < N and W <= p[1] < E]
            if not ic: continue
            h = h[ic[0]:] + h[:ic[0]]
            alanlar.append({"t": k, "ad": ad, "p": h})

# aynı türde, aynı köşelerle iki kez gelenler (yol + ilişki) tek
tek = {}
for a in alanlar: tek.setdefault((a["t"], tuple(sorted(a["p"]))), a)
alanlar = list(tek.values())

files = {os.path.basename(f)[:-5]: f for f in glob.glob(os.path.join(out, "karo", "*.json"))}
nxt = 0
for f in files.values():
    j = json.load(open(f, encoding="utf-8"))
    for i, a, b in j["n"]: nxt = max(nxt, i) if i < 10**12 else nxt
    for kk in ("y", "u", "l", "o", "r", "a"):
        for e in j.get(kk, []):
            if e["id"] < 10**12: nxt = max(nxt, e["id"])
nxt += 1


def sayi(x): return str(int(x)) if x == int(x) else repr(x)


def dump(e):
    s = '{"id":' + str(e["id"]) + ',"t":' + json.dumps(e["t"])
    if e.get("ad"): s += ',"ad":' + json.dumps(e["ad"], ensure_ascii=False)
    if e.get("not"): s += ',"not":' + json.dumps(e["not"], ensure_ascii=False)
    return s + ',"p":[' + ",".join("[" + sayi(a) + "," + sayi(b) + "]" for a, b in e["p"]) + "]}"


by = {}
for a in sorted(alanlar, key=lambda a: (a["p"][0][0], a["p"][0][1])):
    key = f"{math.floor((a['p'][0][0] - S) / KARO)}_{math.floor((a['p'][0][1] - W) / KARO)}"
    if key not in files: continue
    a["id"] = nxt; nxt += 1
    by.setdefault(key, []).append(a)

yazilan = 0; say = {}
for key, f in files.items():
    txt = open(f, encoding="utf-8").read()
    txt = re.sub(r',"a":\[\n.*?\n\]\}\n$', "}\n", txt, flags=re.S)
    old = json.loads(txt).get("a", [])
    ab = sorted(old + by.get(key, []), key=lambda e: e["id"])
    if not ab: continue
    assert txt.endswith("]}\n")
    txt = txt[:-2] + ',"a":[\n' + ",\n".join(dump(e) for e in ab) + "\n]}\n"
    open(f, "w", encoding="utf-8").write(txt); yazilan += len(ab)
    for e in by.get(key, []): say[e["t"]] = say.get(e["t"], 0) + 1
print("Alan:", yazilan, dict(sorted(say.items(), key=lambda x: -x[1])))
