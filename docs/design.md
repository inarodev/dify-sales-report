# 見た目の決まり（3つのアプリで共通）

問い合わせボット（スタッフ画面）・議事録デスク・営業日報の3つは、見た目の骨組みをそろえ、基調の色と帯の柄だけを変える。
このファイルは3つのリポジトリで同じ内容にする。変えるときは、3つとも直す。

`docs/tailwind.md`などのルールと食い違うときは、このファイルを優先する。

## そろえるものと、変えるもの

| そろえる | アプリごとに変える |
|---|---|
| shadcn/uiの部品と、その寸法 | 基調の色（`primary`・`accent`・`ring`と、背景や線の色み） |
| ヘッダーの形、中身の幅、2列の割合 | ヘッダーの上の帯の柄（高さは4px） |
| 書体、文字の大きさ、角丸、余白 | アプリの名前とメニュー |

問い合わせボットのショップ側のページは、お店のサイトなので対象にしない。今の色・書体・部品のまま残す。

## shadcn/uiの入れ方

```bash
npx shadcn@latest init --defaults --pointer   # base-nova（Base UI）、アイコンはlucide
npx shadcn@latest add button card input textarea native-select field label badge alert separator
npm uninstall cn shadcn tw-animate-css        # CLIが足すが、使わない
```

- 部品の`import { cn } from "cn"`を、`@/lib/utils`に直す（`add`するたびに要る）。CLIが`layout.tsx`・`utils.ts`・`globals.css`を書き換えたら、元に戻す
- 部品は`src/components/ui/`に公式の書き方のまま置き、直すのは寸法・色・variantだけにする。`export { }`でまとめる書き方、`[ ]`での指定、使っていないvariantも残す。あとで公式の新しい版と見比べられるようにするため
- 自作の部品（下の一覧）と画面は、`docs/`のルールどおりに書く
- ダークモードは作らない。OSの設定で部品の`dark:`が効かないように、`globals.css`に`@custom-variant dark (&:is(.dark *));`を書く

## 寸法

| もの | 値 |
|---|---|
| 書体 | IBM Plex Sans JP（400・500・600）。見出しは600、ラベルとボタンは500 |
| 文字と行の高さ | `xs` 12/18、`sm` 14/22、`base` 16/28、`lg` 18/28、`xl` 20/28、`2xl` 24/32（px） |
| 見出し | ページ名（`h1`）は`text-2xl`、まとまり（`h2`）は`text-lg`、行の中（`h3`）は`text-base` |
| 角丸 | `sm` 4px、`md` 6px（札・小さいボタン）、`lg` 8px（ボタン・入力欄・知らせ）、`xl` 12px（カード） |
| ボタンと入力欄の高さ | 36px（`sm`は32px、`lg`は40px）。文字は14px |
| スマホの入力欄の文字 | 16px（これより小さいと、iPhoneが押したときに拡大する） |
| カードの内側の余白 | 20px |
| まとまりの間隔 | 32px。見出しと中身の間は12px |

- カードは影を付けず、`border`の線で囲む
- 部品の中の端数（`text-[0.8rem]`や`rounded-[min(…)]`など）は、上の値に直す

## ページの枠

- **ヘッダー**：白い地（`bg-card`）に下線。左からアプリの名前、メニュー、右端に使っている人。いちばん上に4pxの帯を置く
- **メニュー**：今いる画面を、角丸の薄い塗り（`bg-accent`）で示す。スマホでは名前の下の段に置き、入りきらない分は折り返して、全部見せる
- **中身の幅**：`max-w-6xl`（1152px）、左右の余白は20px（`Container`）
- **2列**：本文と横の欄を2対1で並べ、横の欄は画面についてくる（`PageColumns`）。横の欄には、件数のまとめや、送信ボタンとその結果を置く。スマホでは本文の下に置く
- 読むだけ、または1列で足りる画面は、`Container`に`max-w-202`（中身768px）を付ける

## 色

名前はshadcn/uiに合わせ、次を必ず定義する。

`background`・`foreground`・`card`・`primary`・`secondary`・`muted`・`accent`（`background`のほかは、それぞれ`-foreground`も）・`border`・`input`・`ring`・`success`・`success-muted`・`warning-foreground`・`warning-muted`・`destructive`・`destructive-muted`

- 文字と地の差は4.5:1以上。`input`（操作できる部品の枠）は、白地とも背景とも差を3:1以上にする
- フォーカスの輪は、部品の`ring-ring/50`を`ring-ring/70`に直し、地との差を3:1以上にする
- 色だけで伝えない。札（`Badge`）には必ず言葉を入れる
- `Badge`には`success`・`warning`・`info`・`muted`、`Alert`には`info`・`warning`のvariantを足す

## 営業日報から写すファイル

営業日報（`dify-sales-report`）の`src/`にあるものを元にする。

- そのまま写す：`components/ui/`の`button`・`card`・`input`・`textarea`・`native-select`・`field`・`label`・`badge`・`alert`・`separator`（shadcn/ui）と、`form-field`・`text-field`・`textarea-field`・`select-field`・`button-link`・`row-card`（自作）、`components/layout/`の`container`・`page-columns`・`page-heading`・`section`・`nav-link`
- 直して使う：`components/layout/site-header.tsx`（帯の柄、名前、右端の中身）、`app/globals.css`（上の`@theme`の色だけ変える。下の`@theme`と`@layer base`は同じ）、`app/layout.tsx`の書体
