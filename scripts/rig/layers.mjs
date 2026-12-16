// Gera as camadas da hero a partir de nazuna-fg.webp e da máscara da mão:
//   nazuna-hand.webp (mão recortada) e nazuna-body*.webp (personagem sem a mão, fundo preenchido:
//   interpolação vertical sob os dedos + push-pull no resto). Atualize HAND.box em live.ts com a caixa impressa.
// uso: node scripts/rig/layers.mjs <pasta-de-trabalho> public/images/hero   (depois de hand.mjs)
// gera nazuna-hand.webp (mão recortada, caixa justa) e nazuna-body*.webp (personagem sem a mão, fundo preenchido)
import sharp from "sharp";
import fs from "node:fs";
const S = process.argv[2], OUT = process.argv[3];
fs.mkdirSync(S + "/m", { recursive: true });
(async () => {
  const { data, info } = await sharp("public/images/hero/nazuna-fg.webp").raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  const soft = fs.readFileSync(`${S}/m/hand-soft.raw`), hard = fs.readFileSync(`${S}/m/hand-hard.raw`);
  // caixa da mão
  let x0 = W, x1 = 0, y0 = H, y1 = 0;
  for (let j = 0; j < W * H; j++) if (soft[j]) { const x = j % W, y = (j / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  x0 -= 6; y0 -= 6; x1 += 6; y1 += 6;
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  const hand = Buffer.alloc(bw * bh * 4);
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
    const j = (y + y0) * W + (x + x0), k = (y * bw + x) * 4;
    hand[k] = data[j * 4]; hand[k + 1] = data[j * 4 + 1]; hand[k + 2] = data[j * 4 + 2];
    hand[k + 3] = Math.round(data[j * 4 + 3] * soft[j] / 255);
  }
  await sharp(hand, { raw: { width: bw, height: bh, channels: 4 } }).webp({ quality: 90, alphaQuality: 100, effort: 6 }).toFile(`${OUT}/nazuna-hand.webp`);

  // região a preencher: máscara dura dilatada 3 px
  let m = new Uint8Array(W * H); for (let j = 0; j < W * H; j++) m[j] = hard[j] ? 1 : 0;
  for (let it = 0; it < 4; it++) { const n = m.slice(); for (let j = W; j < W * H - W; j++) if (!m[j] && (m[j + 1] || m[j - 1] || m[j + W] || m[j - W])) n[j] = 1; m = n; }
  // push-pull em RGBA pré-multiplicado, só na caixa (com folga)
  const PX0 = Math.max(0, x0 - 64), PY0 = Math.max(0, y0 - 64), PW = Math.min(W, x1 + 64) - PX0, PH = Math.min(H, y1 + 64) - PY0;
  const lv = [{ w: PW, h: PH, c: new Float32Array(PW * PH * 4), a: new Float32Array(PW * PH) }];
  for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
    const j = (y + PY0) * W + (x + PX0), k = y * PW + x, known = m[j] ? 0 : 1, al = data[j * 4 + 3] / 255;
    // canais 0-2: cor ponderada pelo alfa (só o que é opaco empresta cor); canal 3: alfa
    // linhas pretas (contornos) não emprestam cor: o preenchimento fica com o tom de pele/cabelo
    const lum = 0.299 * data[j * 4] + 0.587 * data[j * 4 + 1] + 0.114 * data[j * 4 + 2];
    const cw = known * al * (lum > 115 ? 1 : 0);
    lv[0].a[k] = cw;
    lv[0].c[k * 4] = data[j * 4] * cw; lv[0].c[k * 4 + 1] = data[j * 4 + 1] * cw; lv[0].c[k * 4 + 2] = data[j * 4 + 2] * cw;
    lv[0].c[k * 4 + 3] = al * 255 * known;
    (lv[0].k || (lv[0].k = new Float32Array(PW * PH)))[k] = known;
  }
  while (lv[lv.length - 1].w > 2 && lv[lv.length - 1].h > 2) {
    const p = lv[lv.length - 1], w = Math.ceil(p.w / 2), h = Math.ceil(p.h / 2), n = { w, h, c: new Float32Array(w * h * 4), a: new Float32Array(w * h), k: new Float32Array(w * h) };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let a = 0, kn = 0; const c = [0, 0, 0, 0];
      for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) { const sx = Math.min(p.w - 1, x * 2 + dx), sy = Math.min(p.h - 1, y * 2 + dy), j = sy * p.w + sx; a += p.a[j]; kn += p.k[j]; for (let q = 0; q < 4; q++) c[q] += p.c[j * 4 + q]; }
      const j = y * w + x; n.a[j] = a / 4; n.k[j] = kn / 4; for (let q = 0; q < 4; q++) n.c[j * 4 + q] = c[q] / 4;
    }
    lv.push(n);
  }
  const wq = (p, j, q) => (q < 3 ? p.a[j] : p.k[j]);
  let R = (() => { const p = lv[lv.length - 1], r = new Float32Array(p.w * p.h * 4); for (let j = 0; j < p.w * p.h; j++) for (let q = 0; q < 4; q++) r[j * 4 + q] = p.c[j * 4 + q] / Math.max(wq(p, j, q), 1e-4); return r; })();
  for (let i = lv.length - 2; i >= 0; i--) {
    const p = lv[i], qv = lv[i + 1], r = new Float32Array(p.w * p.h * 4);
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
      const fx = Math.min(qv.w - 1.001, Math.max(0, (x + 0.5) / 2 - 0.5)), fy = Math.min(qv.h - 1.001, Math.max(0, (y + 0.5) / 2 - 0.5));
      const ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy, j = y * p.w + x;
      for (let q = 0; q < 4; q++) {
        const wj = wq(p, j, q), a = Math.min(1, wj);
        const g = (xx, yy) => R[(Math.min(qv.h - 1, yy) * qv.w + Math.min(qv.w - 1, xx)) * 4 + q];
        const up = (g(ix, iy) * (1 - tx) + g(ix + 1, iy) * tx) * (1 - ty) + (g(ix, iy + 1) * (1 - tx) + g(ix + 1, iy + 1) * tx) * ty;
        const own = wj > 1e-4 ? p.c[j * 4 + q] / wj : up;
        r[j * 4 + q] = own * a + up * (1 - a);
      }
    }
    R = r;
  }
  const body = Buffer.from(data);
  for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
    const j = (y + PY0) * W + (x + PX0); if (!m[j]) continue;
    const k = (y * PW + x) * 4, a0 = Math.max(0, Math.min(1, R[k + 3] / 255));
    // alfa endurecido: o que está cercado de rosto/cabelo fica opaco, o que dá para o fundo some
    const al = a0 <= 0.3 ? 0 : a0 >= 0.62 ? 1 : ((a0 - 0.3) / 0.32) ** 2 * (3 - 2 * ((a0 - 0.3) / 0.32));
    body[j * 4 + 3] = Math.round(al * 255);
    for (let q = 0; q < 3; q++) body[j * 4 + q] = Math.max(0, Math.min(255, Math.round(R[k + q])));
  }
  // sob os dedos: interpolação vertical coluna a coluna (continua as mechas da franja e a pele),
  // usando o primeiro pixel claro acima e abaixo do trecho coberto; trechos longos ficam com o push-pull
  const lumAt = (j) => 0.299 * data[j * 4] + 0.587 * data[j * 4 + 1] + 0.114 * data[j * 4 + 2];
  for (let x = x0; x <= x1; x++) {
    let y = y0;
    while (y <= y1) {
      if (!m[y * W + x]) { y++; continue; }
      let ya = y; while (ya <= y1 && m[ya * W + x]) ya++;
      const top = y - 1, bot = ya; // primeiro conhecido acima/abaixo
      const run = bot - top;
      const pick = (yy, dir) => { for (let k = 0; k < 10; k++) { const j = (yy + dir * k) * W + x; if (yy + dir * k < 0 || yy + dir * k >= H) return null; if (m[j]) return null; if (data[j * 4 + 3] > 230 && lumAt(j) > 115) return j; } return null; };
      const ja = pick(top, -1), jb = pick(bot, 1);
      if (ja !== null && jb !== null && run <= 90) {
        for (let yy = y; yy < ya; yy++) {
          const t = (yy - top) / run, j = yy * W + x;
          for (let c = 0; c < 3; c++) body[j * 4 + c] = Math.round(data[ja * 4 + c] * (1 - t) + data[jb * 4 + c] * t);
          body[j * 4 + 3] = 255;
        }
      }
      y = ya;
    }
  }
  // suaviza a costura horizontal entre colunas (leve blur só dentro da máscara)
  {
    const tmp = Buffer.from(body);
    for (let y = y0; y <= y1; y++) for (let x = x0 + 1; x < x1; x++) {
      const j = y * W + x; if (!m[j]) continue;
      for (let c = 0; c < 4; c++) {
        let acc = 0, n = 0;
        for (let d = -2; d <= 2; d++) { const k = j + d; if (m[k]) { acc += tmp[k * 4 + c]; n++; } }
        body[j * 4 + c] = Math.round(acc / n);
      }
    }
  }
  for (const [w, h, name, q] of [[2560, 1440, "nazuna-body.webp", 88], [1280, 720, "nazuna-body-sm.webp", 86]]) {
    let img = sharp(body, { raw: { width: W, height: H, channels: 4 } });
    if (w !== W) img = img.resize(w, h, { kernel: "lanczos3" });
    await img.webp({ quality: q, alphaQuality: 92, effort: 6 }).toFile(`${OUT}/${name}`);
  }
  // prévia do corpo sem a mão
  await sharp(body, { raw: { width: W, height: H, channels: 4 } }).flatten({ background: "#303030" }).extract({ left: Math.round(0.5 * W), top: Math.round(0.1 * H), width: Math.round(0.32 * W), height: Math.round(0.34 * H) }).resize(1000).png().toFile(`${S}/m/body-preview.png`);
  const meta = { x: x0 / W, y: y0 / H, w: bw / W, h: bh / H, px: [x0, y0, bw, bh] };
  fs.writeFileSync(`${S}/m/hand-box.json`, JSON.stringify(meta));
  console.log(JSON.stringify(meta));
})();
