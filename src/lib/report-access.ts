import "server-only";
import { notFound } from "next/navigation";
import { getDb } from "@/lib/db/client";
import { findReport } from "@/queries/report";
import { reportIdSchema } from "@/schemas/report";
import type { Member } from "@/types/member";
import type { Report } from "@/types/report";

/** 営業担当者が見られるのは、自分の日報だけ */
export function canRead(member: Member, report: { member_id: string }) {
  return member.role === "manager" || report.member_id === member.id;
}

/** URLのIDから日報を取る。ないときと、見てはいけないときは「見つかりません」にする */
export function loadReport(id: string, member: Member): Report {
  const parsedId = reportIdSchema.safeParse(id);
  if (!parsedId.success) notFound();
  const report = findReport(getDb(), parsedId.data);
  if (!report || !canRead(member, report)) notFound();
  return report;
}

/** 自分の日報だけを取る。上司は読めるが、書き直せるのは本人だけ */
export function loadOwnReport(id: string, member: Member): Report {
  const report = loadReport(id, member);
  if (report.member_id !== member.id) notFound();
  return report;
}
