import { DateText } from "@/components/ui/date-time";
import type { ClosedDeal } from "@/types/deal";

const COLUMNS = ["失注日", "お客さん", "担当", "理由", "くわしく"];

export function LostDealsTable({ deals }: { deals: ClosedDeal[] }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-muted-foreground md:hidden">
        表は横に動かせます
      </p>
      {/* 幅が狭いと横にスクロールするので、tabIndexでキーボードでも移れるようにする */}
      <section
        aria-label="失注した案件の表"
        tabIndex={0}
        className="overflow-x-auto"
      >
        <table className="w-full min-w-160 text-left text-sm">
          <thead className="border-b border-border text-muted-foreground">
            <tr>
              {COLUMNS.map((column) => (
                <th
                  key={column}
                  scope="col"
                  className="py-2 pr-4 font-normal whitespace-nowrap last:pr-0"
                >
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {deals.map((deal) => (
              <tr
                key={deal.id}
                className="align-top *:py-2 *:pr-4 *:whitespace-nowrap *:last:pr-0 *:last:whitespace-normal"
              >
                <td>
                  <DateText date={deal.closed_date} isShort />
                </td>
                <td>{deal.customer_name}</td>
                <td>{deal.member_name}</td>
                <td>{deal.lost_reason}</td>
                <td>{deal.lost_detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
