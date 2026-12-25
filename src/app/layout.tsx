import type { Metadata } from "next";
import { IBM_Plex_Sans_JP } from "next/font/google";
import "@/app/globals.css";

// subsetsのlatinは、最初に読み込んでおく英数字の分。日本語は使う文字の範囲だけを読み込む
const plex = IBM_Plex_Sans_JP({
  weight: ["400", "600"],
  subsets: ["latin"],
  variable: "--font-plex",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "営業日報", template: "%s｜営業日報" },
  description:
    "営業日報をAIでまとめ、上司に毎朝届ける（ポートフォリオ用の作成例）",
  // 手元で動かすデモなので、検索エンジンに載せない
  robots: { index: false, follow: false },
};

// LayoutProps<"/">はNext.jsが自動で作る型。childrenなどの型を自分で書かなくてよい
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja" className={plex.variable}>
      <body className="min-h-dvh font-sans text-[15px] leading-relaxed">
        {children}
      </body>
    </html>
  );
}
