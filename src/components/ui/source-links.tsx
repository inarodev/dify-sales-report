import { DateText } from "@/components/ui/date-time";
import { TextLink } from "@/components/ui/text-link";
import type { ReportRefs } from "@/types/report";

/** 根拠の日報へのリンク1つ。DBにない日報は出さない */
export function SourceLink({ id, refs }: { id: number; refs: ReportRefs }) {
  const ref = refs[id];
  if (!ref) return null;

  return (
    <TextLink href={`/reports/${id}`} className="text-sm whitespace-nowrap">
      <DateText date={ref.date} isShort /> {ref.name}
    </TextLink>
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
  const knownIds = ids.filter((id) => refs[id]);
  if (knownIds.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
      <span className="text-muted-foreground">もとの日報</span>
      <ul className="contents">
        {knownIds.map((id) => (
          <li key={id}>
            <SourceLink id={id} refs={refs} />
          </li>
        ))}
      </ul>
    </div>
  );
}
