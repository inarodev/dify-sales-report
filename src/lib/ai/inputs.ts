// DBの日報と案件を、AIに渡す文章にする
import { addDays, formatDate } from "@/lib/dates";
import type { Db } from "@/lib/db/client";
import { RIVALS } from "@/lib/domain";
import {
  type DealProgress,
  listDealProgress,
  listMembers,
  listReports,
  type Report,
} from "@/lib/db/queries";
import { reportChunk } from "@/lib/dify/knowledge";
import type { ReportInput } from "@/lib/report-input";
import type { Digest } from "@/lib/ai/results";

/** 同じ話題が続いているか、止まっているかを見るために渡す、前の日報の日数 */
const RECENT_DAYS = 14;
/** この日数だけ活動がなければ、止まっているとみなす */
const STALLED_DAYS = 14;

const reportsBetween = (db: Db, from: string, to: string, memberId?: string) =>
  listReports(
    db,
    { from, to, ...(memberId ? { memberId } : {}) },
    { limit: 500, offset: 0 },
  ).reverse();

const toText = (reports: Report[], dealIds = true) =>
  reports.map((r) => reportChunk(r, { dealIds })).join("\n\n") || "（なし）";

/** 所感の中で、その会社に触れた文と次の文。雑談に埋もれた大事な話を、案件の判定で見落とさないように抜き出す */
export function mentionsIn(note: string, customerName: string): string {
  const sentences = note.match(/[^。！？\n]+[。！？]?/g) ?? [];
  return sentences
    .filter(
      (s, i) =>
        s.includes(customerName) || sentences[i - 1]?.includes(customerName),
    )
    .join("");
}

/**
 * 進行中の案件の、その日の時点での状態。reportsは、所感での言及を探す日報。
 * 日数の計算や、止まっているかの判断はAIに任せず、ここで済ませる
 */
function dealsText(
  db: Db,
  date: string,
  reports: Report[],
  {
    memberId,
    dealIds = true,
  }: { memberId?: string | undefined; dealIds?: boolean } = {},
) {
  const deals = listDealProgress(db, date).filter(
    (d) => !memberId || d.member_id === memberId,
  );
  const text = deals
    .map((d) => {
      const lines = [
        `${dealIds ? `案件ID:${d.id} ` : ""}${d.customer_name}／${d.kind}・${d.title}／担当：${d.member_name}／初回訪問：${d.first_visit_date}`,
        `最後の活動：${d.last_date}（${d.idle_days}日前、${d.last_type}、日報ID:${d.last_report_id}）${d.last_content}`,
      ];
      if (d.last_said) lines.push(`そのとき顧客に言われたこと：${d.last_said}`);
      lines.push(`次のアクション：${d.last_next || "書かれていない"}`);
      if (d.idle_days >= STALLED_DAYS)
        lines.push(`★${STALLED_DAYS}日以上、動きがない`);
      for (const r of reports) {
        const mention = mentionsIn(r.note, d.customer_name);
        if (mention)
          lines.push(
            `所感での言及（${r.report_date}、日報ID:${r.id}）：${mention}`,
          );
      }
      if (d.confirmed_judgement) {
        lines.push(
          `上司が前に確定した判定（${d.confirmed_date}）：${d.confirmed_judgement}${d.confirmed_note ? `／${d.confirmed_note}` : ""}`,
        );
      }
      return lines.join("\n");
    })
    .join("\n\n");
  return { deals, text: text || "（なし）" };
}

/** 動きのない案件の「気になる点」。日数だけで決まるので、AIに任せず必ず出す */
function stalledConcerns(deals: DealProgress[]): Digest["concerns"] {
  const stalled = deals.filter((d) => d.idle_days >= STALLED_DAYS);
  if (stalled.length === 0) return [];
  return [
    {
      type: "止まっている案件",
      title: `${STALLED_DAYS}日以上、動きのない案件が${stalled.length}件`,
      detail: stalled
        .map(
          (d) =>
            `${d.customer_name}（${d.member_name}）は${formatDate(d.last_date)}の${d.last_type}が最後で、次のアクションは${d.last_next ? `「${d.last_next}」` : "書かれていません"}。`,
        )
        .join(""),
      report_ids: stalled.map((d) => d.last_report_id),
    },
  ];
}

/** 毎朝のまとめ */
export function summaryInput(db: Db, date: string) {
  const reports = reportsBetween(db, date, date);
  const recent = reportsBetween(
    db,
    addDays(date, -RECENT_DAYS),
    addDays(date, -1),
  );
  const { deals, text } = dealsText(db, date, [...recent, ...reports]);
  return {
    inputs: {
      task: "summary",
      target: `${date}（${formatDate(date)}）の日報`,
      reports: toText(reports),
      recent_reports: toText(recent),
      deals: text,
    },
    // 案件の最後の活動は2週間より前のこともあるので、根拠に使えるIDに含める
    reportIds: new Set(
      [...reports, ...recent]
        .map((r) => r.id)
        .concat(deals.map((d) => d.last_report_id)),
    ),
    dealIds: deals.map((d) => d.id),
    reportCount: reports.length,
    stalledConcerns: stalledConcerns(deals),
  };
}

/** 競合の名前が、どの会社の商談で出たか。AIに集めさせると関係のない会社が混ざるので、ここで集計する */
export function rivalsText(reports: Report[]): string {
  const lines = RIVALS.flatMap((rival) => {
    const found = new Map<string, Set<number>>();
    for (const r of reports) {
      for (const a of r.activities) {
        if (
          !a.customer_name ||
          !`${a.content}${a.customer_said}${a.next_action}`.includes(rival)
        )
          continue;
        found.set(
          a.customer_name,
          (found.get(a.customer_name) ?? new Set()).add(r.id),
        );
      }
    }
    if (found.size === 0) return [];
    return [
      `${rival}：${[...found].map(([name, ids]) => `${name}（日報ID:${[...ids].join("・")}）`).join("、")}`,
    ];
  });
  return lines.join("\n") || "（なし）";
}

/** 会議（memberIdなし）・1on1（memberIdあり）の準備。dateまでの2週間の日報を使う */
export function prepInput(db: Db, date: string, memberId?: string) {
  const reports = reportsBetween(
    db,
    addDays(date, -RECENT_DAYS + 1),
    date,
    memberId,
  );
  // 案件のIDは答えに使わないので渡さない（渡すと、質問の文に写してしまう）
  const { deals, text } = dealsText(db, date, reports, {
    memberId,
    dealIds: false,
  });
  const member = memberId
    ? listMembers(db).find((m) => m.id === memberId)
    : undefined;
  // 間違ったIDのまま進むと、日報が空の準備ができてしまう
  if (memberId && !member)
    throw new Error(`担当者が見つかりません：${memberId}`);
  return {
    inputs: {
      task: "prep",
      target: member ? `${member.name}との1on1` : "次の営業会議",
      reports: toText(reports, false),
      recent_reports: "",
      deals: `${text}\n\n# 競合の名前が出た会社（集計済み。ここにない会社では出ていない）\n\n${rivalsText(reports)}`,
    },
    reportIds: new Set(
      reports.map((r) => r.id).concat(deals.map((d) => d.last_report_id)),
    ),
  };
}

/** 入力時のひと声。まだ保存していない日報 */
export function checkInput(
  input: ReportInput,
  customerName: (id: string) => string,
) {
  const text = input.activities
    .map((a, i) =>
      [
        `活動${i + 1}：${a.activityType}／訪問先：${a.customerId ? customerName(a.customerId) : "なし"}`,
        `商談内容：${a.content}`,
        `顧客に言われたこと：${a.customerSaid || "（空欄）"}`,
        `次のアクション：${a.nextAction || "（空欄）"}`,
      ].join("\n"),
    )
    .join("\n\n");
  return {
    inputs: {
      task: "check",
      target: "提出前の日報",
      reports: `${text}\n\n所感：${input.note || "（空欄）"}`,
      recent_reports: "",
      deals: "",
    },
  };
}
