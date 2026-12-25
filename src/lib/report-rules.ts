import "server-only";
import { today } from "@/lib/today";
import { listCustomers } from "@/queries/customer";
import { listDealsOf } from "@/queries/deal";
import { findReportIdByDate } from "@/queries/report";
import type { ReportInput } from "@/schemas/report";
import type { ReportError } from "@/types/action-state";
import type { Db } from "@/types/db";

/** 新しい日報を保存できない理由。AIのひと声を待たせる前にも、保存するときにも確かめる */
export function findDateProblem(
  db: Db,
  memberId: string,
  input: ReportInput,
): ReportError | undefined {
  if (input.reportDate > today()) {
    return {
      status: "error",
      message: "入力を確かめてください",
      fieldErrors: { reportDate: "先の日付の日報は書けません" },
    };
  }
  const existingId = findReportIdByDate(db, memberId, input.reportDate);
  if (!existingId) return undefined;
  return {
    status: "error",
    message: "この日の日報は、もう提出しています",
    fieldErrors: { reportDate: "ほかの日付を選んでください" },
    existingId,
  };
}

/** 入力された訪問先と案件が、選べるものか（案件は本人のもので、訪問先と合っていること） */
export function findReferenceProblem(
  db: Db,
  memberId: string,
  input: ReportInput,
): string | undefined {
  const customerIds = new Set(listCustomers(db).map((c) => c.id));
  const deals = new Map(listDealsOf(db, memberId).map((d) => [d.id, d]));
  for (const [i, a] of input.activities.entries()) {
    if (a.customerId !== null && !customerIds.has(a.customerId)) {
      return `活動${i + 1}の訪問先が見つかりません`;
    }
    if (
      a.dealId !== null &&
      deals.get(a.dealId)?.customer_id !== a.customerId
    ) {
      return `活動${i + 1}の案件が訪問先と合っていません`;
    }
  }
  return undefined;
}
