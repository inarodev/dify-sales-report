# Next.jsの規約（App Router）

## 土台

- 土台がなければ`create-next-app`で作る（TypeScript、Tailwind CSS、ESLint、App Router、`src/`、`@/*`）。資料やルールが先にあると止まるので、`tmp/`の中に作って中身を移し（見本の`README.md`・`AGENTS.md`・`public/`の中身は移さない）、`tmp/`は消す。今あるファイルは上書きしない
- `next dev`が`AGENTS.md`の末尾に足す英語のブロックは、そのまま残す（消しても、また足される）
- コマンド：`format`は`prettier --write src`（`prettier-plugin-tailwindcss`を使う）、`lint`は`eslint src`、`typecheck`は`next typegen && tsc --noEmit`

## 階層

```
src/
  app/            ルーティング専用（page、layout、error、routeなど）
  components/     部品
    ui/           どこでも使う小さな部品（ボタンと、ラベル・エラー文まで含めた入力欄は1か所だけでもここ。属性は使う側から渡せるようにする）
    layout/       ページの枠（ヘッダー、フッター、Container、Section）
    <機能名>/     その機能やページだけの部品（contact/、トップページはhome/service-section.tsxなど）
  actions/        Server Actions（contact.ts）
  queries/        データの取得（works.ts）
  schemas/        Zodスキーマと、そこから作る型（contact.ts）
  hooks/          フック（use-xxx.ts）
  lib/            外部サービスの設定、共通の関数
  types/          2つ以上のファイルで使う、手で書いた型（action-state.ts）
  config/         サイト名とナビ（site.ts）、環境変数
```

- 同じ機能のファイルは、どのフォルダでも同じ名前にする（`components/contact/`、`actions/contact.ts`、`schemas/contact.ts`）
- 2つ以上の機能で使う部品は、`components/<機能名>/`から`components/ui/`へ移す
- `app/`のファイルを、ほかのフォルダからimportしない。`ui/`から`components/<機能名>/`をimportしない

## ルーティングとデータ取得

- `app/`はルーティング専用。`page.tsx`は「データを取る→`components/`の部品に渡す」だけにする
- Server Componentを基本にし、`"use client"`は操作が必要な末端の部品にだけ付ける（`error.tsx`は`"use client"`が必須なので例外）
- データは`src/queries/<機能名>.ts`の関数で取り、関数の先頭に`"use cache"`を書く（人によって変わるデータは除く）。部品の中に直接クエリを書かない
- 互いに依存しない取得は`Promise.all`で並べる
- `params`・`searchParams`は`await`し、型は`PageProps<"/works/[slug]">`を使う。値は検証し、不正なら`notFound()`
- `searchParams`を使うページには`loading.tsx`も置く（初期設定の`cacheComponents`では、ないとビルドが失敗する）。中身は`Container`と`<p role="status">読み込み中です</p>`だけにし、見出しは置かない。下の階層のページにも効くが、ルートグループで分けない（ないURLで、中身が空のHTMLが返る）
- ビルド時にURLがわかる`params`のページには、`generateStaticParams`・`export const ensureStatic = "navigation"`・`export const instant = false`を書く（`ensureStatic`がないと、ないURLが404にならないことがある。`instant`がないと、`next dev`でエラーが出る）
- 絞り込み・ページ番号・タブなど、URLで共有したい状態は`searchParams`に持つ

## タイトルとOGP

- すべての`page.tsx`に、`metadata`（`params`で内容が変わるページは`generateMetadata`）で`title`・`description`・`alternates.canonical`を書く
- サイト共通の`metadataBase`・`title.template`（`%s | サイト名`）・`openGraph`（サイト名、画像）・`twitter`は、`src/app/layout.tsx`にだけ書く。トップページには`title.template`が効かないので、`title`に`〜 | サイト名`まで書く
- ページには`openGraph`を書かない。`title`と`description`からOGPも作られる。書くと共通の画像やサイト名が消える（ページ専用の画像は`opengraph-image`のファイルで置く）
- `src/app/sitemap.ts`と`src/app/robots.ts`を置く。sitemapには`noindex`のページを入れず、`lastModified`は記事の更新日がわかるページにだけ書く。robotsにはsitemapのURLを書く

## Server Actions

- `src/actions/<機能名>.ts`に置き、名前は「動詞＋対象＋Action」にする（`sendContactAction`、`saveRulesAction`）
- 外から直接呼べる入口として扱い、「権限の確認→Zodで検証→処理→再検証→結果を返す」の順に書く
- 入力エラーはthrowせず、次の形で返す。型は`src/types/action-state.ts`に1つだけ置く

```ts
export type ActionState =
  | { status: "idle" }
  | { status: "error"; message?: string; fieldErrors?: Record<string, string> }
  | { status: "success" };
```

- 画面側は`useActionState`で受け取り、`<form>`には`action={formAction}`と`onSubmit`の両方を付ける。`onSubmit`で`preventDefault`して`startTransition(() => formAction(formData))`で送る（`action`だけだと、エラーのときに入力が消える。`onSubmit`だけだと、JavaScriptが動かないときに、入力した内容がURLに載る）
- `useActionState`には、Server Actionを呼ぶ画面側の関数を渡す。その中で、通信の失敗を`catch`して同じ形で返し、`success`なら`<form>`を`reset()`してから`router.push`で完了ページへ移動する（`redirect`と`useEffect`は使わない）
- `route.ts`は、Webhook、外部から呼ばれるAPI、`"use client"`の部品があとからデータを読むとき（入力の候補など）に使う。自分の画面からの更新はServer Actionsで行い、Server Actionsをデータの読み込みには使わない

## 秘密情報

- `queries/`のファイルと、秘密の値を使うファイルには`import "server-only"`を書く
- 秘密の値に`NEXT_PUBLIC_`を付けない
