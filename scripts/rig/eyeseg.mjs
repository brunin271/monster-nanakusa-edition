// Mede as pálpebras: segmenta a abertura de cada olho (branco + íris) na ilustração e ajusta
// polinômios para a margem de cima e a linha de baixo (vão para EYES em src/components/hero/live.ts).
// uso: node scripts/rig/eyeseg.mjs <pasta-de-trabalho>   (gera <pasta>/m/eyeseg.json e prévias segL/segR.png)
// segmenta a abertura do olho (branco + íris) e mede margem superior C(u) e linha inferior Lo(u)
import sharp from "sharp";
import fs from "node:fs";
const S = process.argv[2];
fs.mkdirSync(S + "/m", { recursive: true });
const F0 = { L: { A: [0.4768, 0.1917], B: [0.5385, 0.212] }, R: { A: [0.5823, 0.2389], B: [0.6365, 0.2779] } };
const SEEDS = { L: [[0.2, 0.05], [0.9, 0.06], [0.95, 0.03], [0.88, 0.1], [0.55, -0.05], [0.6, 0.06], [0.35, -0.05], [0.5, -0.12], [0.65, -0.12]], R: [[0.05, 0.0], [0.6, 0.12], [0.65, -0.05], [0.25, -0.05], [0.3, 0.07], [0.8, 0.05]] };
(async () => {
  const { data, info } = await sharp("public/images/hero/nazuna-fg.webp").raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, C = info.channels;
  const px = (x, y) => { const i = (y * W + x) * C; return [data[i], data[i + 1], data[i + 2]]; };
  const res = {};
  for (const K of ["L", "R"]) {
    const f = F0[K], A = [f.A[0] * W, f.A[1] * H], B = [f.B[0] * W, f.B[1] * H];
    const ax = [B[0] - A[0], B[1] - A[1]], len = Math.hypot(...ax), ux = [ax[0] / len, ax[1] / len], vx = [-ux[1], ux[0]];
    const toImg = (u, v) => [A[0] + (ux[0] * u + vx[0] * v) * len, A[1] + (ux[1] * u + vx[1] * v) * len];
    const toUV = (x, y) => { const dx = x - A[0], dy = y - A[1]; return [(dx * ux[0] + dy * ux[1]) / len, (dx * vx[0] + dy * vx[1]) / len]; };
    const ok = (x, y) => {
      const [u, v] = toUV(x, y);
      if (u < -0.25 || u > 1.25 || v < -0.4 || v > 0.35) return false;
      const [r, g, b] = px(x, y), lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const iris = b > r + 60 && b > 110;
      if (lum < 95 && !iris) return false;
      const sclera = g >= r - 14 && lum > 120;
      return sclera || iris;
    };
    const mask = new Uint8Array(W * H), st = [];
    for (const [u, v] of SEEDS[K]) { const [x, y] = toImg(u, v).map(Math.round); if (ok(x, y)) { mask[y * W + x] = 1; st.push([x, y]); } else console.log(K, "seed not ok", u, v, px(x, y)); }
    while (st.length) {
      const [x, y] = st.pop();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, j = ny * W + nx; if (!mask[j] && ok(nx, ny)) { mask[j] = 1; st.push([nx, ny]); } }
    }
    // extensão por coluna no referencial do olho
    const N = 121, U0 = -0.2, U1 = 1.2, top = new Array(N).fill(null), bot = new Array(N).fill(null);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (mask[y * W + x]) {
      const [u, v] = toUV(x, y); const i = Math.round((u - U0) / (U1 - U0) * (N - 1));
      if (i < 0 || i >= N) continue;
      top[i] = top[i] === null ? v : Math.min(top[i], v); bot[i] = bot[i] === null ? v : Math.max(bot[i], v);
    }
    const fit = (arr, deg) => {
      const pts = arr.map((v, i) => [U0 + i / (N - 1) * (U1 - U0), v]).filter((p) => p[1] !== null);
      const n = deg + 1, M = Array.from({ length: n }, () => new Array(n + 1).fill(0));
      for (const [u, v] of pts) for (let r = 0; r < n; r++) { for (let c = 0; c < n; c++) M[r][c] += u ** (r + c); M[r][n] += v * u ** r; }
      for (let i = 0; i < n; i++) { let m = i; for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[m][i])) m = r; [M[i], M[m]] = [M[m], M[i]]; for (let r = 0; r < n; r++) if (r !== i) { const f = M[r][i] / M[i][i]; for (let c = i; c <= n; c++) M[r][c] -= f * M[i][c]; } }
      const co = M.map((r, i) => r[n] / r[i]);
      const lo = pts[0][0], hi = pts[pts.length - 1][0];
      return { co, lo, hi, at: (u) => co.reduce((a, c, k) => a + c * u ** k, 0) };
    };
    const ft = fit(top, 4), fb = fit(bot, 4);
    console.log(K, "u-range top", ft.lo.toFixed(3), ft.hi.toFixed(3), "bot", fb.lo.toFixed(3), fb.hi.toFixed(3));
    console.log(K, "top co", ft.co.map((c) => c.toFixed(5)).join(","), " bot co", fb.co.map((c) => c.toFixed(5)).join(","));
    const fitT = top.map((_, i) => { const u = U0 + i / (N - 1) * (U1 - U0); return u >= ft.lo && u <= ft.hi ? ft.at(u) : null; });
    const fitB = bot.map((_, i) => { const u = U0 + i / (N - 1) * (U1 - U0); return u >= fb.lo && u <= fb.hi ? fb.at(u) : null; });
    res[K] = { A, B, len, top, bot, U0, U1, N, ft: { co: ft.co, lo: ft.lo, hi: ft.hi }, fb: { co: fb.co, lo: fb.lo, hi: fb.hi } };
    // sobreposição para conferir
    const bx = Math.round(Math.min(A[0], B[0]) - 0.3 * len), by = Math.round(Math.min(A[1], B[1]) - 0.5 * len), bw = Math.round(1.6 * len + Math.abs(B[0] - A[0]) * 0.2), bh = Math.round(1.1 * len);
    const ov = Buffer.alloc(bw * bh * 4);
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const X = bx + x, Y = by + y, j = (y * bw + x) * 4; if (mask[Y * W + X]) { ov[j] = 255; ov[j + 1] = 0; ov[j + 2] = 255; ov[j + 3] = 90; } }
    let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${bw * 4}" height="${bh * 4}">`;
    const pl = (arr, col) => { let d = ""; arr.forEach((v, i) => { if (v === null) return; const u = U0 + i / (N - 1) * (U1 - U0); const [x, y] = toImg(u, v); d += `${d ? "L" : "M"}${((x - bx) * 4).toFixed(1)},${((y - by) * 4).toFixed(1)}`; }); svg += `<path d="${d}" fill="none" stroke="${col}" stroke-width="2"/>`; };
    pl(top, "#0f0"); pl(bot, "#ff0"); pl(fitT, "#0ff"); pl(fitB, "#f80"); pl(fitT.map((v) => v === null ? null : v - 0.1), "#f00"); pl(fitT.map((v) => v === null ? null : v - 0.17), "#fff");
    svg += "</svg>";
    const base = await sharp(data, { raw: { width: W, height: H, channels: C } }).extract({ left: bx, top: by, width: bw, height: bh }).composite([{ input: ov, raw: { width: bw, height: bh, channels: 4 } }]).png().toBuffer();
    await sharp(base).resize(bw * 4, bh * 4, { kernel: "nearest" }).composite([{ input: Buffer.from(svg) }]).png().toFile(`${S}/m/seg${K}.png`);
  }
  fs.writeFileSync(`${S}/m/eyeseg.json`, JSON.stringify(res));
  console.log("ok");
})();
