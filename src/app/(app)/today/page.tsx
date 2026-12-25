import type { Metadata } from "next";
import Link from "next/link";
import { JUDGEMENT_ORDER, JudgementBadge } from "@/components/judgement-badge";
import { SourceLinks } from "@/components/source-links";
import { SummarizeButton } from "@/components/summarize-button";
import { formatDate, formatTime, today } from "@/lib/dates";
import { getDb } from "@/lib/db/client";
import { countReports } from "@/lib/db/queries";
import {
  findSummary,
  listAssessments,
  previousReportDate,
  reportRefs,
} from "@/lib/db/summaries";
import { mailReady } from "@/lib/mail";
import { requireManager } from "@/lib/session";

export const metadata: Metadata = { title: "今朝のまとめ" };

export default async function TodayPage() {
  await requireManager();
  const db = getDb();
  const date = previousReportDate(db, today());
  if (!date) return <p>日報がまだありません。</p>;

  const count = countReports(db, { from: date, to: date });
  const summary = findSummary(db, date);
  if (!summary) {
    return (
      <>
        <h1 className="text-2xl font-semibold">今朝のまとめ</h1>
        <div className="mt-5 rounded border border-line bg-surface p-6">
          <p className="mb-4">
            {formatDate(date)}の日報が{count}
            件届いています。AIが読んで、要点と気になる点、案件の判定をまとめます。
          </p>
          <SummarizeButton label="前日分をまとめる" primary />
        </div>
      </>
    );
  }

  const refs = reportRefs(
    db,
    [...summary.members, ...summary.concerns].flatMap((x) => x.report_ids),
  );
  const assessments = listAssessments(db, date);
  const counts = Map.groupBy(
    assessments,
    (a) => a.confirmed_judgement ?? a.ai_judgement,
  );
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">今朝のまとめ</h1>
          <p className="mt-1 text-sm text-ink-soft">
            {formatDate(date)}の日報{count}件をAIがまとめたもの（
            {formatTime(summary.created_at)}
            作成）。大事な判断の前に、もとの日報を確かめてください。
          </p>
          {summary.mailed_at ? (
            <p className="text-sm text-ink-soft">
              {formatTime(summary.mailed_at)}にメールで送りました。
            </p>
          ) : (
            mailReady() && (
              <p className="text-sm text-danger">
                メールは送れていません。「まとめ直す」を押すと、もう一度送ります。
              </p>
            )
          )}
        </div>
        <SummarizeButton label="まとめ直す" primary={false} />
      </div>

      <p className="mt-5 max-w-3xl text-lg leading-relaxed">
        {summary.overall}
      </p>

      <section className="mt-8">
        <h2 className="text-xl font-semibold">気になる点</h2>
        {summary.concerns.length === 0 && (
          <p className="mt-3">気になる点は見つかりませんでした。</p>
        )}
        <ul className="mt-3 divide-y divide-line rounded border border-line bg-surface px-5">
          {summary.concerns.map((c, i) => (
            <li
              key={i}
              className="grid gap-x-6 gap-y-1 py-4 sm:grid-cols-[11rem_1fr]"
            >
              <p className="text-sm font-semibold text-voice-ink sm:pt-0.5">
                {c.type}
              </p>
              <div className="min-w-0">
                <h3 className="font-semibold">{c.title}</h3>
                <p className="mt-1">{c.detail}</p>
                <SourceLinks ids={c.report_ids} refs={refs} />
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8">
        <h2 className="text-xl font-semibold">案件の判定</h2>
        <p className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
          {JUDGEMENT_ORDER.filter((j) => counts.has(j)).map((j) => (
            <span key={j}>
              <JudgementBadge judgement={j} /> {counts.get(j)!.length}件
            </span>
          ))}
          <Link
            href="/deals"
            className="text-navy underline underline-offset-4"
          >
            案件ごとの理由を見て、判定を確定する
          </Link>
        </p>
      </section>

      <section className="mt-8">
        <h2 className="text-xl font-semibold">担当者ごと</h2>
        <ul className="mt-3 divide-y divide-line rounded border border-line bg-surface px-5">
          {summary.members.map((m) => (
            <li
              key={m.name}
              className="grid gap-x-6 gap-y-1 py-4 sm:grid-cols-[11rem_1fr]"
            >
              <h3 className="font-semibold">{m.name}</h3>
              <div className="min-w-0">
                <p>{m.summary}</p>
                <SourceLinks ids={m.report_ids} refs={refs} />
              </div>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
