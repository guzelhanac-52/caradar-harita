"""v0.9: uyarıları ve tabelaları yol noktalarına bağla (alan "d" = nokta kimliği).

Kullanım:  python v09_bagla.py ../harita
Her uyarı/tabela için:
  - 3 m içinde bir yol noktası varsa ona bağlanır,
  - yoksa 25 m içindeki en yakın yol parçasının üstüne yeni nokta açılır ve ona bağlanır,
  - daha uzaktaysa dokunulmaz ve listelenir.
Uyarının konumu bağlandığı noktanın konumu olur. Yalnız bir kez çalıştırılır.
"""
import json, math, os, sys, glob

out = sys.argv[1]
meta = json.load(open(os.path.join(out, "meta.json"), encoding="utf-8"))
S, W = meta["kutu"][0], meta["kutu"][1]; KARO = meta["karo"]
TAG_ORDER = ["tur", "bag", "ad", "no", "serit", "hiz", "gen", "tek", "donel", "kopru", "tunel"]
tiles = {os.path.basename(f)[:-5]: json.load(open(f, encoding="utf-8")) for f in glob.glob(os.path.join(out, "karo", "*.json"))}
nodes = {}
for t in tiles.values():
    for i, a, b in t["n"]: nodes[i] = [a, b]
ways = {}
for t in tiles.values():
    for y in t["y"]: ways[y["id"]] = y
nxt = max(i for i in nodes if i < 10**12)
for t in tiles.values():
    for k in ("y", "u", "l", "o"):
        for e in t.get(k, []):
            if e["id"] < 10**12: nxt = max(nxt, e["id"])
nxt += 1

K = 111320.0; CL = math.cos(math.radians(39.9))
def xy(lat, lon): return lon * K * CL, lat * K
G = 40.0  # ızgara gözü (m)
def cell(x, y): return (int(x // G), int(y // G))
ngrid, sgrid = {}, {}
yolda = set()
for y in ways.values():
    for j in range(len(y["n"]) - 1):
        a, b = y["n"][j], y["n"][j + 1]
        if a not in nodes or b not in nodes: continue
        ax, ay = xy(*nodes[a]); bx, by = xy(*nodes[b])
        for cx in range(int(min(ax, bx) // G), int(max(ax, bx) // G) + 1):
            for cy in range(int(min(ay, by) // G), int(max(ay, by) // G) + 1):
                sgrid.setdefault((cx, cy), []).append((y["id"], j))
    yolda.update(y["n"])
for i in yolda:
    if i in nodes: ngrid.setdefault(cell(*xy(*nodes[i])), []).append(i)

def yakin_nokta(x, y, r):
    cx, cy = cell(x, y); best, bd = None, r
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for i in ngrid.get((cx + dx, cy + dy), []):
                nx, ny = xy(*nodes[i]); d = math.hypot(nx - x, ny - y)
                if d < bd: best, bd = i, d
    return best, bd
def yakin_parca(x, y, r):
    cx, cy = cell(x, y); best, bd = None, r
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for wid, j in sgrid.get((cx + dx, cy + dy), []):
                n = ways[wid]["n"]; ax, ay = xy(*nodes[n[j]]); bx, by = xy(*nodes[n[j + 1]])
                vx, vy = bx - ax, by - ay; L = vx * vx + vy * vy
                t = 0 if not L else max(0, min(1, ((x - ax) * vx + (y - ay) * vy) / L))
                px, py = ax + t * vx, ay + t * vy; d = math.hypot(px - x, py - y)
                if d < bd: best, bd = (wid, j, t, px, py), d
    return best, bd

eklenecek = {}  # (yol, parça) -> [(t, nokta id)]
sonuc = {"noktaya": 0, "yeni_nokta": 0, "uzak": 0, "zaten": 0}; uzak = []
for t in tiles.values():
    for k in ("u", "l"):
        for e in t.get(k, []):
            if e.get("d") in nodes: sonuc["zaten"] += 1; continue
            x, y = xy(e["lat"], e["lon"])
            nid, d = yakin_nokta(x, y, 3.0)
            if nid is None:
                p, d = yakin_parca(x, y, 25.0)
                if p is None:
                    sonuc["uzak"] += 1; uzak.append((k, e["id"], e.get("t", "tabela"), e["lat"], e["lon"])); continue
                wid, j, tt, px, py = p
                n = ways[wid]["n"]
                if tt < 0.02 or tt > 0.98: nid = n[j] if tt < 0.5 else n[j + 1]
                else:
                    liste = eklenecek.setdefault((wid, j), [])
                    es = next((q for q in liste if abs(q[0] - tt) * math.hypot(*[a - b for a, b in zip(xy(*nodes[n[j]]), xy(*nodes[n[j + 1]]))]) < 2), None)
                    if es: nid = es[1]
                    else:
                        nid = nxt; nxt += 1
                        nodes[nid] = [round(py / K, 6), round(px / (K * CL), 6)]
                        liste.append((tt, nid)); ngrid.setdefault(cell(px, py), []).append(nid)
                        sonuc["yeni_nokta"] += 1
            else: sonuc["noktaya"] += 1
            e["d"] = nid; e["lat"], e["lon"] = nodes[nid]

# yeni noktaları yollara yerleştir (aynı parçadakileri sırayla)
yeni = set()
by_way = {}
for (wid, j), liste in eklenecek.items(): by_way.setdefault(wid, []).append((j, sorted(liste)))
for wid, parcalar in by_way.items():
    n = ways[wid]["n"]
    for j, liste in sorted(parcalar, reverse=True):
        n[j + 1:j + 1] = [nid for _, nid in liste]
        yeni.update(nid for _, nid in liste)
def karo(lat, lon):
    k = f"{math.floor((lat - S) / KARO)}_{math.floor((lon - W) / KARO)}"
    return tiles.setdefault(k, {"n": [], "y": [], "u": [], "l": []})
for nid in yeni: karo(*nodes[nid])["n"].append([nid, *nodes[nid]])
# uyarı/tabela kendi konumunun karosunda durur
tasinan = 0
for k0, t in list(tiles.items()):
    for k in ("u", "l"):
        kal = []
        for e in t.get(k, []):
            k1 = f"{math.floor((e['lat'] - S) / KARO)}_{math.floor((e['lon'] - W) / KARO)}"
            if k1 == k0: kal.append(e)
            else: karo(e["lat"], e["lon"]).setdefault(k, []).append(e); tasinan += 1
        t[k] = kal
print(sonuc, "karo değiştiren:", tasinan)
for u in uzak: print("  uzak:", u)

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
             '"u":[\n' + ",\n".join(dump(pick(e, ["id", "t", "lat", "lon", "d", "yon", "hiz", "not"])) for e in u) + "\n]",
             '"l":[\n' + ",\n".join(dump(pick(e, ["id", "lat", "lon", "d", "yon", "c", "r", "not"])) for e in l) + "\n]"]
    if ob: parts.append('"o":[\n' + ",\n".join(dump(pick(e, ["id", "t", "lat", "lon", "not"])) for e in ob) + "\n]")
    with open(os.path.join(out, "karo", k + ".json"), "w", encoding="utf-8") as f: f.write(",".join(parts) + "}\n")
meta["karolar"] = sorted(tiles)
with open(os.path.join(out, "meta.json"), "w", encoding="utf-8") as f: f.write(json.dumps(meta, ensure_ascii=False, indent=1) + "\n")
print(len(tiles), "karo yazıldı")
