import Link from "next/link";
import { formatShort } from "@/lib/dates";
import type { ReportRefs } from "@/lib/db/summaries";

/** 根拠の日報へのリンク1つ。DBにない日報は出さない */
export function SourceLink({ id, refs }: { id: number; refs: ReportRefs }) {
  const ref = refs[id];
  if (!ref) return null;
  return (
    <Link
      href={`/reports/${id}`}
      className="text-sm whitespace-nowrap text-navy underline underline-offset-4"
    >
      {formatShort(ref.date)} {ref.name}
    </Link>
  );
}

/** 「もとの日報」の並び。AIの文章が正しいか、すぐ確かめられるようにする */
export function SourceLinks({
  ids,
  refs,
}: {
  ids: number[];
  refs: ReportRefs;
}) {
  const known = ids.filter((id) => refs[id]);
  if (known.length === 0) return null;
  return (
    <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
      <span className="text-sm text-ink-soft">もとの日報</span>
      {known.map((id) => (
        <SourceLink key={id} id={id} refs={refs} />
      ))}
    </p>
  );
}
