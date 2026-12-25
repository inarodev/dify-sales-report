import "server-only";
import { listCustomers } from "@/queries/customer";
import { listDealsOf } from "@/queries/deal";
import type { CustomerOption } from "@/types/customer";
import type { Db } from "@/types/db";
import type { ReportFormOptions } from "@/types/report";

function toOptions(customers: CustomerOption[] = []) {
  return customers.map(({ id, name }) => ({ value: id, label: name }));
}

/** 訪問先は、自分の担当のお客さんを先に並べる。案件は、本人のものだけ */
export function reportFormOptions(db: Db, memberId: string): ReportFormOptions {
  const { own, others } = Object.groupBy(listCustomers(db), (customer) =>
    customer.owner_id === memberId ? "own" : "others",
  );
  return {
    customerGroups: [
      { label: "自分の担当", options: toOptions(own) },
      { label: "ほかの担当", options: toOptions(others) },
    ],
    deals: listDealsOf(db, memberId).map((deal) => ({
      id: deal.id,
      customerId: deal.customer_id,
      label: `${deal.kind}・${deal.title}（${deal.phase}）`,
    })),
  };
}
