import Link from "next/link";

export default function NotFound() {
  return (
    <>
      <h1 className="text-2xl font-semibold">日報が見つかりません</h1>
      <p className="mt-3">消えたか、見られる人が決まっている日報です。</p>
      <Link
        href="/"
        className="mt-5 inline-block text-navy underline underline-offset-4"
      >
        最初の画面に戻る
      </Link>
    </>
  );
}
