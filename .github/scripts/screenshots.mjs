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
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, locale: "ja-JP" });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.goto(baseUrl, { waitUntil: "load" });

// 左メニューにある画面（data-view を持つ項目）を順に開いて撮る
const views = await page.$$eval(".nav-item[data-view]", (items) => items.map((i) => i.dataset.view));
const shots = [];
for (const view of views) {
  await page.click(`.nav-item[data-view="${view}"]`);
  await page.waitForTimeout(300);
  const file = `${view}.png`;
  await page.screenshot({ path: `${outDir}/${file}` });
  shots.push(file);
}
await browser.close();

// エラーがあってもプレビューは出し、PRのコメントでエラーを知らせる
console.log(JSON.stringify({ shots, errors }));
