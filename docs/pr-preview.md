# PRプレビュー（プレビューURL＋スクリーンショット）設計

## 目的

PRの見た目を、ブランチを手元に落とさずに確認できるようにする。

- **プレビューURL**: PRの内容をそのまま公開した専用のURL。ブラウザで実際に触って確かめる用
- **スクリーンショット**: 左メニューの各画面の画像をPRのコメントに並べる。開かなくても一目で分かる用（スマホでの確認向け）

## 全体の流れ

```
PRを開く / pushする
  └─ .github/workflows/pr-preview.yml
       1. PRのブランチを取得し、公開するファイルだけを集める（.github と docs は除く）
       2. Playwright で左メニューの各画面を 1280×900 で撮影 → screenshots/ に保存
       3. gh-pages ブランチの pr-preview/pr-<番号>/ に置いて push
       4. PRに「プレビューURL＋スクショ表」を1件だけコメント（以後は同じコメントを更新）

PRをマージする
  └─ プレビューは消さずに残す（その時点の版として触れる）。コメントのURLに「マージ済み」と書き足す

PRをマージせずに閉じる
  └─ pr-preview/pr-<番号>/ を消す（採用しなかった案は公開し続けない）
     コメントのスクショは gh-pages の過去のコミットを指しているので、閉じた後も見られる

master に push（PRのマージ含む）
  └─ .github/workflows/deploy.yml
       master の内容を gh-pages の直下に反映（pr-preview/ は消さずに残す）
```

## 公開場所

GitHub Pages の公開元を **`gh-pages` ブランチの `/`（ルート）** にする。

| 内容 | gh-pages 上の場所 | URL |
|---|---|---|
| 本番（master） | `/` | https://kodak37.github.io/x_demo/ |
| PR #N のプレビュー | `/pr-preview/pr-N/` | https://kodak37.github.io/x_demo/pr-preview/pr-N/ |
| PR #N のスクショ | `/pr-preview/pr-N/screenshots/<画面名>.png` | 上のURLの下 |

`.nojekyll` を置いて、GitHub Pages の Jekyll 処理を止めている（そのままのファイルを配信するため）。

## スクリーンショットの撮り方

- スクリプト: `.github/scripts/screenshots.mjs`
- 撮る画面: `index.html` の左メニューで `data-view` を持つ項目すべて（画面を足すと自動で撮影対象になる）
- サイズ: 1280×900、言語は日本語
- 授業で起きる画面サイズでも撮る（ファイル名にサイズが入る）
  - DevToolsを右に開いたとき: 920×900、さらに広く開いたとき: 680×900（プロフィール）
  - DevToolsを下に開いたとき: 1280×450（プロフィール）
  - スマホ: 390×844（ホームとプロフィール）
- 画面を開いたときにスクリプトのエラーが出たら、PRのコメントに警告を出す（プレビュー自体は出す）
- コメントの画像は `raw.githubusercontent.com` から gh-pages のコミットを指定して表示する。Pagesの設定や反映待ちに関係なくすぐ見られ、URLが固定なので古い画像がキャッシュで出ることもない

## 運用：CIが撮って、Claudeが見て判断する

- スクショを撮るのはCI（毎回・同じ条件）。Claudeが撮るのではない
- ClaudeがPRを作ったときは、CIのスクショを見て崩れやおかしな点がないか確認してから報告する。気になる点はPRのコメントには書かず、Kodakに直接伝える
- Kodakも同じスクショをPRのコメントで見られる
- 手順は `CLAUDE.md` に書いてある

## 決めたこと・制約

- **外部のActionは使わない**: GitHub公式の `actions/checkout`・`actions/setup-node`・`actions/github-script` と、git コマンドだけで組んでいる（依存を減らし、中身を読めば全部分かるようにするため）
- **gh-pages への push は1本ずつ**: 両ワークフローで `concurrency: gh-pages` を共有して、同時に push してぶつからないようにしている
- **フォークからのPRは対象外**: 書き込み権限がないため
- **プレビューは公開**: リポジトリが公開なので、プレビューURLも誰でも見られる（本番と同じ扱い。`robots.txt` と `noindex` で検索には載らない）
- **マージ済みのプレビューを残してよい理由**: x_demoはソースもgit履歴も公開で、秘密情報もサーバーもないため、古い版を公開し続けても新しく漏れるものがない。秘密情報やログイン・保存されるデータを扱うようになったら、この方針は見直す（同じドメインで古い版が動き続けるため）
- **反映に1〜2分**: gh-pages に push してから GitHub Pages が更新されるまで少し時間がかかる
- **費用**: 公開リポジトリなので GitHub Actions は無料

## 導入手順（最初の1回だけ）

1. このPRをマージする → `deploy.yml` が動いて `gh-pages` ブランチができる
2. GitHub の **Settings → Pages → Build and deployment** で、Source を「Deploy from a branch」、Branch を **`gh-pages` / `/ (root)`** にして Save
3. 本番URLが今まで通り開けることを確認する
4. 以後はPRを開けば自動でコメントが付く（すでに開いているPRは、次に push したときに付く）

## 戻したいとき

Settings → Pages の Branch を `master` に戻し、`.github/workflows/` の2ファイルを消す。`gh-pages` ブランチは消してよい。
