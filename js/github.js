/* GitHub deposundan harita okuma ve yazma.
   Okuma: son commit'in kimliğiyle (sha) raw.githubusercontent.com'dan — önbellek eski sürüm vermez.
   Yazma: Git Data API ile yalnız değişen karolar tek commit olarak yazılır. */

const API = "https://api.github.com";

export class Depo {
  constructor(cfg) { this.cfg = cfg; }
  get yol() { return `${this.cfg.owner}/${this.cfg.repo}`; }

  async req(method, url, body) {
    const h = { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };
    if (this.cfg.token) h.Authorization = "Bearer " + this.cfg.token;
    if (body) h["Content-Type"] = "application/json";
    let r;
    try { r = await fetch(API + url, { method, headers: h, body: body ? JSON.stringify(body) : undefined, cache: "no-store" }); }
    catch (e) { throw new Error("GitHub'a ulaşılamadı (internet bağlantısı?)"); }
    if (!r.ok) {
      let m = ""; try { m = (await r.json()).message || ""; } catch (e) { }
      if (r.status === 401) throw new Error("GitHub anahtarı geçersiz veya süresi dolmuş.");
      if (r.status === 403 && /rate limit/i.test(m)) throw new Error("GitHub istek sınırı doldu. Ayarlardan anahtar girersen sınır kalkar.");
      if (r.status === 403 || r.status === 404) throw new Error(`Depoya erişim yok (${this.yol}). Anahtarın bu depoya "Contents: Read and write" izni olmalı. ${m}`);
      if (r.status === 409 || r.status === 422) { const e = new Error("Depo bu arada değişti: " + m); e.conflict = true; throw e; }
      throw new Error(`GitHub hatası ${r.status}: ${m}`);
    }
    return r.status === 204 ? null : r.json();
  }

  // dalın son commit'i ve ağacı (dosya yolu -> blob sha)
  async son() {
    const c = await this.req("GET", `/repos/${this.yol}/commits/${encodeURIComponent(this.cfg.branch)}`);
    return { sha: c.sha, tree: c.commit.tree.sha };
  }
  async agac(treeSha) {
    const t = await this.req("GET", `/repos/${this.yol}/git/trees/${treeSha}?recursive=1`);
    this._agac = t.tree;
    const m = new Map(); const pre = this.cfg.path.replace(/\/$/, "") + "/";
    for (const e of t.tree) if (e.type === "blob" && e.path.startsWith(pre)) m.set(e.path, e.sha);
    return m;
  }
  async dosya(sha, path) {
    // herkese açık depo: raw adresi (CDN, hızlı). Olmazsa API ile.
    try {
      const r = await fetch(`https://raw.githubusercontent.com/${this.yol}/${sha}/${path}`);
      if (r.ok) return await r.text();
    } catch (e) { }
    const h = { Accept: "application/vnd.github.raw" }; if (this.cfg.token) h.Authorization = "Bearer " + this.cfg.token;
    const r = await fetch(`${API}/repos/${this.yol}/contents/${path}?ref=${sha}`, { headers: h });
    if (!r.ok) throw new Error(`${path} okunamadı (${r.status})`);
    return r.text();
  }

  /* Caradar'dan gelen kullanıcı bildirimleri: bildirim/*.json (her bildirim ayrı dosya) */
  async bildirimListe(treeSha) {
    if (!this._agac) await this.agac(treeSha);
    return this._agac.filter(e => e.type === "blob" && /^bildirim\/[^/]+\.json$/.test(e.path)).map(e => ({ path: e.path, sha: e.sha }));
  }
  async bildirimSil(path, sha) {
    if (!this.cfg.token) throw new Error("Silmek için Ayarlar'dan GitHub anahtarı gir.");
    await this.req("DELETE", `/repos/${this.yol}/contents/${path}`, { message: "Bildirim silindi: " + path.split("/").pop(), sha, branch: this.cfg.branch });
  }

    /* Caradar'a aktar: hedef klasörü verilen dosyalarla birebir aynı yap (fark olanlar yazılır, fazlalar silinir) */
  async aktar(files, mesaj, ilerle) {
    if (!this.cfg.token) throw new Error("Aktarmak için Ayarlar'dan GitHub anahtarı gir.");
    const head = await this.son(); const now = await this.agac(head.tree);
    const pre = this.cfg.path.replace(/\/$/, "") + "/";
    const list = [];
    for (const [p, txt] of files) if (now.get(p) !== await gitSha(txt)) list.push([p, txt]);
    const tree = [];
    for (const p of now.keys()) if (p.startsWith(pre + "karo/") && !files.has(p)) tree.push({ path: p, mode: "100644", type: "blob", sha: null });
    if (!list.length && !tree.length) return { sha: head.sha, yazilan: 0, ayni: true };
    let i = 0, n = 0;
    const work = async () => { while (i < list.length) { const [p, txt] = list[i++]; const b = await this.req("POST", `/repos/${this.yol}/git/blobs`, { content: txt, encoding: "utf-8" }); tree.push({ path: p, mode: "100644", type: "blob", sha: b.sha }); ilerle && ilerle(++n, list.length); } };
    await Promise.all([work(), work(), work(), work()]);
    const t = await this.req("POST", `/repos/${this.yol}/git/trees`, { base_tree: head.tree, tree });
    const c = await this.req("POST", `/repos/${this.yol}/git/commits`, { message: mesaj, tree: t.sha, parents: [head.sha] });
    await this.req("PATCH", `/repos/${this.yol}/git/refs/heads/${encodeURIComponent(this.cfg.branch)}`, { sha: c.sha, force: false });
    return { sha: c.sha, yazilan: list.length };
  }

  /* files: Map(yol -> metin | null(sil)); base: Map(yol -> yüklediğimiz blob sha) */
  async yaz(files, base, mesaj, ilerle) {
    if (!this.cfg.token) throw new Error("Kaydetmek için Ayarlar'dan GitHub anahtarı gir.");
    const head = await this.son();
    // çakışma denetimi: yazacağımız dosyalar başka cihazdan değişmiş mi?
    const now = await this.agac(head.tree);
    const cakisan = [];
    for (const p of files.keys()) if ((now.get(p) || null) !== (base.get(p) || null) && !p.endsWith("/meta.json") && !p.startsWith("bildirim/")) cakisan.push(p);
    const tum = new Set((this._agac || []).map(e => e.path));
    if (cakisan.length) { const e = new Error(`Bu karolar başka bir cihazdan değiştirilmiş: ${cakisan.map(p => p.split("/").pop()).join(", ")}. Haritayı yeniden yükle (değişikliklerin taslakta saklı kalır).`); e.conflict = true; throw e; }
    const tree = []; const shas = new Map(); let i = 0;
    const list = [...files.entries()];
    const work = async () => {
      while (i < list.length) {
        const [p, txt] = list[i++];
        if (txt == null) { if (tum.has(p)) tree.push({ path: p, mode: "100644", type: "blob", sha: null }); shas.set(p, null); continue; }
        const b = await this.req("POST", `/repos/${this.yol}/git/blobs`, { content: txt, encoding: "utf-8" });
        tree.push({ path: p, mode: "100644", type: "blob", sha: b.sha }); shas.set(p, b.sha);
        ilerle && ilerle(shas.size, list.length);
      }
    };
    await Promise.all([work(), work(), work(), work()]);
    const t = await this.req("POST", `/repos/${this.yol}/git/trees`, { base_tree: head.tree, tree });
    const c = await this.req("POST", `/repos/${this.yol}/git/commits`, { message: mesaj, tree: t.sha, parents: [head.sha] });
    await this.req("PATCH", `/repos/${this.yol}/git/refs/heads/${encodeURIComponent(this.cfg.branch)}`, { sha: c.sha, force: false });
    return { sha: c.sha, shas };
  }
}

// Test / çevrimdışı: haritayı aynı siteden (../harita) oku. Adres sonuna ?yerel ekle.
export class YerelDepo {
  constructor(cfg) { this.cfg = cfg; }
  get yol() { return "yerel"; }
  async son() { return { sha: "yerel", tree: "yerel" }; }
  async agac() {
    const P = this.cfg.path, meta = JSON.parse(await this.dosya("", `${P}/meta.json`));
    const m = new Map([[`${P}/meta.json`, "y"], ...meta.karolar.map(k => [`${P}/karo/${k}.json`, "y"])]);
    try { const j = JSON.parse(await this.dosya("", `${P}/bina/liste.json`)); m.set(`${P}/bina/liste.json`, "y"); for (const k of j.karolar || []) m.set(`${P}/bina/${k}.json`, "y"); } catch (e) { }
    return m;
  }
  async dosya(sha, path) { const r = await fetch("./" + path, { cache: "no-store" }); if (!r.ok) throw new Error(path + " okunamadı"); return r.text(); }
  async req() { throw new Error("Yerel modda GitHub kullanılmaz"); }
  async bildirimListe() { return []; }
  async bildirimSil() { }
  async yaz() { throw new Error("Yerel modda (?yerel) kaydedilmez. Adresten ?yerel kısmını kaldır."); }
}

// git'in dosya kimliği (blob sha1): aynı içerik yeniden yüklenmesin
export async function gitSha(txt) {
  const b = new TextEncoder().encode(txt), h = new TextEncoder().encode(`blob ${b.length}\0`);
  const all = new Uint8Array(h.length + b.length); all.set(h); all.set(b, h.length);
  const d = new Uint8Array(await crypto.subtle.digest("SHA-1", all));
  return [...d].map(x => x.toString(16).padStart(2, "0")).join("");
}
