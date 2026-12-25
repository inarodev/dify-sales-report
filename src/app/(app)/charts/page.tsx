import type { Metadata } from "next";
import { DaysToWinSection } from "@/components/chart/days-to-win-section";
import { LostReasonsSection } from "@/components/chart/lost-reasons-section";
import { Container } from "@/components/layout/container";
import { PageHeading } from "@/components/layout/page-heading";
import { getDb } from "@/lib/db/client";
import { requireManager } from "@/lib/session";
import { today } from "@/lib/today";
import { listClosedDeals } from "@/queries/deal";

export const metadata: Metadata = {
  title: "グラフ",
  description: "失注の理由と、初回訪問から受注までの日数の集計です。",
};

export default async function ChartsPage() {
  await requireManager();
  const db = getDb();
  const lostDeals = listClosedDeals(db, "失注", today());
  // 追加と更新は、もともと取引のあるお客さんで進み方が違うので、新規だけで比べる
  const wonDeals = listClosedDeals(db, "受注", today()).filter(
    (deal) => deal.kind === "新規",
  );

  return (
    <Container className="flex flex-col gap-6">
      <PageHeading title="グラフ">
        <p>10月から12月に受注・失注した案件の集計です。AIは使っていません。</p>
      </PageHeading>
      <div className="flex flex-col gap-8">
        <LostReasonsSection deals={lostDeals} />
        <DaysToWinSection deals={wonDeals} />
      </div>
    </Container>
  );
}
