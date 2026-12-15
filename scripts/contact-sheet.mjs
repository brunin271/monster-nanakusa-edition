// Gera uma folha de contato (grade de miniaturas rotuladas) para revisar imagens.
// uso: node scripts/contact-sheet.mjs <pasta> <saida.jpg> [regex-de-filtro]
import sharp from "sharp";
import { readdir } from "node:fs/promises";
import path from "node:path";

const [dir, out, filter = ""] = process.argv.slice(2);
const files = (await readdir(dir)).filter((f) => /\.(jpe?g|png|webp)$/i.test(f) && (!filter || new RegExp(filter).test(f))).sort();
const W = 300, H = 380, COLS = 6;
const rows = Math.ceil(files.length / COLS);
const tiles = await Promise.all(
  files.map(async (f, i) => {
    const img = await sharp(path.join(dir, f)).resize(W, H - 24, { fit: "contain", background: "#808080" }).toBuffer();
    const label = Buffer.from(`<svg width="${W}" height="24"><rect width="100%" height="100%" fill="#000"/><text x="4" y="16" font-size="12" fill="#fff" font-family="Arial">${i}: ${f.slice(0, 40).replace(/&/g, "&amp;")}</text></svg>`);
    return [
      { input: img, left: (i % COLS) * W, top: Math.floor(i / COLS) * H },
      { input: label, left: (i % COLS) * W, top: Math.floor(i / COLS) * H + H - 24 },
    ];
  }),
);
await sharp({ create: { width: W * COLS, height: H * rows, channels: 3, background: "#222" } })
  .composite(tiles.flat())
  .jpeg({ quality: 80 })
  .toFile(out);
console.log(files.length, "imagens ->", out);
