# React

## 書き方

- コンポーネントは`export function Xxx()`で書く。アロー関数と`React.FC`は使わない
- named exportにする。default exportは、フレームワークが求めるファイル（`page.tsx`など）だけ
- ファイル名はkebab-case（`contact-form.tsx`、フックは`use-xxx.ts`）
- propsは引数で分割代入する。2個まではその場に型を書き、3個以上は`type Props`に分ける
- propsで渡す関数は`onXxx`、中の処理は`handleXxx`と名付ける
- 1ファイル200行を超えたら、役割で分けられないか見直す
- 三項演算子を入れ子にしない。早めにreturnするか、部品に分ける

## 状態とフック

- `useEffect`は、ブラウザAPI・外部ライブラリ・タイマーなどReactの外とつなぐときだけ使う。stateの変換やクリック後の処理には使わない
- `useMemo`・`useCallback`・`memo`は、遅いと確認できたときだけ使う
- `react-hooks`のlintエラーを、コメントで無効にして済ませない
