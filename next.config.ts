import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 開発サーバーの左下のボタンを出さない（紹介用の画面の撮影に写り込むため）
  devIndicators: false,
  // Tailwind CSSを、Next.jsのビルド（Turbopack）でCSSに変換する
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
      },
    },
  },
};

export default nextConfig;
