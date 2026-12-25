// 日報をDifyのナレッジに同期する。
// ドキュメントは「担当者×月」で1つ、日報1件が1チャンク（無料プランはドキュメントが50件までのため）。
// どこまで登録したかはDBに持たず、ナレッジの中身と毎回見比べて、違うところだけを直す
import "server-only";
import { datasetIdFromEnv } from "@/config/env";
import { reportText } from "@/lib/ai/report-text";
import { findDataset, knowledgeRequest } from "@/lib/dify/knowledge-api";
import {
  deleteDocument,
  listDocuments,
  listSegments,
  setMetadata,
  writeDocument,
} from "@/lib/dify/knowledge-documents";
import { errorMessage } from "@/lib/error-message";
import { findMember } from "@/queries/member";
import { listReports } from "@/queries/report";
import type { Db } from "@/types/db";
import type { DifyRequest } from "@/types/dify";

type DocumentKey = { memberId: string; month: string };

type SyncOptions = {
  request: DifyRequest;
  datasetId: string;
  /** 索引ができたかを見に行く間隔 */
  pollMs?: number;
};

/** isChangedは、中身を書き込んだか。reportCountは、そのドキュメントに入っている日報の数 */
type SyncResult = { name: string; isChanged: boolean; reportCount: number };

function hasSameItems(a: string[], b: string[]): boolean {
  return JSON.stringify(a.toSorted()) === JSON.stringify(b.toSorted());
}

/**
 * 1つのドキュメント（担当者×月）を、DBの日報と同じ中身にする。
 * Difyの無料プランではチャンクを1つずつ足せない（403になる）ので、違いがあればドキュメントを丸ごと差し替える
 */
export async function syncDocument(
  db: Db,
  { memberId, month }: DocumentKey,
  { request, datasetId, pollMs = 3_000 }: SyncOptions,
): Promise<SyncResult> {
  const member = findMember(db, memberId);
  if (!member) throw new Error(`担当者が見つかりません：${memberId}`);
  const chunks = listReports(
    db,
    { memberId, from: `${month}-01`, to: `${month}-31` },
    { limit: 100, offset: 0 },
  )
    .reverse()
    .map((report) => reportText(report));
  const name = `${month} ${member.name}`;
  const reportCount = chunks.length;

  const documents = await listDocuments(request, datasetId);
  const existing = documents.find((d) => d.name === name);
  if (existing) {
    const segments = await listSegments(request, datasetId, existing.id);
    const current = segments.map((s) => s.content.trim());
    if (hasSameItems(current, chunks)) {
      return { name, isChanged: false, reportCount };
    }
  }
  if (reportCount === 0) {
    if (existing) await deleteDocument(request, datasetId, existing.id);
    return { name, isChanged: existing !== undefined, reportCount };
  }
  const documentId = await writeDocument(request, datasetId, {
    documentId: existing?.id,
    name,
    chunks,
    pollMs,
  });
  await setMetadata(request, datasetId, documentId, {
    member: member.name,
    month,
  });
  return { name, isChanged: true, reportCount };
}

// 続けて提出されたとき、同じドキュメントを同時に直さないよう、1つずつ順番に行う
let queue: Promise<void> = Promise.resolve();

async function syncQuietly(db: Db, key: DocumentKey): Promise<void> {
  const request = knowledgeRequest();
  if (!request) return;
  try {
    const datasetId = datasetIdFromEnv() ?? (await findDataset(request));
    await syncDocument(db, key, { request, datasetId });
  } catch (error) {
    console.error(
      `ナレッジに同期できませんでした（${key.memberId} ${key.month}）：${errorMessage(error)}`,
    );
  }
}

/** 日報を出したあとの同期。失敗しても日報の保存は取り消さず、記録だけ残す（knowledge:syncで後から直せる） */
export function syncAfterSave(db: Db, key: DocumentKey): Promise<void> {
  queue = queue.then(() => syncQuietly(db, key));
  return queue;
}
