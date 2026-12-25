import type { Report } from "@/lib/db/queries";

/** 日報の中身（活動と所感）。一覧と詳細で同じ見せ方をする */
export function ReportBody({ report }: { report: Report }) {
  return (
    <>
      <ol className="divide-y divide-line">
        {report.activities.map((a) => (
          <li
            key={a.seq}
            className="grid gap-x-6 gap-y-1 py-4 sm:grid-cols-[11rem_1fr]"
          >
            <div>
              <p className="font-semibold">
                {a.customer_name ?? a.activity_type}
              </p>
              {a.customer_name && (
                <p className="text-sm text-ink-soft">{a.activity_type}</p>
              )}
              {a.deal_title && (
                <p className="text-sm text-ink-soft">
                  {a.deal_kind}・{a.deal_title}
                </p>
              )}
            </div>
            <div className="min-w-0 space-y-2">
              <p className="break-words whitespace-pre-wrap">{a.content}</p>
              {a.customer_said && (
                <p className="rounded bg-voice-pale px-3 py-2 break-words whitespace-pre-wrap">
                  <span className="block text-sm font-semibold text-voice-ink">
                    顧客に言われたこと
                  </span>
                  {a.customer_said}
                </p>
              )}
              {a.next_action && (
                <p className="break-words whitespace-pre-wrap">
                  <span className="mr-2 text-sm font-semibold text-navy">
                    次のアクション
                  </span>
                  {a.next_action}
                </p>
              )}
            </div>
          </li>
        ))}
      </ol>
      {report.note && (
        <div className="grid gap-x-6 gap-y-1 border-t border-line py-4 sm:grid-cols-[11rem_1fr]">
          <p className="font-semibold">所感</p>
          <p className="min-w-0 break-words whitespace-pre-wrap">
            {report.note}
          </p>
        </div>
      )}
    </>
  );
}
