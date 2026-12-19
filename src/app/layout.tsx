import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "営業日報｜社内アプリ",
  description: "営業日報をAIでまとめ、上司に毎朝届ける（ポートフォリオ用の作成例）",
  // 手元で動かすデモなので、検索エンジンに載せない
  robots: { index: false, follow: false },
};

// LayoutProps<"/">はNext.jsが自動で作る型。childrenなどの型を自分で書かなくてよい
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja">
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
