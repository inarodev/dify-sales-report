import { HorizontalBars } from "@/components/chart/horizontal-bars";
import { Section } from "@/components/layout/section";
import { Card, CardContent } from "@/components/ui/card";
import { daysToWinRows } from "@/lib/chart";
import { median } from "@/lib/median";
import type { ClosedDeal } from "@/types/deal";

export function DaysToWinSection({ deals }: { deals: ClosedDeal[] }) {
  const medianDays = median(deals.map((deal) => deal.days));

  return (
    <Section
      id="days-to-win"
      title={`初回訪問から受注までの日数（新規${deals.length}件）`}
    >
      <Card>
        <CardContent className="flex flex-col gap-5 text-base">
          {medianDays === null ? (
            <p>新規の受注はまだありません。</p>
          ) : (
            <>
              <p>短い順に並べると、真ん中は{medianDays}日です。</p>
              <HorizontalBars
                label="初回訪問から受注までの日数のグラフ"
                rows={daysToWinRows(deals)}
                unit="日"
              />
            </>
          )}
        </CardContent>
      </Card>
    </Section>
  );
}
