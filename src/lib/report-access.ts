import { notFound } from "next/navigation";
import { getDb } from "@/lib/db/client";
import { findReport, type Member, type Report } from "@/lib/db/queries";
import { canRead } from "@/lib/session";

/** URLのIDから日報を取る。ないときと、見てはいけないときは「見つかりません」にする */
export function loadReport(id: string, member: Member): Report {
  const report = /^\d{1,9}$/.test(id)
    ? findReport(getDb(), Number(id))
    : undefined;
  if (!report || !canRead(member, report)) notFound();
  return report;
}
