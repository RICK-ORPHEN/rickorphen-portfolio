# RICK ORPHEN — portfolio

RICK ORPHEN のポートフォリオ。Vite + Three.js の静的サイト。

- 掲載する仕事は `src/data.js` の配列だけで決まる（名前・説明・リンク・スクリーンショット）
- 3D（クロームの目・軌道・ワイヤーフレームの地面・網点）は `src/scene.js`。最初の表示を軽くするため、あとから読み込む
- 軌道を回る物体は仕事ごとに一つ（計器・辞典・鍵…）。形は `src/sats.js`。押すとその仕事が開く
- 目は「ORPHEN」の O の位置に座る（スマホでは見出しの下の空きいっぱい）。場所は `src/main.js` の `stageNow()` が毎コマ測って渡す
- 開幕（半目で起きる → パチパチ → 左右確認 → びっくり → ページが出る）は `src/main.js` の `opening()`。毎回同じ内容で、スクロール・タップ・キーで飛ばせる
- ダイヤルは全ページに効く: 0 は落書きも縞もない「公式版」、80 以上で見出しに本音の落書きが出て、100 で操縦士が出る
- 履歴書はページ本編の `#career`。スクロールに合わせて操縦士が書き込む（`src/scribbler.js`）
- 効果音は `src/sound.js`（その場で合成・初期状態は無音）
- ギミック（文字化け・裏返し・ヒント）は `src/main.js`
- 日本語フォントは `tools/fonts.mjs` が build のたびに使用文字だけへ絞る
- スクリーンショットの網点版は `tools/shots.py` で作る（`public/shots/*-ht.webp`）
- 共有カード `public/og.png` は `tools/og.py` が実際の最初の画面（`/?og`）から撮る。名前やキャッチコピーを変えたら撮り直す

```
npm install
npm run dev     # 手元で確認
npm run build   # dist/ に出力（Vercel はこれを実行する）
```

`vercel.json` は本番の別名 `rickorphen-portfolio.vercel.app` だけを rickorphen.com へ転送する。ブランチごとのプレビュー URL は転送しないので、本番に出す前に実機で確かめられる。
