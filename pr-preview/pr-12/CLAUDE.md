# x_demo（Y）で作業するClaudeへ

オープンキャンパスの体験授業「なんちゃってハッキング」用の架空SNSです。概要は README.md。

## 壊してはいけないもの

授業でDevToolsから書き換える対象なので、次のidとクラスは名前を変えない・消さない。
`#followers-count`, `#my-name-text`, `#my-bio`, `#my-avatar`, `.layout`（code.html が使う）、「1,200円」の投稿

## PRを作ったら：CIのスクショを見て判断する

1. PRを作るかpushすると、`.github/workflows/pr-preview.yml` が左メニューの各画面を撮影し、PRにスクショ付きのコメントを1件付ける（設計は docs/pr-preview.md）
2. ワークフローが終わったら、スクショを取得して全部の画面を目で確認する
   `gh api "repos/Kodak37/x_demo/contents/pr-preview/pr-<番号>/screenshots/<画面名>.png?ref=gh-pages" -H "Accept: application/vnd.github.raw" > <保存先>.png`
3. 崩れ・表示されていない要素・スクリプトのエラー警告がないか確認し、あれば直してから報告する
4. 気になる点はPRのコメントには書かず、Kodakに直接伝える
