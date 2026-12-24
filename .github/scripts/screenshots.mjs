// PRのプレビュー用に、左メニューの各画面のスクリーンショットを撮る。
// 使い方: node .github/scripts/screenshots.mjs <サイトのURL> <保存先フォルダ>
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";

const [baseUrl, outDir] = process.argv.slice(2);
if (!baseUrl || !outDir) {
  console.error("usage: node screenshots.mjs <baseUrl> <outDir>");
  process.exit(1);
}
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch();
const errors = [];
const shots = [];

async function openPage(width, height) {
  const page = await browser.newPage({ viewport: { width, height }, locale: "ja-JP" });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(baseUrl, { waitUntil: "load" });
  return page;
}

// 1. 左メニューにある画面（data-view を持つ項目）を順に開いて撮る（1280×900）
const page = await openPage(1280, 900);
const views = await page.$$eval(".nav-item[data-view]", (items) => items.map((i) => i.dataset.view));
for (const view of views) {
  await page.click(`.nav-item[data-view="${view}"]`);
  await page.waitForTimeout(300);
  const file = `${view}.png`;
  await page.screenshot({ path: `${outDir}/${file}` });
  shots.push(file);
}
await page.close();

// 2. 授業で起きる画面サイズ（DevToolsを右・下に開いたとき、スマホ）で撮る
//    メニューが押せない幅・高さでも撮れるよう、画面の切り替えはスクリプトで行う
const sizes = [
  { name: "devtools-right-920x900", width: 920, height: 900, views: ["profile"] },
  { name: "devtools-right-wide-680x900", width: 680, height: 900, views: ["profile"] },
  { name: "devtools-bottom-1280x450", width: 1280, height: 450, views: ["profile"] },
  { name: "phone-390x844", width: 390, height: 844, views: ["home", "profile"] },
];
for (const size of sizes) {
  const p = await openPage(size.width, size.height);
  for (const view of size.views) {
    await p.evaluate((v) => document.querySelector(`.nav-item[data-view="${v}"]`).click(), view);
    await p.waitForTimeout(300);
    const file = `${size.name}-${view}.png`;
    await p.screenshot({ path: `${outDir}/${file}` });
    shots.push(file);
  }
  await p.close();
}
await browser.close();

// エラーがあってもプレビューは出し、PRのコメントでエラーを知らせる
console.log(JSON.stringify({ shots, errors }));
