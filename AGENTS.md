# 営業日報AIまとめ

架空の会社「SAMPLE CLOUD」の社内アプリに、営業担当者の日報をまとめて気になる点を出すAI（Dify）を組み込んだデモ。ポートフォリオ用の作成例で、デプロイせずローカルで動かす。

## 最初に読むもの

計画やコードを書く前に、必ず全部読む。会話が要約されて中身が手元にないときは、もう一度読む。

- どの案件でも：`docs/typescript.md`、`docs/markup.md`、`docs/tailwind.md`
- Next.jsの案件：`docs/nextjs.md`、`docs/react.md`
- Astroの案件：`docs/astro.md`（Reactの部品を使うときは`docs/react.md`も）
- 資料：`docs/specification.md`（仕様）、`docs/design.md`（見た目の決まり）

資料とルールが食い違うときは、資料を優先する。

## コマンド

- 開発：`npm run dev`
- 整形：`npm run format`
- 確認：`npm run lint`、`npm run typecheck`、`npm run build`、`npm test`
- ブラウザで動かして確認：`npm run test:e2e`

ないコマンドは、`docs/nextjs.md`か`docs/astro.md`の「土台」を見て最初に足す。

## 作業のルール

- 新しいファイルを作る前に、似た部品や関数がないか探す
- ライブラリの追加（ルールに出てくるものは除く）、階層の変更、頼まれていないリファクタリングは、始める前にユーザーに聞く
- 既存の書き方とルールが食い違うときは、勝手に統一せず、ユーザーに聞く
- ルールどおりに書くとエラーになるときは、入っている版の公式ドキュメントに合わせて直し、完了の報告で伝える
- パッケージはnpmで入れる。pnpm・yarn・bunは使わない
- 終わったら「整形」を実行し、「確認」のコマンドをすべて通す

## Gitと点検

- 作業は`develop`ブランチで行う（なければ`main`から作る）。`main`には直接コミットしない。案件でブランチの決まりがあるときは、そちらに従う
- リポジトリやコミットがまだないときは、土台を作る前に`git init -b main`し、ルールと資料だけを`chore: ルールと資料を追加`で`main`にコミットしてから`develop`を作る（`main`への直接のコミットは、この1回だけ）
- 部品やセクションが1つできるごとに、「整形」と`lint`・`typecheck`を通してコミットし、それから次を書く。まとめて書いて、あとで分けない
- コミットメッセージは「種類: 内容」の1行で、内容は日本語で書く（`feat: お知らせ一覧を追加`）。種類は`feat`・`fix`・`style`・`refactor`・`docs`・`chore`から選ぶ
- ページが1つできるごとに、「最初に読むもの」の`docs/`を開いて読み直し（覚えていても省かない）、そのページのコードがルールどおりかを点検して、違う所を直す。送信完了や404のような小さいページは、次のページとまとめてよい
- サブエージェントが使えるなら、`docs/`を全部読んでから点検するように伝えて、点検を任せる
- pushと`main`へのマージは、頼まれたときだけ行う

## コードの置き方

- コードは必ずTypeScriptで書く（`.ts`・`.tsx`・`.astro`）。`.js`・`.jsx`は作らない。例外は、ツールが求める設定ファイル（`eslint.config.mjs`など）だけ
- コードは`src/`の中に置く。外に置くのは、設定ファイル、`public/`、`.env`だけ
- フォルダは、必要になったものだけ作る

## このプロジェクトだけの決まり

- UIライブラリ：shadcn/ui（Base UI版）。グラフだけRecharts。入れ方・寸法・色は`docs/design.md`に従う。`src/components/ui/`のshadcn/uiの部品は公式の書き方のまま残し、`docs/`の書き方のルールに合わせて書き換えない
- デザインのデータはない。`docs/design.md`と今の見た目を正とし、変えるときは報告する。セクションに英語の見出しは付けない（404とエラーのページには付ける）
- デプロイせず、ローカルで動かす。公開するURLがないので、`metadataBase`・`alternates.canonical`・`openGraph`・`twitter`・JSON-LD・`sitemap.ts`・`robots.ts`は置かず、全ページをnoindexにする。フッターに載せる内容がないので、`<footer>`も置かない
- `"use cache"`と`cacheComponents`は使わない。画面のデータは人によって変わり、`npm run db:reset`（別のプロセス）でも変わるので、毎回DBから読む
- ログインの前と後でページの枠が違うので、`<header>`と`<main>`は`src/app/layout.tsx`でなく、`login/layout.tsx`と`(app)/layout.tsx`に置く。ページの幅と左右の余白はページの`Container`が持ち、画面の中の見出し（`h2`）のあるまとまりは`Section`（`Container`を持たない）にする
- 権限のない人がServer Actionを呼んだときは、書きかけの内容が消えないように、ログイン画面へ移さず`ActionState`のエラーで知らせる
- AIに頼む処理（まとめ・準備・質問・ひと声）はServer Actionsにする。画面に答えを出すため、成功したときに結果も返す（`src/types/action-state.ts`の`PrepActionState`など）
- 日報の入力は、活動の数が変わり入れ子にもなるので、stateで持ち、JSONにしてhiddenの入力欄で送る。検証は`src/schemas/report.ts`の`reportFormSchema`で行う
- DBはNode.jsの`node:sqlite`で、SQLを直接書く。読むのは`src/queries/`、書くのは`src/lib/db/*-store.ts`に置く。どちらも`db`を最初の引数で受け取り、テストではメモリの中のDBを渡す
- `src/lib/db/`は、Playwrightからも読むので`server-only`を付けない（Playwrightは`server-only`を読み込めない）
- `dify/`には、Difyに読み込ませるものだけを置く（プロンプトと、生成したDSL）。整形すると中身が変わり、Difyへの読み込み直しが要るので、`dify/`は整形しない
- `dify/prompts/`・`src/dify/`・AIの答えの形（`src/schemas/`の`summary.ts`・`prep.ts`・`report.ts`の`checkSchema`）を変えたら`npm run build:dify`でDSLを作り直し、中身が変わっていたら、Difyへの読み込み直しが要ることを報告する
- `src/scripts/`は、Node.jsで直接動かす（`node --import ./src/scripts/module-hooks.ts`で`@/`を読めるようにする）。`npm run`のコマンドから呼ぶ
- `data/seed/`は`npm run seed:build`で作るダミーデータ（コードではないので`src/`の外に置く）。直接編集しない
- リポジトリは公開する。シークレットと実在の個人情報を入れない。ダミーのメールアドレスは`example.com`にする
- 本物の日報は使わない（無料枠のGeminiは、入力が改善に使われることがある）

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
