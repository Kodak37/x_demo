// スライド用の合成画像を1枚ずつ作る。?shot=名前 で開く。
// 左はサイト本体（iframe）、右の開発者ツールやメニューは「イメージ」として描いたもの。
const stage = document.getElementById("stage");
const W = innerWidth, H = innerHeight;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function add(cls, style = {}, html = "") {
  const e = document.createElement("div");
  e.className = cls;
  Object.assign(e.style, style);
  for (const k of ["left", "top", "width", "height", "fontSize"]) if (typeof style[k] === "number") e.style[k] = style[k] + "px";
  e.innerHTML = html;
  stage.append(e);
  return e;
}
const rectOf = (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
const pad = (r, p) => ({ x: r.x - p, y: r.y - p, w: r.w + 2 * p, h: r.h + 2 * p });
const union = (a, b) => { const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y); return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y }; };

// ---- サイト本体 ----
let CODE1 = "", CODE2 = "";
async function loadCodes() {
  const t = await (await fetch("../code.html")).text();
  const d = new DOMParser().parseFromString(t, "text/html");
  CODE1 = d.getElementById("code1").textContent.trim();
  CODE2 = d.getElementById("code2").textContent.trim();
}
async function site({ x = 0, y = 0, w, h, scale = 1, src = "../index.html", fw = 1280, fh, setup, origin, rightSel, rightPad = 0 }) {
  const box = add("site", { left: x, top: y, width: w || 10, height: h });
  const ifr = document.createElement("iframe");
  ifr.style.width = fw + "px";
  ifr.style.height = (fh || 2000) + "px";
  ifr.style.transform = `scale(${scale})`;
  box.append(ifr);
  await new Promise((r) => { ifr.onload = r; ifr.src = src; });
  const win = ifr.contentWindow, doc = ifr.contentDocument;
  await doc.fonts.ready;
  if (setup) await setup(win, doc);
  await sleep(400);
  const q = (sel) => { const e = doc.querySelector(sel); if (!e) throw new Error("not found: " + sel); return e.getBoundingClientRect(); };
  const [ox, oy] = origin ? origin(q) : [0, 0];
  ifr.style.left = -ox * scale + "px";
  ifr.style.top = -oy * scale + "px";
  if (!w && rightSel) { w = (q(rightSel).right - ox + rightPad) * scale; box.style.width = w + "px"; }
  const map = (sel, p = 0) => { const r = q(sel); return pad({ x: x + (r.left - ox) * scale, y: y + (r.top - oy) * scale, w: r.width * scale, h: r.height * scale }, p); };
  return { win, doc, q, map, w, box };
}
const toProfile = (win, doc) => doc.querySelector('.nav-item[data-view="profile"]').click();

// ---- 飾り ----
const ring = (r, round = false) => add("ring" + (round ? " round" : ""), { left: r.x, top: r.y, width: r.w, height: r.h });
const callout = (x, y, text, size = 48) => add("callout", { left: x, top: y, fontSize: size }, text);
const badge = (x, y, n, size = 34) => add("badge", { left: x, top: y, fontSize: size }, String(n));
function cursor(x, y, size = 56) {
  return add("cursor", { left: x, top: y, width: size, height: size * 1.45 },
    `<svg viewBox="0 0 20 29" width="${size}" height="${size * 1.45}"><path d="M1.5 1.5 L1.5 22.5 L6.6 17.6 L10.2 26.2 L13.6 24.8 L10.1 16.3 L17.2 16.3 Z" fill="#fff" stroke="#000" stroke-width="1.6" stroke-linejoin="round"/></svg>`);
}
function menu(items, size = 30) {
  const html = items.map((t) => t === "-" ? '<div class="sep"></div>' : t.startsWith("*") ? `<div class="it hi">${esc(t.slice(1))}</div>` : `<div class="it">${esc(t)}</div>`).join("");
  return add("menu", { left: 0, top: 0, fontSize: size }, html);
}
const place = (e, x, y) => { e.style.left = x + "px"; e.style.top = y + "px"; };
const PAGE_MENU = ["戻る", "進む", "再読み込み", "-", "名前を付けて保存...", "印刷...", "-", "ページのソースを表示", "*検証"];
const IMAGE_MENU = ["新しいタブで画像を開く", "名前を付けて画像を保存...", "画像をコピー", "画像アドレスをコピー", "-", "*検証"];

// 開発者ツール（イメージ）。lines は HTML 文字列か {html, sel}
const o = (name, attrs = {}, close = false) => `<span class="t">&lt;${name}</span>` + Object.entries(attrs).map(([k, v]) => ` <span class="a">${k}</span>=<span class="v">"${v}"</span>`).join("") + `<span class="t">&gt;</span>` + (close ? "" : "");
const c = (name) => `<span class="t">&lt;/${name}&gt;</span>`;
const dots = `<span class="x">…</span>`;
const ar = (open) => `<span class="arrow">${open ? "▼" : "▶"}</span>`;
const sp = (n) => `<span class="arrow"></span>`.repeat(n);
function devtools({ x, y = 0, w = W - x, h = H - y, tab = "Elements", size = 32, lines = [], ringTab = false, lower = false, console: isCon = false, noTabs = false }) {
  const tabs = ["Elements", "Console", "Sources", "Network"].map((t) => `<span class="tab${t === tab ? " on" : ""}${t === tab && ringTab ? " ring-on" : ""}">${t}</span>`).join("") + '<span class="tab">»</span>';
  const bar = isCon ? `<div class="bar"><span>⊘</span><span>top ▾</span><span>Filter</span></div>` : "";
  const body = lines.flat().map((l) => typeof l === "string" ? `<div class="ln">${l}</div>` : `<div class="ln${l.sel ? " sel" : ""}">${l.html}</div>`).join("");
  const low = lower ? `<div class="lower">Styles　Computed　Layout</div>` : "";
  return add("dt", { left: x, top: y, width: w, height: h, fontSize: size }, `${noTabs ? "" : `<div class="tabs">${tabs}</div>`}${bar}<div class="code${isCon ? " con" : ""}">${body}</div>${low}`);
}
const P = (code) => code.split("\n").map((l, i) => ({ html: `<span class="p">${i === 0 ? "›" : ""}</span>${esc(l)}` }));
const conCode = (code) => P(code);
const conRes = (v) => ({ html: `<span class="p r">‹</span>${esc(v)}` });
const conPrompt = () => ({ html: `<span class="p">›</span><span class="caret"></span>` });

function browser({ x = 0, y = 0, w = W, size = 28, tabs, url, ringReload = false }) {
  const t = tabs.map((b) => `<div class="btab${b.on ? " on" : ""}${b.ring ? " ring-on" : ""}">${esc(b.label)}</div>`).join("");
  return add("browser", { left: x, top: y, width: w, fontSize: size },
    `<div class="tabstrip">${t}</div><div class="toolbar"><span class="nav">←</span><span class="nav">→</span><span class="nav${ringReload ? " ring-on" : ""}">↻</span><span class="url">${esc(url)}</span></div>`);
}
const Y_TAB = "(3) 山田 太郎 / Y";
const URL_Y = "kodak37.github.io/x_demo/";

// ---- よく使う左側：プロフィールのメイン列 ----
const profileColumn = (extra = {}) => ({
  w: 640, scale: 1, fh: 1200,
  origin: (q) => [q(".main").left - 26, q(".profile-cover").top - 10],
  ...extra,
  setup: async (win, doc) => { toProfile(win, doc); await sleep(200); if (extra.after) await extra.after(win, doc); },
});
const followersSel = ".profile-stats span:nth-child(2)";
const nameUnion = (s) => union(s.map("#my-name-text"), s.map("#my-name .verified-badge"));

// ---- 各ショット ----
const SHOTS = {
  async intro() {
    await site({ w: W, h: H, scale: W / 1280, fh: Math.ceil(H / (W / 1280)) + 2 });
  },

  async odai() {
    const s = await site({ w: W, h: H, scale: 1.55, fh: 1200,
      origin: (q) => [q(".main").left - 4, q(".profile-cover").top + 120],
      setup: async (win, doc) => {
        toProfile(win, doc);
        doc.getElementById("my-avatar").src = "images/avatar-gorilla.svg";
        doc.getElementById("my-name-text").textContent = "ゴリラ社長";
        doc.getElementById("my-bio").textContent = "バナナとコードが好き🍌 フォロワー1億人ありがとう！";
        doc.getElementById("followers-count").textContent = "100000000";
        doc.querySelector('#profile-posts [data-post-id="m1"] .post-text b').textContent = "5,000兆円";
        await sleep(300);
      } });
    const rs = [
      [pad(s.map("#my-avatar"), 5), true],
      [pad(nameUnion(s), 6), false],
      [pad(s.map("#my-bio"), 6), false],
      [pad(s.map(followersSel), 6), false],
      [pad(s.map('#profile-posts [data-post-id="m1"] .post-text b'), 6), false],
    ];
    rs.forEach(([r, round], i) => {
      ring(r, round);
      const bx = Math.min(r.x + r.w + 14, W - 70);
      if (i === 0) badge(r.x + r.w - 10, r.y - 6, 1);
      else if (i === 4) badge(r.x + r.w / 2 - 28, r.y - 64, 5);
      else badge(bx, r.y + r.h / 2 - 28, i + 1);
    });
  },

  async dt1() {
    const s = await site({ w: W, h: H, scale: 1.35, fh: 1100,
      origin: (q) => [q(".sidebar").left - 4, q('.nav-item[data-view="messages"]').top + 6] });
    const m = menu(PAGE_MENU, 32);
    place(m, 455, 30);
    cursor(418, -4, 60);
    callout(55, H - 165, "どこでも右クリック", 54);
  },

  async dt2() {
    const s = await site({ y: 0, h: H, scale: 0.776, fh: 960,
      origin: (q) => [q(".sidebar").left - 4, 0], rightSel: ".main", rightPad: 2 });
    const x = s.w;
    devtools({ x, size: 27, lower: true, lines: [
      `<span class="x">&lt;!DOCTYPE html&gt;</span>`,
      sp(0) + o("html", { lang: "ja" }),
      sp(1) + ar(false) + o("head") + dots + c("head"),
      sp(1) + ar(true) + o("body"),
      sp(2) + ar(false) + o("svg", { style: "display:none" }) + dots + c("svg"),
      { sel: true, html: sp(2) + ar(true) + o("div", { class: "layout" }) },
      sp(3) + ar(false) + o("nav", { class: "sidebar" }) + dots + c("nav"),
      sp(3) + ar(false) + o("main", { class: "main" }) + dots + c("main"),
      sp(3) + ar(false) + o("aside", { class: "right-side" }) + dots + c("aside"),
      sp(2) + c("div"),
    ] });
    callout(x + 150, H - 132, "これが開発者ツール", 48);
  },

  async m1a() {
    const s = await site({ w: W, h: H, scale: 1.85, fh: 1100,
      origin: (q) => [q(".sidebar").left - 4, q('.nav-item[data-view="profile"]').top - 228] });
    const r = pad(s.map('.nav-item[data-view="profile"]'), 6);
    ring(r);
    cursor(r.x + r.w * 0.62, r.y + r.h * 0.45, 64);
    callout(r.x + r.w + 70, r.y + r.h / 2 - 62, "← ここをクリック", 76);
  },

  async m1b() {
    const s = await site({ w: W, h: H, scale: 1.2, fh: 1100, setup: toProfile,
      origin: (q) => [q(".sidebar").left - 4, q('.nav-item[data-view="home"]').top - 40] });
    const r = pad(s.map(followersSel), 6);
    ring(r);
    const b = s.map("#followers-count");
    const cx = b.x + b.w + 2, cy = b.y + b.h * 0.45;
    const m = menu(PAGE_MENU, 30);
    const mr = rectOf(m), hi = rectOf(m.querySelector(".hi"));
    place(m, Math.min(cx + 40, W - mr.w - 8), Math.max(10, cy - (hi.y - mr.y) - hi.h / 2));
    cursor(cx, cy, 58);
    callout(28, H - 128, "「312」の上で右クリック", 50);
  },

  async m1c() {
    const s = await site(profileColumn({ h: H }));
    ring(pad(s.map(followersSel), 6));
    devtools({ x: 644, size: 34, lines: [
      ar(true) + o("div", { class: "profile-stats" }),
      sp(1) + ar(false) + o("span") + dots + c("span"),
      sp(1) + ar(true) + o("span"),
      { sel: true, html: sp(3) + o("b", { id: "followers-count" }) + `<span class="x hl">312</span>` + c("b") },
      sp(3) + `<span class="x">" フォロワー"</span>`,
      sp(2) + c("span"),
      c("div"),
    ] });
    const hl = rectOf(document.querySelector(".hl"));
    cursor(hl.x + hl.w * 0.7, hl.y + hl.h * 0.6, 60);
    callout(740, H - 200, "ここをダブルクリック", 56);
  },

  async m1d() {
    const s = await site(profileColumn({ h: H, after: (w, d) => { d.getElementById("followers-count").textContent = "100000000"; } }));
    const r = pad(s.map(followersSel), 6);
    ring(r);
    devtools({ x: 644, size: 34, lines: [
      ar(true) + o("div", { class: "profile-stats" }),
      sp(1) + ar(false) + o("span") + dots + c("span"),
      sp(1) + ar(true) + o("span"),
      { sel: true, html: sp(3) + o("b", { id: "followers-count" }) + `<span class="x ed">100000000</span>` + c("b") },
      sp(3) + `<span class="x">" フォロワー"</span>`,
      sp(2) + c("span"),
      c("div"),
    ] });
    callout(40, r.y + r.h + 40, "↑ 変わった！", 56);
    callout(740, H - 210, "数字を打って Enter", 56);
  },

  async m2a() {
    const s = await site({ w: W, h: H, scale: 1.15, fh: 1100, setup: toProfile,
      origin: (q) => [q(".sidebar").left - 4, q("#my-name-text").top - 205 / 1.15] });
    const r = pad(nameUnion(s), 6);
    ring(r);
    const cx = r.x + r.w * 0.62, cy = r.y + r.h * 0.55;
    const m = menu(PAGE_MENU, 32);
    const mr = rectOf(m);
    place(m, Math.min(cx + 30, W - mr.w - 22), Math.min(r.y + r.h + 26, H - mr.h - 20));
    cursor(cx, cy, 58);
    callout(30, 26, "名前の上で右クリック", 50);
  },

  async m2b() {
    const s = await site(profileColumn({ h: H }));
    ring(pad(nameUnion(s), 6));
    devtools({ x: 644, size: 34, lines: [
      ar(true) + o("div", { class: "profile-name", id: "my-name" }),
      { sel: true, html: sp(2) + o("span", { id: "my-name-text" }) + `<span class="x hl">山田 太郎</span>` + c("span") },
      sp(1) + ar(false) + o("svg", { class: "verified-badge" }) + dots + c("svg"),
      c("div"),
      o("div", { class: "profile-handle" }) + `<span class="x">@yamada_taro</span>` + c("div"),
    ] });
    const hl = rectOf(document.querySelector(".hl"));
    cursor(hl.x + hl.w * 0.75, hl.y + hl.h * 0.6, 60);
    callout(740, H - 210, "ここをダブルクリック", 56);
  },

  async m2c() {
    const s = await site(profileColumn({ h: H, after: (w, d) => { d.getElementById("my-name-text").textContent = "Taro"; } }));
    const r = pad(nameUnion(s), 6);
    ring(r);
    devtools({ x: 644, size: 34, lines: [
      ar(true) + o("div", { class: "profile-name", id: "my-name" }),
      { sel: true, html: sp(2) + o("span", { id: "my-name-text" }) + `<span class="x ed">Taro</span>` + c("span") },
      sp(1) + ar(false) + o("svg", { class: "verified-badge" }) + dots + c("svg"),
      c("div"),
      o("div", { class: "profile-handle" }) + `<span class="x">@yamada_taro</span>` + c("div"),
    ] });
    callout(r.x + r.w + 30, r.y + r.h / 2 - 50, "← 変わった！", 56);
    callout(740, H - 210, "名前を打って Enter", 56);
  },

  async m3a() {
    const s = await site({ w: W, h: H, scale: 1.15, fh: 1100, setup: toProfile,
      origin: (q) => [q(".sidebar").left - 4, q("#my-avatar").top - 40 / 1.15] });
    const r = pad(s.map("#my-avatar"), 5);
    ring(r, true);
    const cx = r.x + r.w * 0.6, cy = r.y + r.h * 0.5;
    const m = menu(IMAGE_MENU, 32);
    place(m, cx + 50, r.y + r.h * 0.75);
    cursor(cx, cy, 58);
    callout(30, H - 120, "アイコンの上で右クリック", 50);
  },

  async m3b() {
    const s = await site(profileColumn({ h: H }));
    ring(pad(s.map("#my-avatar"), 5), true);
    devtools({ x: 644, size: 32, lines: [
      ar(true) + o("div", { class: "profile-avatar-wrap" }),
      { sel: true, html: sp(2) + `<span class="t">&lt;img</span> <span class="a">id</span>=<span class="v">"my-avatar"</span>` },
      { sel: true, html: sp(3) + `<span class="a">src</span>=<span class="v">"images/avatar-<span class="hl">default</span>.svg"</span>` },
      { sel: true, html: sp(3) + `<span class="a">alt</span>=<span class="v">"プロフィールアイコン"</span>` },
      { sel: true, html: sp(3) + `<span class="a">width</span>=<span class="v">"133"</span> <span class="a">height</span>=<span class="v">"133"</span><span class="t">&gt;</span>` },
      c("div"),
      ar(false) + o("div", { class: "profile-name", id: "my-name" }) + dots + c("div"),
    ] });
    const hl = rectOf(document.querySelector(".hl"));
    cursor(hl.x + hl.w * 0.8, hl.y + hl.h * 0.7, 60);
    callout(740, H - 200, "default をダブルクリック", 56);
  },

  async m3c() {
    const s = await site(profileColumn({ h: H, after: async (w, d) => { d.getElementById("my-avatar").src = "images/avatar-gorilla.svg"; await sleep(300); } }));
    const r = pad(s.map("#my-avatar"), 5);
    ring(r, true);
    devtools({ x: 644, size: 32, lines: [
      ar(true) + o("div", { class: "profile-avatar-wrap" }),
      { sel: true, html: sp(2) + `<span class="t">&lt;img</span> <span class="a">id</span>=<span class="v">"my-avatar"</span>` },
      { sel: true, html: sp(3) + `<span class="a">src</span>=<span class="v">"images/avatar-<span class="ed">gorilla</span>.svg"</span>` },
      { sel: true, html: sp(3) + `<span class="a">alt</span>=<span class="v">"プロフィールアイコン"</span>` },
      { sel: true, html: sp(3) + `<span class="a">width</span>=<span class="v">"133"</span> <span class="a">height</span>=<span class="v">"133"</span><span class="t">&gt;</span>` },
      c("div"),
      ar(false) + o("div", { class: "profile-name", id: "my-name" }) + dots + c("div"),
    ] });
    callout(r.x + r.w + 26, r.y + r.h / 2 - 50, "← ゴリラに！", 56);
    callout(740, H - 210, "gorilla と打って Enter", 56);
  },

  async auto1() {
    const b = browser({ tabs: [{ label: Y_TAB, on: true }, { label: "コード置き場" }], url: URL_Y, ringReload: true });
    const bh = rectOf(b).h;
    const s = await site({ y: bh, w: W, h: H - bh, scale: 1.1, fh: 1000, setup: toProfile,
      origin: (q) => [q(".sidebar").left - 4, 0] });
    const nav = pad(s.map('.nav-item[data-view="profile"]'), 6);
    ring(nav);
    cursor(nav.x + nav.w * 0.55, nav.y + nav.h * 0.45, 56);
    ring(pad(s.map(followersSel), 6));
    const rl = rectOf(b.querySelector(".nav.ring-on"));
    callout(rl.x + rl.w + 40, bh + 18, "← ① ↻ を押す（F5キーでもOK）", 44);
    callout(300, H - 104, "② 312 に戻っていればOK", 48);
  },

  async auto2() {
    const s = await site(profileColumn({ h: H, w: 560 }));
    devtools({ x: 560, size: 32, tab: "Console", ringTab: true, console: true, lines: [conPrompt()] });
    const t = rectOf(document.querySelector(".tab.on"));
    cursor(t.x + t.w * 0.55, t.y + t.h * 0.45, 60);
    callout(660, 280, "Console をクリック", 56);
  },

  async auto3() {
    const b = browser({ tabs: [{ label: Y_TAB }, { label: "コード置き場", on: true, ring: true }], url: URL_Y + "code.html" });
    const bh = rectOf(b).h;
    const s = await site({ y: bh, w: W, h: H - bh, scale: 1, fw: W, fh: 1200, src: "../code.html" });
    const btn = pad(s.map('button[data-target="code1"]'), 6);
    ring(btn);
    cursor(btn.x + btn.w * 0.6, btn.y + btn.h * 0.5, 56);
    const tab = rectOf(b.querySelector(".ring-on"));
    callout(tab.x + 30, bh + 10, "↑「コード置き場」タブ", 46);
    callout(btn.x + btn.w + 30, btn.y + btn.h / 2 - 40, "← ①の「コピー」", 46);
  },

  async auto4() {
    const b = browser({ tabs: [{ label: Y_TAB, on: true, ring: true }, { label: "コード置き場" }], url: URL_Y });
    const bh = rectOf(b).h;
    const s = await site({ y: bh, h: H - bh, scale: 0.95, fh: 1000, setup: toProfile,
      origin: (q) => [q(".sidebar").left - 4, 0], rightSel: ".main", rightPad: 2 });
    devtools({ x: s.w, y: bh, size: 30, tab: "Console", console: true, lines: [conCode(CODE1)] });
    callout(50, bh + 24, "↑「Y」のタブに戻る", 48);
    callout(s.w + 60, H - 120, "Ctrl + V → Enter", 56);
  },

  async auto5() {
    const s = await site(profileColumn({ h: H, w: 610, after: (w, d) => { d.getElementById("followers-count").textContent = "1325"; } }));
    const r = pad(s.map(followersSel), 6);
    ring(r);
    devtools({ x: 610, size: 32, tab: "Console", console: true, lines: [conCode(CODE1), conRes("7"), conPrompt()] });
    callout(40, r.y + r.h + 46, "↑ どんどん増える！", 56);
  },

  async change() {
    const second = P(CODE1);
    second[second.length - 1] = { html: second[second.length - 1].html.replace(/\+ 1,/, '+ 1<span class="hl">000</span>,') };
    devtools({ x: 0, size: 25, tab: "Console", console: true, noTabs: true, lines: [conCode(CODE1), conRes("7"), second] });
    const last = [...document.querySelectorAll(".ln")].pop();
    const lr = rectOf(last);
    const a = callout(30, lr.y + lr.h + 26, "↑キーで 3行 がもう一度出る", 36);
    const ar2 = rectOf(a);
    callout(30, ar2.y + ar2.h + 16, "1 の後ろに 000 を足す", 36);
  },

  async flashy() {
    const s = await site({ y: 0, h: H, scale: 0.84, fh: Math.ceil(H / 0.84) + 2,
      origin: (q) => [q(".sidebar").left - 4, 0], rightSel: ".main", rightPad: 2,
      setup: async (win, doc) => { toProfile(win, doc); await sleep(200); win.eval(CODE2); await sleep(3600); } });
    devtools({ x: s.w, size: 32, tab: "Console", console: true, lines: [
      { html: `<span class="p">›</span>${esc('const emoji = "🦍";')}` },
      { html: `<span class="p"></span>${esc("const speed = 5;")}` },
      { html: `<span class="p"></span>…` },
      conRes("12"),
    ] });
    callout(220, H - 120, "画面がド派手に！", 56);
  },
};

(async () => {
  try {
    await document.fonts.ready;
    await loadCodes();
    const name = new URLSearchParams(location.search).get("shot");
    if (!SHOTS[name]) throw new Error("unknown shot " + name);
    await SHOTS[name]();
    await sleep(300);
    window.__ready = true;
  } catch (e) {
    window.__error = String(e && e.stack || e);
    window.__ready = true;
  }
})();
