// Máscara da mão do "V": polígono folgado + preenchimento a partir de sementes (o contorno preto é barreira),
// buracos fechados, dilatação e pulso esfumado.
// uso: node scripts/rig/hand.mjs <pasta-de-trabalho>   (gera <pasta>/m/hand-*.raw e handmask.png)
// máscara da mão do "V": polígono folgado + preenchimento a partir de sementes (o contorno preto é barreira)
import sharp from "sharp";
import fs from "node:fs";
const S = process.argv[2];
fs.mkdirSync(S + "/m", { recursive: true });
const POLY = [
  [0.589, 0.166], [0.603, 0.169], [0.622, 0.181], [0.640, 0.197], [0.655, 0.209], [0.664, 0.217], [0.669, 0.2205], [0.673, 0.2172], [0.680, 0.2165], [0.6865, 0.2195], [0.6885, 0.2225], [0.6905, 0.2175],
  [0.697, 0.2132], [0.705, 0.2138], [0.712, 0.220], [0.724, 0.240], [0.745, 0.263], [0.761, 0.289], [0.770, 0.315], [0.772, 0.334],
  [0.772, 0.338], [0.737, 0.398], [0.729, 0.401], [0.705, 0.396], [0.680, 0.388], [0.664, 0.369], [0.658, 0.345],
  [0.655, 0.347], [0.635, 0.340], [0.615, 0.332], [0.596, 0.323], [0.577, 0.312], [0.569, 0.301], [0.569, 0.288], [0.574, 0.281],
  [0.580, 0.281], [0.609, 0.282], [0.6286, 0.288], [0.646, 0.292], [0.652, 0.289], [0.658, 0.276], [0.6555, 0.2735],
  [0.6477, 0.2687], [0.6365, 0.2538], [0.6253, 0.239], [0.6133, 0.2224], [0.604, 0.206], [0.5935, 0.1905], [0.587, 0.177],
];
const SEEDS = [[0.62, 0.198], [0.61, 0.305], [0.59, 0.296], [0.6, 0.185], [0.73, 0.33], [0.745, 0.30], [0.75, 0.36], [0.70, 0.37], [0.69, 0.25], [0.705, 0.28], [0.68, 0.30], [0.675, 0.335], [0.72, 0.26], [0.66, 0.36], [0.64, 0.225], [0.64, 0.315], [0.71, 0.235], [0.735, 0.38], [0.755, 0.335]];
const CUT = [[0.772, 0.338], [0.737, 0.398]]; // pulso: borda suave aqui
(async () => {
  const { data, info } = await sharp("public/images/hero/nazuna-fg.webp").raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, C = info.channels;
  // polígono rasterizado
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><path d="M${POLY.map(([x, y]) => `${x * W},${y * H}`).join("L")}Z" fill="#fff"/></svg>`;
  const poly = await sharp(Buffer.from(svg)).extractChannel(0).raw().toBuffer();
  const inP = (j) => poly[j] > 127;
  const lum = (j) => 0.299 * data[j * C] + 0.587 * data[j * C + 1] + 0.114 * data[j * C + 2];
  const pass = (j) => inP(j) && data[j * C + 3] > 200 && lum(j) > 105;
  const m = new Uint8Array(W * H), st = [];
  for (const [x, y] of SEEDS) { const j = Math.round(y * H) * W + Math.round(x * W); if (pass(j)) { m[j] = 1; st.push(j); } else console.log("seed fora", x, y, lum(j).toFixed(0)); }
  while (st.length) { const j = st.pop(); for (const n of [j + 1, j - 1, j + W, j - W]) if (!m[n] && pass(n)) { m[n] = 1; st.push(n); } }
  // fecha buracos (linhas internas, unha): o que não é máscara e não alcança a borda do polígono
  const ext = new Uint8Array(W * H); const q = [];
  for (let j = 0; j < W * H; j++) if (!inP(j)) { ext[j] = 1; }
  for (let j = 0; j < W * H; j++) if (ext[j]) { for (const n of [j + 1, j - 1, j + W, j - W]) if (n >= 0 && n < W * H && !ext[n] && !m[n] && inP(n)) { ext[n] = 1; q.push(n); } }
  while (q.length) { const j = q.pop(); for (const n of [j + 1, j - 1, j + W, j - W]) if (n >= 0 && n < W * H && !ext[n] && !m[n]) { ext[n] = 1; q.push(n); } }
  // dilata 5 px (inclui o contorno), limitado ao polígono
  let cur = new Uint8Array(W * H); for (let j = 0; j < W * H; j++) cur[j] = !ext[j] ? 1 : 0;
  for (let it = 0; it < 5; it++) { const nx = cur.slice(); for (let j = W; j < W * H - W; j++) if (!cur[j] && inP(j) && (cur[j + 1] || cur[j - 1] || cur[j + W] || cur[j - W])) nx[j] = 1; cur = nx; }
  // buracos que sobraram depois da dilatação (unha etc.): não alcançam o lado de fora do polígono
  const out2 = new Uint8Array(W * H), q2 = [];
  for (let j = 0; j < W * H; j++) if (!inP(j)) { out2[j] = 1; q2.push(j); }
  while (q2.length) { const j = q2.pop(); for (const n of [j + 1, j - 1, j + W, j - W]) if (n >= 0 && n < W * H && !out2[n] && !cur[n]) { out2[n] = 1; q2.push(n); } }
  const hard = Buffer.alloc(W * H); for (let j = 0; j < W * H; j++) hard[j] = cur[j] || !out2[j] ? 255 : 0;
  fs.writeFileSync(`${S}/m/hand-hard.raw`, hard);
  // borda: antisserrilhado + pulso esfumado (~14 px)
  // a camada da mão leva 3 px a mais de borda (o mesmo trecho que o corpo preenche): parada, nada muda
  let h3 = new Uint8Array(W * H); for (let j = 0; j < W * H; j++) h3[j] = hard[j] ? 1 : 0;
  for (let it = 0; it < 3; it++) { const n = h3.slice(); for (let j = W; j < W * H - W; j++) if (!h3[j] && (h3[j + 1] || h3[j - 1] || h3[j + W] || h3[j - W])) n[j] = 1; h3 = n; }
  const hard3 = Buffer.alloc(W * H); for (let j = 0; j < W * H; j++) hard3[j] = h3[j] ? 255 : 0;
  const soft = await sharp(hard3, { raw: { width: W, height: H, channels: 1 } }).blur(0.8).extractChannel(0).raw().toBuffer();
  const [c0, c1] = CUT.map(([x, y]) => [x * W, y * H]); const cx = c1[0] - c0[0], cy = c1[1] - c0[1], cl = Math.hypot(cx, cy), nxv = cy / cl, nyv = -cx / cl;
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const d = (x - c0[0]) * nxv + (y - c0[1]) * nyv; /* >0: lado da mão */ const j = y * W + x; soft[j] = Math.round(soft[j] * sm(-2, 14, -d)); }
  fs.writeFileSync(`${S}/m/hand-soft.raw`, soft);
  fs.writeFileSync(`${S}/m/hand-meta.json`, JSON.stringify({ W, H }));
  // conferência
  const ov = Buffer.alloc(W * H * 4); for (let j = 0; j < W * H; j++) { ov[j * 4] = 0; ov[j * 4 + 1] = 255; ov[j * 4 + 2] = 120; ov[j * 4 + 3] = Math.round(soft[j] * 0.45); }
  const L = Math.round(0.56 * W), T = Math.round(0.15 * H), w = Math.round(0.23 * W), h = Math.round(0.27 * H);
  const full = await sharp(data, { raw: { width: W, height: H, channels: C } }).flatten({ background: "#555" }).composite([{ input: ov, raw: { width: W, height: H, channels: 4 } }]).png().toBuffer();
  await sharp(full).extract({ left: L, top: T, width: w, height: h }).resize(Math.round(w * 1.7)).png().toFile(`${S}/m/handmask.png`);
  console.log("ok");
})();
