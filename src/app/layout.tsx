import type { Metadata } from "next";
import { IBM_Plex_Sans_JP } from "next/font/google";
import { SITE_DESCRIPTION, SITE_NAME } from "@/config/site";
import "@/app/globals.css";

const plex = IBM_Plex_Sans_JP({
  weight: ["400", "500", "600"],
  // 日本語の字は使う分だけ後から読み込まれる。先に読み込むのは英数字だけ
  subsets: ["latin"],
  variable: "--font-plex",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  // 手元で動かすデモなので、検索エンジンに載せない
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja" className={plex.variable}>
      <body className="min-h-dvh">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-30 focus:rounded-md focus:bg-card focus:px-4 focus:py-2"
        >
          本文へ移動
        </a>
        {children}
      </body>
    </html>
  );
}
