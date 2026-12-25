import Link from "next/link";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { ReportError } from "@/types/action-state";

export function ReportErrorNotice({
  error,
}: {
  error: ReportError | undefined;
}) {
  if (!error) return null;

  return (
    <Alert variant="destructive">
      <AlertTitle>{error.message}</AlertTitle>
      {error.existingId && (
        <AlertDescription>
          <Link href={`/reports/${error.existingId}/edit`}>
            その日報を書き直す
          </Link>
        </AlertDescription>
      )}
    </Alert>
  );
}
