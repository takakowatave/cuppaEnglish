# Cuppa English

イギリス英語の会話表現をクイズで覚えるスマホアプリ（iOS / Android）。800円の有料アプリ、ログインなし。

- Next.js 14 を静的書き出し（`output: 'export'`）して、Capacitor でアプリに同梱する。サーバーは使わない
- 表現データ（`app/data/phrases.json`）と音声（`public/audio/`）はアプリに同梱
- クイズの正誤・設定は端末に保存（`@capacitor/preferences`）。端末をまたいだ同期はしない
- 画面部品は RootLink（`takakowatave/rootlink_flashcard`）からコピーしたもの。元ファイルとの差分は各ファイル冒頭のコメント参照

## 表現データの流れ

1. アプリに同梱した `app/data/phrases.json` で必ず動く（オフライン可）
2. 起動時に RootLink の Supabase（デッキ `cuppa-british-english`）を読み、取れたら差し替えて端末に保存（`app/lib/remotePhrases.ts`）。読み取りのみ。失敗時は同梱データか前回取得分のまま
3. 後から追加した表現の音声は、同梱ファイルが無ければ Supabase Storage の公開 URL から再生（要オンライン）

起動時の取得には、ビルド時に `NEXT_PUBLIC_SUPABASE_URL` と `NEXT_PUBLIC_SUPABASE_ANON_KEY`（publishable key）が要る。`.env.local` に置く（git には入れない）。未設定なら同梱データだけで動く。

## 同梱データの更新（アップデート時）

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

Capacitor 8。appId は `app.cuppaenglish`（ストア登録後は変えられない）。`android/` と `ios/` はリポジトリに入っている。
Google Play は 2026-08-31 以降、新規アプリに Android 16（API 36）以上のターゲットを求める。`android/variables.gradle` は targetSdk 36。

ビルドは Mac で行う（Android Studio と Xcode が必要）。

```bash
# .env.local に NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY を書いておく（起動時の表現取得に使う）
npm ci
npm run build && npx cap sync
npx cap open android   # Android Studio で実機・エミュレータ実行
npx cap open ios       # Xcode で実行（初回は Signing の Team を選ぶ）
```

### Android のリリース署名

鍵はリポジトリに置かない。`~/keys/cuppaenglish/cuppaenglish-release.jks` に作り、Play App Signing に登録する。
パスワード類は `~/.gradle/gradle.properties` に書く（値を画面やログに出さない）。

```
CUPPA_STORE_FILE=/Users/<you>/keys/cuppaenglish/cuppaenglish-release.jks
CUPPA_STORE_PASSWORD=...
CUPPA_KEY_ALIAS=cuppaenglish
CUPPA_KEY_PASSWORD=...
```

```bash
cd android && ./gradlew bundleRelease   # app/build/outputs/bundle/release/app-release.aab を Play Console に上げる
```

ストアに上げるたびに `android/app/build.gradle` の `versionCode` を 1 つ上げる。
