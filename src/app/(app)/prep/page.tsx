import type { Metadata } from "next";
import { Container } from "@/components/layout/container";
import { PageHeading } from "@/components/layout/page-heading";
import { PrepPanel } from "@/components/prep/prep-panel";
import { getDb } from "@/lib/db/client";
import { requireManager } from "@/lib/session";
import { listSalesMembers } from "@/queries/member";

export const metadata: Metadata = {
  title: "会議・1on1の準備",
  description: "営業会議の議題と、1on1で聞くことの案をAIが作ります。",
};

export default async function PrepPage() {
  await requireManager();
  const members = listSalesMembers(getDb());

  return (
    <Container className="flex flex-col gap-6">
      <PageHeading title="会議・1on1の準備">
        <p>
          直近2週間の日報と進行中の案件から、AIが議題や聞くことの案を作ります。
        </p>
      </PageHeading>
      <PrepPanel
        targets={[
          { value: "", label: "次の営業会議" },
          ...members.map(({ id, name }) => ({
            value: id,
            label: `${name}との1on1`,
          })),
        ]}
      />
    </Container>
  );
}
