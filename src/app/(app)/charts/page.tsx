import type { Metadata } from "next";
import { type BarRow, HorizontalBars } from "@/components/charts";
import { formatShort, today } from "@/lib/dates";
import { getDb } from "@/lib/db/client";
import { listClosedDeals } from "@/lib/db/summaries";
import { median } from "@/lib/median";
import { requireManager } from "@/lib/session";

export const metadata: Metadata = { title: "グラフ" };

export default async function ChartsPage() {
  await requireManager();
  const db = getDb();
  const lost = listClosedDeals(db, "失注", today());
  // 追加と更新は、もともと取引のあるお客さんで進み方が違うので、新規だけで比べる
  const won = listClosedDeals(db, "受注", today()).filter(
    (d) => d.kind === "新規",
  );

  const reasons: BarRow[] = [
    ...Map.groupBy(lost, (d) => d.lost_reason ?? "その他"),
  ]
    .map(([label, deals]) => ({
      label,
      value: deals.length,
      detail: deals.map((d) => d.customer_name).join("\n"),
    }))
    .sort((a, b) => b.value - a.value);
  const days: BarRow[] = won
    .map((d) => ({
      label: d.customer_name,
      value: d.days,
      detail: `${d.title}\n${formatShort(d.first_visit_date)}に初回訪問、${formatShort(d.closed_date)}に受注`,
    }))
    .sort((a, b) => a.value - b.value);
  const mid = median(won.map((d) => d.days));

  return (
    <>
      <h1 className="text-2xl font-semibold">グラフ</h1>
      <p className="mt-1 text-sm text-ink-soft">
        10月から12月に受注・失注した案件の集計です。AIは使っていません。
      </p>

      <section className="mt-8">
        <h2 className="text-xl font-semibold">失注の理由（{lost.length}件）</h2>
        <div className="mt-3 rounded border border-line bg-surface p-5">
          <HorizontalBars rows={reasons} unit="件" />
          <p className="mt-5 text-sm text-ink-soft sm:hidden">
            表は横に動かせます
          </p>
          {/* 幅が狭いと横にスクロールするので、tabIndexでキーボードでも移れるようにする */}
          <div
            role="region"
            aria-label="失注した案件の表"
            tabIndex={0}
            className="mt-2 overflow-x-auto sm:mt-5"
          >
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead className="border-b border-line text-ink-soft">
                <tr>
                  <th className="py-2 pr-4 font-normal">失注日</th>
                  <th className="py-2 pr-4 font-normal">お客さん</th>
                  <th className="py-2 pr-4 font-normal">担当</th>
                  <th className="py-2 pr-4 font-normal">理由</th>
                  <th className="py-2 font-normal">くわしく</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {lost.map((d) => (
                  <tr key={d.id} className="align-top">
                    <td className="py-2 pr-4 whitespace-nowrap">
                      {formatShort(d.closed_date)}
                    </td>
                    <td className="py-2 pr-4 whitespace-nowrap">
                      {d.customer_name}
                    </td>
                    <td className="py-2 pr-4 whitespace-nowrap">
                      {d.member_name}
                    </td>
                    <td className="py-2 pr-4 whitespace-nowrap">
                      {d.lost_reason}
                    </td>
                    <td className="py-2">{d.lost_detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-xl font-semibold">
          初回訪問から受注までの日数（新規{won.length}件）
        </h2>
        <div className="mt-3 rounded border border-line bg-surface p-5">
          {mid === null ? (
            <p>新規の受注はまだありません。</p>
          ) : (
            <>
              <p className="mb-3">短い順に並べると、真ん中は{mid}日です。</p>
              <HorizontalBars rows={days} unit="日" />
            </>
          )}
        </div>
      </section>
    </>
  );
}
