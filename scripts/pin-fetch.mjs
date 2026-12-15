/**
 * Baixa a imagem original de pins do Pinterest (lê só o <head> da página
 * para achar o og:image). Uso:
 *   node scripts/pin-fetch.mjs <candidatos.json> <pasta-saida>
 * candidatos.json: { "<id-do-sabor>": ["https://www.pinterest.com/pin/…", …] }
 * Gera <pasta>/<id>__<n>.<ext> e <pasta>/manifest.json (pin → imagem).
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";

const [listPath, out] = process.argv.slice(2);
const UA = "ConceptSiteAssetFetcher/1.0 (local development; node fetch)";
const list = JSON.parse(await readFile(listPath, "utf8"));
await mkdir(out, { recursive: true });
const manifestPath = `${out}/manifest.json`;
const manifest = existsSync(manifestPath) ? JSON.parse(await readFile(manifestPath, "utf8")) : {};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** lê a página aos poucos e para assim que achar o og:image */
async function ogImage(url) {
  const res = await fetch(url, { headers: { "user-agent": UA, "accept-language": "pt-BR,en;q=0.8" }, redirect: "follow" });
  if (!res.ok || !res.body) throw new Error(`página ${res.status}`);
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let html = "";
  try {
    while (html.length < 2_500_000) {
      const { done, value } = await reader.read();
      if (done) break;
      html += dec.decode(value, { stream: true });
      const m = html.match(/<meta[^>]+content="(https:\/\/i\.pinimg\.com\/[^"]+)"[^>]*og:image"/) || html.match(/property="og:image"[^>]*content="(https:\/\/i\.pinimg\.com\/[^"]+)"/);
      if (m) return m[1];
    }
  } finally {
    reader.cancel().catch(() => {});
  }
  throw new Error("og:image não encontrado");
}

async function download(urls, base) {
  for (const u of urls) {
    const res = await fetch(u, { headers: { "user-agent": UA } });
    if (!res.ok) continue;
    const type = res.headers.get("content-type") ?? "";
    const ext = type.includes("png") ? "png" : type.includes("webp") ? "webp" : "jpg";
    const buf = Buffer.from(await res.arrayBuffer());
    const file = `${base}.${ext}`;
    await writeFile(file, buf);
    return { file, url: u, bytes: buf.length };
  }
  throw new Error("imagem indisponível");
}

for (const [id, pins] of Object.entries(list)) {
  for (let n = 0; n < pins.length; n++) {
    const pin = pins[n];
    const key = `${id}__${n}`;
    if (manifest[key]?.file) continue;
    try {
      const og = await ogImage(pin);
      const original = og.replace(/i\.pinimg\.com\/\d+x[^/]*\//, "i.pinimg.com/originals/");
      const got = await download([original, og], `${out}/${key}`);
      manifest[key] = { id, pin, image: got.url, file: got.file.split("/").pop(), bytes: got.bytes };
      console.log("ok ", key, (got.bytes / 1024).toFixed(0) + "KB");
    } catch (e) {
      manifest[key] = { id, pin, error: String(e.message ?? e) };
      console.log("err", key, e.message ?? e);
    }
    await writeFile(manifestPath, JSON.stringify(manifest, null, 2));
    await wait(700);
  }
}
