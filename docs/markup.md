# HTMLの書き方

コード例はReactの書き方。`.astro`では`className`を`class`、`htmlFor`を`for`、`dateTime`を`datetime`にする。

アクセシビリティは、WCAG 2.2のレベルAAを満たすように書く。デザインの側で満たせない所（文字と背景のコントラストなど）は、勝手に変えず、完了の報告で伝える。

## タグの選び方

UIライブラリに部品があるときは、その部品を使う。

| 場面 | タグ |
|---|---|
| ページの移動、外部リンク | `<a>`（Next.jsの内部リンクは`<Link>`） |
| その場の操作（開閉、切り替え、送信） | `<button type="button">`（送信だけ`type="submit"`） |
| 見出しのあるまとまり | `<section>` |
| それだけで読める記事や投稿 | `<article>` |
| 同じ種類のものの並び（カード、ナビ） | `<ul>`。手順など順番に意味があれば`<ol>` |
| 項目名と内容の組（会社概要、沿革） | `<dl>`。1組を`<div>`で囲む |
| 縦横の見出しで読む表（料金の比較） | `<table>` |
| 開閉する説明（よくある質問） | `<details>`と`<summary>` |
| モーダル | `<dialog>` |
| 日付 | `<time dateTime="2026-12-23">` |

## ページとセクションの形

- `<header>`・`<main>`・`<footer>`は共通レイアウト（Next.jsは`src/app/layout.tsx`、Astroは`src/layouts/Layout.astro`）に1つずつ置き、ページ側には書かない。ヘッダーとフッターは部品のファイルに分ける。`create-next-app`の見本の`page.tsx`にある`<main>`は、最初に外す
- 共通レイアウトの`<body>`の先頭に、`<main id="main">`へ飛ぶ`<a href="#main">本文へ移動</a>`を置く（`sr-only`にし、`focus:not-sr-only`でフォーカスしたときだけ見せる）
- セクションは次の形の共通部品`Section`（propsは`id`・`title`・`titleEn`と、薄い背景にする`muted`、下層ページのページ名を`h1`にする`titleAs`）にする。中身の幅と左右の余白は、共通部品の`Container`が持つ。デザインの「中身の幅」は余白を除いた幅なので、`max-w-*`には左右の余白を足す。どちらもなければ最初に作る

```tsx
<section id={id} className="py-16 md:py-24">
  <Container>
    <div className="flex flex-col gap-8 md:gap-12">
      <hgroup>
        <h2 className="text-2xl font-bold">{title}</h2>
        <p lang="en" className="text-sm uppercase">{titleEn}</p>
      </hgroup>
      {children}
    </div>
  </Container>
</section>
```

- 同じ形の繰り返しは、配列にして`map`で出す。同じHTMLを並べて書かない
- 件数が変わる一覧（お知らせ、絞り込みの結果など）は、0件のときの文も出す（資料になければ「該当する〇〇はありません」）。空の`<ul>`は出さない
- 404のページは、資料になくても作る（Next.jsは`src/app/not-found.tsx`、Astroは`src/pages/404.astro`）。文言が資料になければ、「ページが見つかりません」（英語の見出しは`Not Found`）と、トップページへのリンク「トップへ戻る」だけを置く
- エラーのページも、資料になくても作る（Next.jsは`src/app/error.tsx`、Astroは`prerender = false`のページがあるときだけ`src/pages/500.astro`）。文言が資料になければ、「ページを表示できませんでした」（英語の見出しは`Error`）と「トップへ戻る」だけを置く

## 見出し

- `<h1>`は1ページに1つ。トップページはキャッチコピー、ほかのページはページ名にする。ロゴは見出しにしない
- 日本語と英語を並べた見出しは`<hgroup>`で囲み、日本語を見出し、英語を`<p lang="en">`にする
- 英語を大文字で見せるときは、`About`と書いて`uppercase`を付ける

## 画像とアイコン

- `alt`には画像の内容を書く。飾りの画像や、隣の文章と同じ内容の画像は`alt=""`にする
- アイコンには`aria-hidden="true"`を付ける。アイコンだけのボタンやリンクは、中に`<span className="sr-only">メニューを開く</span>`を入れる

## リンク

- 共通のヘッダーやフッターからトップページのセクションへは、`/#service`のように`/`から書く（`#service`では下層ページで動かない）
- 電話番号は`<a href="tel:0312345678">03-1234-5678</a>`のように、`href`を数字だけにする

## フォーム

- 入力欄1つに`<label>`を1つ付け、`htmlFor`と`id`で結ぶ。`id`はセクションの`id`と重ならないように、Reactは`useId`、Astroは`contact-name`のように付ける
- ラジオボタンとチェックボックスのまとまりは、`<fieldset>`と`<legend>`で囲む
- エラーは入力欄のすぐ下に出し、入力欄（ラジオボタンは`<fieldset role="radiogroup">`）に`aria-invalid`と`aria-describedby`を付ける
- 送信に失敗しても、入力した内容は消さない

## 構造化データ

- JSON-LD（schema.org）を出す。トップページに`WebSite`と`Organization`（飲食店や美容室など、お客さんが来る店のサイトは`LocalBusiness`）、記事の詳細に`Article`、パンくずを出しているページに`BreadcrumbList`。ほかの型（`FAQPage`など）は、頼まれたときだけ書く
- 項目は次のものだけにし、ほかは頼まれたときだけ足す
  - `WebSite`：`name`・`url`
  - `Organization`・`LocalBusiness`：`name`・`url`・`telephone`・`address`（ロゴの画像があれば`logo`も。`LocalBusiness`で、営業時間を画面に出していれば`openingHoursSpecification`も）
  - `Article`：`headline`・`datePublished`・`mainEntityOfPage`・`author`・`publisher`（データにあれば`dateModified`・`image`も）。`author`と`publisher`は、サイト名の`Organization`にする（書き手の名前を画面に出していれば、`author`は`Person`）
- 値は、画面に出しているものと同じデータ（`site.ts`、記事のデータ）から作る。画面にない内容は書かない
- URLは`https://`から、日時は`2026-12-23T09:00:00+09:00`（日付しかないときは`T00:00:00+09:00`を付ける）、電話は`+81-3-1234-5678`の形で書く。住所は`PostalAddress`に分ける（`addressCountry`は`JP`）
- `<script type="application/ld+json">`は、共通部品`JsonLd`の1か所だけに書き、型ごとに`<JsonLd>`を1つずつ置く（`@graph`や配列にまとめない）。`JSON.stringify`した文字の`<`を`\u003c`に置き換えて出す（Next.jsは`dangerouslySetInnerHTML`、Astroは`set:html`。`next/script`は使わない）
