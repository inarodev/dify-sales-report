"use server";
// 上司の画面から呼ぶ処理。画面を通さずに呼ばれることもあるので、どれも最初に上司かどうかを確かめる
import { refresh } from "next/cache";
import { z } from "zod";
import type { Prep } from "@/lib/ai/results";
import { makePrep, makeSummary } from "@/lib/ai/run";
import { nowIso, today } from "@/lib/dates";
import { getDb } from "@/lib/db/client";
import { findMember } from "@/lib/db/queries";
import {
  confirmAssessment,
  previousReportDate,
  type ReportRefs,
  reportRefs,
} from "@/lib/db/summaries";
import { askDify, splitCitations } from "@/lib/dify/chat";
import { JUDGEMENTS } from "@/lib/domain";
import { mailSummary } from "@/lib/mail";
import { requireManager } from "@/lib/session";

type Failure = { ok: false; message: string };

/** 失敗の詳しい内容はサーバーの記録にだけ残し、画面には次にすることを出す */
function failed(what: string, error: unknown): Failure {
  console.error(`${what}に失敗しました：`, error);
  return {
    ok: false,
    message: `${what}に失敗しました。AIが混み合っていることがあります。少し待って、もう一度お試しください。`,
  };
}

export async function summarizePreviousDay(): Promise<{ ok: true } | Failure> {
  await requireManager();
  const db = getDb();
  const date = previousReportDate(db, today());
  if (!date) return { ok: false, message: "まとめる日報がありません" };
  try {
    await makeSummary(db, date);
  } catch (error) {
    return failed("まとめの作成", error);
  }
  // メールが送れなくても、まとめは画面で見られるようにする
  try {
    await mailSummary(db, date, nowIso());
  } catch (error) {
    console.error("まとめのメールを送れませんでした：", error);
  }
  refresh();
  return { ok: true };
}

const confirmSchema = z.object({
  dealId: z.string(),
  date: z.string(),
  judgement: z.enum(JUDGEMENTS),
  note: z.string().trim().max(200),
});

export async function confirmJudgement(
  raw: z.input<typeof confirmSchema>,
): Promise<{ ok: true } | Failure> {
  await requireManager();
  const parsed = confirmSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: "メモは200字までです" };
  const { dealId, date, judgement, note } = parsed.data;
  if (!confirmAssessment(getDb(), dealId, date, judgement, note, nowIso()))
    return { ok: false, message: "案件の判定が見つかりません" };
  refresh();
  return { ok: true };
}

export type PrepResult =
  { ok: true; items: Prep["items"]; refs: ReportRefs } | Failure;

/** memberIdが空なら営業会議、あればその人との1on1 */
export async function prepareMeeting(memberId: string): Promise<PrepResult> {
  await requireManager();
  const db = getDb();
  const date = previousReportDate(db, today());
  if (!date) return { ok: false, message: "もとにする日報がありません" };
  if (typeof memberId !== "string")
    return { ok: false, message: "担当者が見つかりません" };
  if (memberId && findMember(db, memberId)?.role !== "sales")
    return { ok: false, message: "担当者が見つかりません" };
  try {
    const items = await makePrep(db, date, memberId || undefined);
    return {
      ok: true,
      items,
      refs: reportRefs(
        db,
        items.flatMap((i) => i.report_ids),
      ),
    };
  } catch (error) {
    return failed("準備の作成", error);
  }
}

export type ChatResult =
  | {
      ok: true;
      parts: (string | number)[];
      refs: ReportRefs;
      conversationId: string;
    }
  | Failure;

const questionSchema = z.object({
  query: z.string().trim().min(1).max(500),
  conversationId: z.string().max(64),
});

export async function askReports(
  raw: z.input<typeof questionSchema>,
): Promise<ChatResult> {
  const member = await requireManager();
  const parsed = questionSchema.safeParse(raw);
  if (!parsed.success)
    return { ok: false, message: "質問は500字までで入れてください" };
  try {
    const { answer, conversationId } = await askDify({
      ...parsed.data,
      today: today(),
      user: member.id,
    });
    // 画面ではMarkdownを使わないので、太字の印は外す
    const parts = splitCitations(answer.replaceAll("**", ""));
    return {
      ok: true,
      parts,
      refs: reportRefs(
        getDb(),
        parts.filter((p) => typeof p === "number"),
      ),
      conversationId,
    };
  } catch (error) {
    return failed("質問への回答", error);
  }
}
