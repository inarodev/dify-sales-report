import type { Metadata } from "next";
import Link from "next/link";
import { JUDGEMENT_ORDER, JudgementBadge } from "@/components/judgement-badge";
import { JudgementForm } from "@/components/judgement-form";
import { SourceLinks } from "@/components/source-links";
import { formatDate } from "@/lib/dates";
import { getDb } from "@/lib/db/client";
import {
  listAssessments,
  listSummaryDates,
  reportRefs,
} from "@/lib/db/summaries";
import { requireManager } from "@/lib/session";

export const metadata: Metadata = { title: "案件" };

export default async function DealsPage() {
  await requireManager();
  const db = getDb();
  const date = listSummaryDates(db)[0];
  if (!date) {
    return (
      <>
        <h1 className="text-2xl font-semibold">案件</h1>
        <p className="mt-5">
          案件の判定は、
          <Link
            href="/today"
            className="text-navy underline underline-offset-4"
          >
            今朝のまとめ
          </Link>
          を作ると、ここに並びます。
        </p>
      </>
    );
  }
  const assessments = listAssessments(db, date);
  const refs = reportRefs(
    db,
    assessments.flatMap((a) => a.report_ids),
  );
  // 上司が確定した判定があれば、そちらで分ける
  const groups = Map.groupBy(
    assessments,
    (a) => a.confirmed_judgement ?? a.ai_judgement,
  );
  const confirmed = assessments.filter((a) => a.confirmed_at).length;
  return (
    <>
      <h1 className="text-2xl font-semibold">案件</h1>
      <p className="mt-1 text-sm text-ink-soft">
        {formatDate(date)}までの日報から、進行中の{assessments.length}
        件をAIが判定しました。確定した判定は、次のまとめでAIに伝わります（確定済み
        {confirmed}件）。
      </p>
      {JUDGEMENT_ORDER.filter((j) => groups.has(j)).map((j) => (
        <section key={j} className="mt-8">
          <h2 className="flex items-center gap-3 text-lg font-semibold">
            <JudgementBadge judgement={j} /> {groups.get(j)!.length}件
          </h2>
          <ul className="mt-3 divide-y divide-line rounded border border-line bg-surface px-5">
            {groups.get(j)!.map((a) => (
              <li
                key={a.deal_id}
                className="grid gap-x-6 gap-y-3 py-4 md:grid-cols-[14rem_1fr_13rem]"
              >
                <div>
                  <h3 className="font-semibold">{a.customer_name}</h3>
                  <p className="text-sm text-ink-soft">
                    {a.deal_kind}・{a.deal_title}
                  </p>
                  <p className="text-sm text-ink-soft">
                    {a.member_name}
                    {a.amount !== null &&
                      `／${a.amount.toLocaleString("ja-JP")}円`}
                  </p>
                </div>
                <div className="min-w-0">
                  <p>{a.ai_reason}</p>
                  {a.confirmed_judgement &&
                    a.confirmed_judgement !== a.ai_judgement && (
                      <p className="mt-1 text-sm text-ink-soft">
                        AIの判定は「{a.ai_judgement}」でした
                      </p>
                    )}
                  <SourceLinks ids={a.report_ids} refs={refs} />
                </div>
                {/* まとめ直すとAIの判定が変わるので、keyで入力欄も作り直す */}
                <JudgementForm
                  key={`${a.ai_judgement}${a.confirmed_at}`}
                  assessment={a}
                  date={date}
                />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
