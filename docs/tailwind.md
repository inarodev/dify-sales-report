# Tailwind CSSの規約（v4）

## 書く場所

- 見た目はTailwindのクラスで書く。CSS Modules、`.astro`の`<style>`、SCSSは使わない
- CSSファイルは全体用の1つだけにする（Next.jsは`src/app/globals.css`、Astroは`src/styles/global.css`）。書くのは`@theme`（ダークモードなどで切り替える`:root`の変数を含む）、`@layer base`（`body`の背景・文字色・文字サイズなど）、`@keyframes`、ライブラリの読み込みだけ
- `@layer base`に`button:not(:disabled) { cursor: pointer; }`を書く（v4では、ボタンに乗せてもカーソルが指の形にならない）
- 設定は`@theme`に書き、`tailwind.config.js`は作らない
- `style`属性は、実行時に決まる値（進み具合の幅など）だけに使う
- MarkdownやCMSの本文はクラスを付けられないので、`@tailwindcss/typography`の`prose`で整える

## 値の決め方

- デザインデータの値に正確に合わせる。近い値に変えない（22pxを`gap-6`の24pxにしない）。小数のpxだけは、四捨五入して整数にする（0.5は大きいほうへ）
- 余白・幅・高さは数値のクラスで書く。1が4pxなので、pxを4で割った数にする（22pxは`gap-5.5`、15pxは`py-3.75`、335pxは`w-83.75`）。1px単位で合わせられるので、`gap-[22px]`とは書かない
- 文字サイズは、先にデザインで使うサイズを洗い出し、標準の名前に割り当てて`@theme`に書く。本文を`text-base`にし、ほかは標準の大きさがいちばん近い名前にし、同じ近さなら大きいほうにする（13pxは`text-sm`、19pxは`text-xl`、26pxは`text-2xl`）。行の高さも一緒に書く（`--text-2xl--line-height: 1.4`）。名前が重なったら、使う場所の多いほう（同じ数なら大きいほう）を`@theme`に書き、もう一方は何か所で使っても`text-[14px]/[1.5]`のように、行の高さも`/`で続けて直接書く
- `text-lead`のような独自の名前は作らない（`cn()`が色の指定と間違えて消すことがある）。角丸と影も、文字サイズと同じ決め方で標準の名前に割り当て、`@theme`で値を変える（10pxは`rounded-xl`、27pxは`rounded-3xl`。高さの半分の角丸も、`rounded-full`にせず値で割り当てる）
- 色は、役割の名前で`@theme`に定義する（`--color-primary`→`bg-primary`）。名前はshadcn/uiに合わせ、`background`・`foreground`・`primary`・`primary-foreground`・`muted`・`muted-foreground`・`border`・`destructive`（エラー）から選ぶ。足りないときだけ増やす。`bg-[#3f6da8]`や`text-blue-600`を部品に書かない
- `@theme`にない値が必要になったら、2か所以上で使うなら`@theme`に足す。`[ ]`での直接指定は、色を除く1か所だけの値（飾りの大きな文字の`text-[94px]`など）と、名前が重なった文字サイズ・角丸・影に限る

```css
@import "tailwindcss" source("../"); /* src/だけを調べる。ないと、ルールに書いた例までCSSになる */

@theme {
  --color-primary: #3f6da8;
  --text-sm: 0.8125rem; /* 13px */
  --text-sm--line-height: 1.6;
  --text-base: 0.9375rem; /* 15px */
  --text-base--line-height: 1.8;
}
```

## 並べ方

- スマホの見た目を先に書き、広い画面は`md:`（768px）で変える。`lg:`（1024px）は、タブレットのデザインもあるときだけ使う。`min-[744px]:`のような直接指定は使わない。デザインに別の幅の指定があるときだけ、`@theme`の`--breakpoint-md`などの値をremで変える（744pxは`46.5rem`。pxだと、`md:`と`lg:`の効く順番が狂う）
- 要素どうしの間隔は、親を`flex`か`grid`にして`gap-*`で空ける。`space-y-*`や、子ごとの`mt-*`は使わない
- 縦並びは`flex flex-col`、横並びは`flex`、列をそろえるときは`grid`を使う
- 部品のいちばん外側に`m-*`を書かない（中央に寄せる`Container`の`mx-auto`は別）。外側の余白は、置く側が決める

## クラスの分け方

- 条件付きのクラスは、Reactでは`cn()`（`src/lib/utils.ts`。`clsx`と`tailwind-merge`で作る）、`.astro`では`class:list`で書く
- クラス名を組み立てない。`bg-${color}`はCSSが作られないので、次のように完成した名前から選ぶ

```tsx
const VARIANTS = {
  primary: "bg-primary text-primary-foreground",
  outline: "border border-primary text-primary",
};
```

- 線・背景・余白まで同じ見た目のまとまり（カード、一覧の行など）を2か所以上に書くときは、部品に分ける。`@apply`や、クラスの文字列だけを入れた変数でまとめない（1つの部品の中で、リンクとボタンの両方に同じクラスを渡す変数は使ってよい）
