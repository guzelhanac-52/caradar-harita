// v0.46: tek yönlü yoldaki uyarı/tabelaların yönünü yolun gidiş yönüne çevirir (bir kerelik). Kullanım: node araclar/v46_yon.mjs [--yaz]
import fs from "fs"; import path from "path"; import { fileURLToPath } from "url";
const kok = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const { Veri } = await import(path.join(kok, "js/veri.js")); const { dogruYon, tekGidis, tersMi } = await import(path.join(kok, "js/yon.js"));
const v = new Veri(); v.meta = JSON.parse(fs.readFileSync(path.join(kok, "harita/meta.json"), "utf8"));
const dos = k => path.join(kok, "harita/karo", k + ".json"), eski = new Map();
for (const k of v.meta.karolar) { const t = fs.readFileSync(dos(k), "utf8"); eski.set(k, t); v.loadTile(JSON.parse(t)); }
v.finishLoad();
let fark = 0; for (const [k, t] of v.serializeAll()) if (eski.get(k) !== t) fark++;
console.log("değişmeden yazınca farklı karo:", fark);
const say = {};
for (const p of [...v.e.values()]) {
  if (p.k === "u" && p.d != null && tersMi(p.yon, tekGidis(v, p.d))) console.log("ters (dokunulmadı)", p.t, p.lat, p.lon, p.yon);
  const g = dogruYon(v, p); if (g == null) continue;
  const d = p.yon == null ? "yönsüz" : "az sapmış"; say[d] = (say[d] || 0) + 1;
  v._set(Object.assign({}, p, { yon: g })); }
console.log(say);
let n = 0; for (const [k, t] of v.serializeAll()) if (eski.get(k) !== t) { n++; if (process.argv.includes("--yaz")) fs.writeFileSync(dos(k), t); }
console.log("değişen karo", n);
