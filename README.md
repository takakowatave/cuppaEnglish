# Cuppa English

イギリス英語の会話表現をクイズで覚えるスマホアプリ（iOS / Android）。800円の有料アプリ、ログインなし。

- Next.js 14 を静的書き出し（`output: 'export'`）して、Capacitor でアプリに同梱する。サーバーは使わない
- 表現データ（`app/data/phrases.json`）と音声（`public/audio/`）はアプリに同梱
- クイズの正誤・設定は端末に保存（`@capacitor/preferences`）。端末をまたいだ同期はしない
- 画面部品は RootLink（`takakowatave/rootlink_flashcard`）からコピーしたもの。元ファイルとの差分は各ファイル冒頭のコメント参照

## 表現データの更新

RootLink の Supabase にあるデッキ `cuppa-british-english` の phrase_cards を書き出す。

```bash
# SUPABASE_URL / SUPABASE_ANON_KEY は env ファイル等から読み込む（コマンドラインに直接書かない）
set -a; . ./path/to/supabase.env; set +a
npm run export:phrases
```

- 読むのは公開読み取りのテーブルと公開バケットだけ（publishable key で足りる）
- 音声は RootLink で生成済みのものだけ取得する。未生成の表現は音声ボタンが薄く表示される

## 開発

```bash
npm install
npm run dev        # ブラウザで確認
npm run build      # out/ に静的書き出し
```

## ネイティブ

`capacitor.config.ts` の `appId` はストア登録後に変えられないので、確定してから追加する。

```bash
npx cap add ios
npx cap add android
npm run build && npx cap sync
```
