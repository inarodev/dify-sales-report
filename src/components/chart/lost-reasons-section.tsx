import { HorizontalBars } from "@/components/chart/horizontal-bars";
import { LostDealsTable } from "@/components/chart/lost-deals-table";
import { Section } from "@/components/layout/section";
import { Card } from "@/components/ui/card";
import { lostReasonRows } from "@/lib/charts";
import type { ClosedDeal } from "@/types/deal";

export function LostReasonsSection({ deals }: { deals: ClosedDeal[] }) {
  return (
    <Section id="lost-reasons" title={`失注の理由（${deals.length}件）`}>
      <Card className="flex flex-col gap-5">
        {deals.length > 0 ? (
          <>
            <HorizontalBars
              label="失注の理由ごとの件数のグラフ"
              rows={lostReasonRows(deals)}
              unit="件"
            />
            <LostDealsTable deals={deals} />
          </>
        ) : (
          <p>失注した案件はまだありません。</p>
        )}
      </Card>
    </Section>
  );
}
