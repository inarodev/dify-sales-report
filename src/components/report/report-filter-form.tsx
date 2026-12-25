import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import type { CustomerOption } from "@/types/customer";
import type { Member } from "@/types/member";
import type { ReportFilter } from "@/types/report";

// 年は6桁まで打ててしまうので、送る前にブラウザで止める
const MAX_DATE = "9999-12-31";

type Props = {
  filter: ReportFilter;
  members: Member[];
  customers: CustomerOption[];
};

function toOption({ id, name }: { id: string; name: string }) {
  return { value: id, label: name };
}

/** method="get"のフォーム。送ると、入力がURLの?以降に入る */
export function ReportFilterForm({ filter, members, customers }: Props) {
  return (
    <form>
      <Card>
        <CardContent className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-end">
          <SelectField
            label="担当者"
            labelVariant="muted"
            name="member"
            defaultValue={filter.memberId ?? ""}
            options={[{ value: "", label: "全員" }, ...members.map(toOption)]}
            className="md:min-w-36 md:flex-1"
          />
          <SelectField
            label="訪問先"
            labelVariant="muted"
            name="customer"
            defaultValue={filter.customerId ?? ""}
            options={[
              { value: "", label: "すべて" },
              ...customers.map(toOption),
            ]}
            className="md:min-w-36 md:flex-1"
          />
          <TextField
            label="いつから"
            labelVariant="muted"
            type="date"
            name="from"
            max={MAX_DATE}
            defaultValue={filter.from}
            className="md:min-w-36 md:flex-1"
          />
          <TextField
            label="いつまで"
            labelVariant="muted"
            type="date"
            name="to"
            max={MAX_DATE}
            defaultValue={filter.to}
            className="md:min-w-36 md:flex-1"
          />
          <TextField
            label="含まれる言葉"
            labelVariant="muted"
            type="search"
            name="q"
            maxLength={100}
            defaultValue={filter.keyword}
            className="md:min-w-36 md:flex-[1.5]"
          />
          <Button type="submit">絞り込む</Button>
        </CardContent>
      </Card>
    </form>
  );
}
