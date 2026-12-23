// スライド用の合成画像をまとめて撮る。 node slideshots/shots.mjs <サイトのURL> <保存先>
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
const [base, out] = process.argv.slice(2);
await mkdir(out, { recursive: true });
// 大きさはスライドに表示している大きさ（CSS px）。2倍の解像度で保存する。
const SHOTS = {
  intro: [1082, 932], odai: [980, 817], dt1: [1184, 802], dt2: [1403, 736],
  m1a: [1792, 802], m1b: [1006, 736], m1c: [1614, 736], m1d: [1759, 802],
  m2a: [899, 802], m2b: [1759, 802], m2c: [1614, 736],
  m3a: [1051, 802], m3b: [1614, 736], m3c: [1759, 802],
  auto1: [1203, 802], auto2: [1792, 769], auto3: [1241, 802], auto4: [1747, 736], auto5: [1510, 736],
  change: [836, 726], flashy: [1529, 802],
};
const only = process.env.ONLY ? process.env.ONLY.split(",") : Object.keys(SHOTS);
const browser = await chromium.launch();
const report = {};
for (const name of only) {
  const [w, h] = SHOTS[name];
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2, locale: "ja-JP" });
  const errs = [];
  page.on("pageerror", (e) => errs.push(e.message));
  await page.goto(`${base}/slideshots/compose.html?shot=${name}`, { waitUntil: "load" });
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 });
  const err = await page.evaluate(() => window.__error || null);
  if (err) errs.push(err);
  await page.screenshot({ path: `${out}/${name}.png` });
  report[name] = errs;
  await page.close();
}
await browser.close();
console.log(JSON.stringify(report, null, 1));
