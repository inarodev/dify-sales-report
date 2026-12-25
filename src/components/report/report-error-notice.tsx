import Link from "next/link";
import { Notice } from "@/components/ui/notice";
import type { ReportError } from "@/types/action-state";

export function ReportErrorNotice({
  error,
}: {
  error: ReportError | undefined;
}) {
  if (!error) return null;

  return (
    <Notice variant="error" role="alert" className="flex flex-wrap gap-x-3">
      {error.message}
      {error.existingId && (
        <Link
          href={`/reports/${error.existingId}/edit`}
          className="underline underline-offset-4"
        >
          その日報を書き直す
        </Link>
      )}
    </Notice>
  );
}
