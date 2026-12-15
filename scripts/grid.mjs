import sharp from "sharp";
const [src, out, x0, y0, w, h, scale] = process.argv.slice(2).map((v, i) => (i < 2 ? v : Number(v)));
const W = w * scale, H = h * scale;
let lines = "";
for (let x = Math.ceil(x0 / 20) * 20; x < x0 + w; x += 20) {
  const px = (x - x0) * scale;
  lines += `<line x1="${px}" y1="0" x2="${px}" y2="${H}" stroke="${x % 100 ? "rgba(255,0,0,.35)" : "red"}" stroke-width="1"/>`;
  if (x % 40 === 0) lines += `<text x="${px + 2}" y="12" font-size="11" fill="yellow" font-family="Arial">${x}</text>`;
}
for (let y = Math.ceil(y0 / 20) * 20; y < y0 + h; y += 20) {
  const py = (y - y0) * scale;
  lines += `<line x1="0" y1="${py}" x2="${W}" y2="${py}" stroke="${y % 100 ? "rgba(0,200,255,.35)" : "cyan"}" stroke-width="1"/>`;
  if (y % 40 === 0) lines += `<text x="2" y="${py - 2}" font-size="11" fill="cyan" font-family="Arial">${y}</text>`;
}
const svg = Buffer.from(`<svg width="${W}" height="${H}">${lines}</svg>`);
await sharp(src).extract({ left: x0, top: y0, width: w, height: h }).resize(W, H, { kernel: "nearest" }).composite([{ input: svg }]).toFile(out);
