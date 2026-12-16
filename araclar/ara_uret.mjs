// harita/ara.json'u baştan üretir (editör her kayıtta zaten yazar; bu araç ilk kez ya da elle onarım için)
import fs from "fs"; import path from "path"; import { fileURLToPath } from "url";
const kok = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const { Veri } = await import(path.join(kok, "js/veri.js")); const { araIndex } = await import(path.join(kok, "js/ara.js"));
const v = new Veri(); v.meta = JSON.parse(fs.readFileSync(path.join(kok, "harita/meta.json"), "utf8"));
for (const k of v.meta.karolar) v.loadTile(JSON.parse(fs.readFileSync(path.join(kok, "harita/karo", k + ".json"), "utf8")));
v.finishLoad();
const txt = araIndex(v); fs.writeFileSync(path.join(kok, "harita/ara.json"), txt);
const j = JSON.parse(txt); console.log("POI", j.o.length, "yol adı", j.y.length, "boyut", (txt.length / 1024).toFixed(0) + " KB");
