"""v0.35: Binaları OSM'den bir kerelik al, harita/bina/{i}_{j}.json olarak yaz; liste harita/bina/liste.json.
(meta.json'a dokunulmaz: editör kaydederken meta.json'u kendisi yazar, eski açık sekme listeyi silmesin.)

Kullanım:  python v35_bina.py ../harita parca_klasoru
parca_klasoru: Overpass'tan 'way["building"](...);out ids geom;' ile indirilmiş JSON dosyaları.
Bina, ilk köşesinin karosuna yazılır. Biçim (yer kazanmak için tam sayı, milyonda bir derece, farklar):
  { "b": [[id, enlem0, boylam0, Δenlem1, Δboylam1, ...], ...] }   (halka kapalı: son köşe ilkine bağlanır, tekrar yazılmaz)
Köşeler ~0,5 m hassasiyetle sadeleştirilir, 12 m²'den küçükler alınmaz. Yalnız bir kez çalıştırılır.
"""
import json, math, os, sys, glob

out, parca = sys.argv[1], sys.argv[2]
mp = os.path.join(out, "meta.json")
meta = json.load(open(mp, encoding="utf-8"))
S, W, N, E = meta["kutu"]; KARO = meta["karo"]
K = 111320.0; CL = math.cos(math.radians((S + N) / 2))
EPS, ENAZ = 0.5, 12


def xy(p): return ((p[1] - W) * K * CL, (p[0] - S) * K)


def alan(pts):
    Q = [xy(p) for p in pts]; s = 0
    for (x1, y1), (x2, y2) in zip(Q, Q[1:] + Q[:1]): s += x1 * y2 - x2 * y1
    return abs(s) / 2


def sade(pts):  # kapalı halka (son = ilk tekrar edilmemiş) için Douglas-Peucker
    if len(pts) <= 4: return pts
    Q = [xy(p) for p in pts] + [xy(pts[0])]; n = len(Q); keep = [False] * n; keep[0] = keep[-1] = True
    far = max(range(n), key=lambda i: (Q[i][0] - Q[0][0]) ** 2 + (Q[i][1] - Q[0][1]) ** 2); keep[far] = True
    st = [(0, far), (far, n - 1)]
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
    return [p for p, k in zip(pts, keep[:-1]) if k]


# en büyük kimlik (yeni kimlikler bunun üstünden)
nxt = 0
for f in glob.glob(os.path.join(out, "karo", "*.json")):
    j = json.load(open(f, encoding="utf-8"))
    for e in j.get("n", []):
        if e[0] < 10**12: nxt = max(nxt, e[0])
    for kk in ("y", "u", "l", "o", "r", "a"):
        for e in j.get(kk, []):
            if e["id"] < 10**12: nxt = max(nxt, e["id"])
nxt += 1

gor = set(); by = {}
for f in sorted(glob.glob(os.path.join(parca, "*.json"))):
    for el in json.load(open(f, encoding="utf-8")).get("elements", []):
        if el.get("type") != "way" or el["id"] in gor: continue
        gor.add(el["id"])
        g = [(round(p["lat"], 6), round(p["lon"], 6)) for p in el.get("geometry") or []]
        if len(g) < 4 or g[0] != g[-1]: continue
        h = [p for i, p in enumerate(g[:-1]) if i == 0 or p != g[i - 1]]
        if len(h) < 3 or alan(h) < ENAZ: continue
        h = sade(h)
        if len(h) < 3: continue
        ic = [i for i, p in enumerate(h) if S <= p[0] < N and W <= p[1] < E]
        if not ic: continue
        h = h[ic[0]:] + h[:ic[0]]
        key = f"{math.floor((h[0][0] - S) / KARO)}_{math.floor((h[0][1] - W) / KARO)}"
        by.setdefault(key, []).append(h)

os.makedirs(os.path.join(out, "bina"), exist_ok=True)
toplam = 0
for key in sorted(by):
    L = sorted(by[key], key=lambda h: (h[0][0], h[0][1]))
    satir = []
    for h in L:
        q = [nxt]; nxt += 1; pl = plo = 0
        for la, lo in h:
            a, b = round(la * 1e6), round(lo * 1e6); q += [a - pl, b - plo]; pl, plo = a, b
        satir.append(json.dumps(q, separators=(",", ":")))
    open(os.path.join(out, "bina", key + ".json"), "w", encoding="utf-8").write('{"b":[\n' + ",\n".join(satir) + "\n]}\n")
    toplam += len(L)
open(os.path.join(out, "bina", "liste.json"), "w", encoding="utf-8").write(json.dumps({"bicim": "caradar-bina", "surum": 1, "karolar": sorted(by)}, indent=1) + "\n")
print(f"{toplam} bina, {len(by)} karo")
