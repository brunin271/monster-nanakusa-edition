/**
 * Prepara as imagens do site a partir das fontes originais.
 *
 *   node scripts/prepare-assets.mjs <pasta-com-as-fotos-do-commons>
 *
 * - referencia/nanakusa.png  → hero (ampliado) + recorte do rosto (card do player)
 * - logo do Commons (domínio público) → logo completo, garra e lettering separados
 *   (os PNGs com alfa viram máscaras CSS para tingir a garra de cada sabor)
 * - fotos do Wikimedia Commons → WebP otimizado + src/data/credits.ts (autoria/licença)
 */
import sharp from "sharp";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const SRC = process.argv[2];
if (!SRC) throw new Error("informe a pasta das fotos do Commons");

const ROOT = path.resolve(import.meta.dirname, "..");
const OUT = path.join(ROOT, "public");
await mkdir(path.join(OUT, "brand"), { recursive: true });
await mkdir(path.join(OUT, "images/photos"), { recursive: true });
await mkdir(path.join(OUT, "images/hero"), { recursive: true });

/* ── hero ─────────────────────────────────────────────────── */
const ref = path.join(ROOT, "referencia/nanakusa.png");
await sharp(ref)
  .resize(1920, 1080, { kernel: "lanczos3" })
  .sharpen({ sigma: 0.9, m1: 0.6, m2: 1.4 })
  .modulate({ saturation: 1.06 })
  .webp({ quality: 90, smartSubsample: true })
  .toFile(path.join(OUT, "images/hero/nazuna.webp"));
await sharp(ref)
  .resize(960, 540, { kernel: "lanczos3" })
  .sharpen({ sigma: 0.6 })
  .webp({ quality: 82 })
  .toFile(path.join(OUT, "images/hero/nazuna-sm.webp"));
// rosto — card "player 1"
await sharp(ref)
  .extract({ left: 318, top: 8, width: 190, height: 190 })
  .resize(600, 600, { kernel: "lanczos3" })
  .sharpen({ sigma: 0.8 })
  .webp({ quality: 88 })
  .toFile(path.join(OUT, "images/hero/nazuna-face.webp"));
// placeholder minúsculo (blur-up)
const tiny = await sharp(ref).resize(32, 18).webp({ quality: 40 }).toBuffer();
console.log("hero ok · blur:", `data:image/webp;base64,${tiny.toString("base64")}`.length, "bytes");

/* ── logo ─────────────────────────────────────────────────── */
const logo = path.join(SRC, "logo-monster-energy.webp");
await sharp(logo).png().toFile(path.join(OUT, "brand/logo.png"));
await sharp(logo).webp({ quality: 92 }).toFile(path.join(OUT, "brand/logo.webp"));
const crop = async (box, name) => {
  await sharp(logo).extract(box).trim({ threshold: 1 }).png().toFile(path.join(OUT, `brand/${name}.png`));
};
await crop({ left: 0, top: 0, width: 292, height: 400 }, "claw");
await crop({ left: 288, top: 80, width: 593, height: 112 }, "wordmark");
await crop({ left: 370, top: 194, width: 450, height: 54 }, "energy");
// ícone (garra sobre preto) para favicon/apple-icon
const claw = await sharp(path.join(OUT, "brand/claw.png")).resize(360, 420, { fit: "inside" }).toBuffer();
await sharp({ create: { width: 512, height: 512, channels: 4, background: "#07050b" } })
  .composite([{ input: claw, gravity: "center" }])
  .png()
  .toFile(path.join(ROOT, "src/app/icon.png"));
await sharp(path.join(ROOT, "src/app/icon.png")).resize(180, 180).png().toFile(path.join(ROOT, "src/app/apple-icon.png"));
console.log("logo ok");

/* ── fotos ────────────────────────────────────────────────── */
const PHOTOS = [
  ["ben-spies-silverstone-motogp-2010.jpg", "motogp-wheelie", 1600],
  ["city-race-rdam-2013-dsc-0207.jpg", "drift", 1600],
  ["jorge-lorenzo-movistar-yamaha-motogp-motogp-2014-le-mans-142.jpg", "motogp-lemans", 1600],
  ["ty-gibbs-2026-las-vegas-spring-cup.jpg", "nascar-54", 1600],
  ["yamaha-motogp-factory-rider-valentino-rossi.jpg", "motogp-46", 1600],
  ["jeremymcgrathcrandon2009.jpg", "motocross-legend", 1400],
  ["nyjah-huston-kdc-2015-street-cropped.jpg", "skate", 393],
  ["monster-long-exposure.jpg", "long-exposure", 1600],
  ["monster-energy-drink-outside-a-gas-station.jpg", "night-station", 1100],
  ["monster-energy-drinks-01.jpg", "cans-lineup", 1600],
  ["shelf-with-many-varieties-of-energy-drink-monster-cropped-to.jpg", "shelf", 1400],
  ["energy-drink-display.jpg", "fridge", 1400],
  ["monster-energy-ultra-strawberry-dreams.jpg", "can-strawberry-dreams", 700],
  ["monster-mango-loco.jpg", "can-mango-loco", 800],
  ["monster-zero-sucre.jpg", "can-ultra-white", 800],
  ["monster-basic.jpg", "can-original", 800],
  ["monster-energy-drink-cropped.jpg", "can-mega", 900],
  ["pink-monster-energy.jpg", "can-pink", 900],
  ["juice-monster-pacific-punch-flavor.png", "can-pacific-punch", 900],
  ["can-of-monster-energy-drink-sold-in-china-0-33-l-on-white-ba.jpg", "can-original-white", 700],
];

const credits = JSON.parse(await readFile(path.join(SRC, "credits.json"), "utf8"));
const used = [];
for (const [file, name, width] of PHOTOS) {
  const input = path.join(SRC, file);
  const img = sharp(input).rotate();
  const meta = await img.metadata();
  const out = path.join(OUT, `images/photos/${name}.webp`);
  const info = await img
    .resize({ width: Math.min(width, meta.width ?? width), withoutEnlargement: true })
    .webp({ quality: 80, smartSubsample: true })
    .toFile(out);
  const c = credits.find((x) => x.file === file);
  used.push({
    src: `/images/photos/${name}.webp`,
    w: info.width,
    h: info.height,
    title: c?.title.replace(/^File:/, "") ?? file,
    author: c?.author ?? "",
    license: c?.license ?? "",
    source: c?.source ?? "",
  });
  console.log(name, info.width, "x", info.height, Math.round(info.size / 1024) + "kB");
}

const logoCredit = credits.find((x) => x.file === "logo-monster-energy.webp");
const ts = `/* Gerado por scripts/prepare-assets.mjs. Não edite à mão. */

export interface PhotoCredit {
  src: string;
  w: number;
  h: number;
  title: string;
  author: string;
  license: string;
  source: string;
}

export const PHOTOS: Record<string, PhotoCredit> = ${JSON.stringify(
  Object.fromEntries(used.map((u) => [u.src.split("/").pop().replace(".webp", ""), u])),
  null,
  2,
)};

export const LOGO_CREDIT = ${JSON.stringify({ title: logoCredit?.title, license: logoCredit?.license, source: logoCredit?.source }, null, 2)};
`;
await writeFile(path.join(ROOT, "src/data/credits.ts"), ts);
console.log("credits.ts ok");
