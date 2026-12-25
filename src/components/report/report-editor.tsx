import type { ComponentProps } from "react";
import { PageHeading } from "@/components/layout/page-heading";
import { ReportForm } from "@/components/report/report-form";

/** 日報を書く画面と、書き直す画面 */
export function ReportEditor({
  reportId,
  ...props
}: ComponentProps<typeof ReportForm>) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        title={reportId === null ? "日報を書く" : "日報を書き直す"}
      />
      <ReportForm reportId={reportId} {...props} />
    </div>
  );
}
