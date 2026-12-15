/**
 * Capturas de tela para revisar animações (dev).
 *   node scripts/shots.mjs <saida> <desktop|mobile> [url]
 * Usa o Chrome instalado (perfil temporário, headless).
 */
import puppeteer from "puppeteer-core";
import { mkdir } from "node:fs/promises";

const [out, mode = "desktop", url = "http://localhost:3000"] = process.argv.slice(2);
await mkdir(out, { recursive: true });
const CHROME = process.env.CHROME ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const mobile = mode === "mobile";
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--hide-scrollbars", "--disable-gpu-vsync"] });
const page = await browser.newPage();
const logs = [];
page.on("console", (m) => {
  if (m.type() === "error" || m.type() === "warning") logs.push(`[${m.type()}] ${m.text()}`);
});
page.on("pageerror", (e) => logs.push(`[pageerror] ${e.message}`));
if (mobile) {
  await page.setUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1");
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
} else {
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
}
await page.goto(url, { waitUntil: "networkidle2", timeout: 120000 });
await page.waitForFunction(() => document.documentElement.dataset.intro === "done", { timeout: 60000 });
await new Promise((r) => setTimeout(r, 2600));

const scrollTo = async (y) => {
  await page.evaluate((y) => {
    const l = window.lenis;
    if (l) l.scrollTo(y, { immediate: true, force: true });
    else window.scrollTo(0, y);
  }, y);
  await new Promise((r) => setTimeout(r, 1700));
};
const sagaY = (t) =>
  page.evaluate((t) => {
    const s = document.querySelector(".saga");
    const d = s.offsetHeight - window.innerHeight;
    return s.offsetTop + (t / 14) * d;
  }, t);
const sectionY = (sel, frac = 0) =>
  page.evaluate(
    (sel, frac) => {
      const s = document.querySelector(sel);
      const top = s.getBoundingClientRect().top + window.scrollY;
      return top + frac * Math.max(0, s.offsetHeight - window.innerHeight);
    },
    sel,
    frac,
  );

const plan = (process.env.SHOTS ?? "t0,t0.6,t1.4,t2.2,t3.0,t2.75,t5.2,t10.2,nazuna,novidades:0.1,novidades:0.6,arena,catalogo,footer").split(",");
for (const p of plan) {
  let y;
  if (p.startsWith("t")) y = await sagaY(Number(p.slice(1)));
  else {
    const [sel, frac] = p.split(":");
    y = sel === "footer" ? await page.evaluate(() => document.body.scrollHeight) : await sectionY(`#${sel}`, Number(frac ?? 0));
  }
  await scrollTo(y);
  await page.screenshot({ path: `${out}/${mode}-${p.replace(/[:.]/g, "_")}.png` });
  console.log("shot", p, Math.round(y));
}
if (process.env.MODAL) {
  await scrollTo(await sectionY("#catalogo"));
  await page.evaluate(() => document.querySelector(".ct__open")?.click());
  await new Promise((r) => setTimeout(r, 1800));
  await page.screenshot({ path: `${out}/${mode}-modal.png` });
  console.log("shot modal");
}
console.log(logs.slice(0, 30).join("\n") || "sem erros no console");
await browser.close();
