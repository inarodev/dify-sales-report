# Astroの規約

## 土台

- 土台がなければ`create astro`（minimal）で作り、`astro add tailwind`と、`tsconfig.json`の`paths`（`"@/*": ["./src/*"]`）を足す。資料やルールが先にあるときは、`tmp/`の中に作って中身を移し（見本の`README.md`・`AGENTS.md`・`public/`の中身は移さない）、`tmp/`は消す。今あるファイルは上書きしない
- コマンド：`format`は`prettier --write src`（`prettier-plugin-tailwindcss`と`prettier-plugin-astro@0.14.1`。1系ではクラスが並べ替わらない）、`lint`は`eslint src`（`eslint-plugin-astro`と`typescript-eslint`）、`typecheck`は`astro check`（`@astrojs/check`と`typescript@6`を入れる。7には未対応）

## 階層

```
src/
  pages/          ルーティング
  layouts/        ページの外枠
  components/     部品。1ページだけで使うものは<ページ名>/に置き（トップページはtop/Service.astroなど）、2ページ以上で使うようになったら直下へ移す
  content/        記事などのデータ
  actions/        フォームの処理
  scripts/        ブラウザで動くTypeScript
  styles/         global.css
  assets/         最適化する画像
  data/           サイト名などの定数
  types/          2つ以上のファイルで使う、手で書いた型
```

## コンポーネント

- `.astro`のファイル名はPascalCase（`SubKv.astro`）。`.ts`・`.tsx`と、URLになる`pages/`の中は、小文字のkebab-case
- propsは`interface Props`で型を書き、`Astro.props`から分割代入する
- `---`の中は「import→Props→データの取得→表示用の加工」の順に書く
- 記事などのデータ（`getCollection`）は`pages/`で取り、部品にはpropsで渡す。`pages/`に書くのは、これとレイアウト・部品の組み立てだけ（セクションは短くても部品に分ける）

## タイトルとOGP

- `layouts/Layout.astro`は、`title`と`description`を必須のpropsで受け取り、`<title>`・`description`・OGP・canonicalを出す。ページは必ず両方を渡し、`title`にはサイト名まで入れる（`会社概要 | サイト名`）
- canonicalと`og:url`は`new URL(Astro.url.pathname, Astro.site)`で、ページごとのURLにする。`astro.config`に`trailingSlash: "never"`を書き、canonical・sitemap・リンクを末尾の`/`なしにそろえる（公開先が末尾に`/`を付けて返すときだけ、`"always"`にする）
- サイト名・電話番号・住所・OGP画像など共通の値は`src/data/site.ts`に、本番のURLは`astro.config`の`site`に書く
- `@astrojs/sitemap`を入れ、`noindex`のページは`filter`で外す。`public/robots.txt`に`Sitemap: <本番のURL>/sitemap-index.xml`を書く

## JavaScript

- まず`.astro`とTailwindだけで作る。開閉やスクロール程度の動きは`src/scripts/`のTypeScriptで書く
- Reactなどの部品は、複雑な状態を持つところだけに使う。書き方は`docs/react.md`に合わせる
- `client:*`は、すぐ操作するものだけ`client:load`、画面外にあるものは`client:visible`にする。`client:only`は、サーバーで描画できないときだけ
- 要素は`data-*`属性で取得する。見た目用のクラスをJavaScriptから参照しない

## コンテンツと画像

- 記事などの繰り返しデータはContent Collectionsで管理し、`src/content.config.ts`にスキーマを書く
- 画像は`src/assets/`に置き、`astro:assets`の`<Image />`で出す。`public/`には、加工せずそのまま配るファイル（favicon、OGP、robots.txt）だけを置く
- Webフォントは、`Layout.astro`の`<head>`にGoogle Fontsの`<link>`（`preconnect`つき、`display=swap`）で書き、`@theme`の`--font-sans`につなぐ。`astro.config`の`fonts`は、日本語のフォントだと全ページのHTMLが重くなるので使わない
- フォームの送信はAstro Actionsで受ける（公開先に合うアダプターが必要）。`<form method="POST" action={actions.xxx} novalidate>`で送り、そのページには`export const prerender = false`を書く。エラーのときは、ページで`Astro.request.formData()`を読み直し、部品に渡して入力欄に戻す
- フォームには、`src/scripts/`のTypeScriptで、`submit`のときに送信ボタンを`disabled`にする処理を付ける（二重送信を止める）。「戻る」で戻ったページでは`disabled`のまま残るので、`pageshow`で外す
