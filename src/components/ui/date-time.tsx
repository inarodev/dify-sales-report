import { formatDate, formatShort, formatTime } from "@/lib/dates";

/** 12月18日（金）。isShortなら12/18 */
export function DateText({
  date,
  isShort = false,
}: {
  date: string;
  isShort?: boolean;
}) {
  return (
    <time dateTime={date}>
      {isShort ? formatShort(date) : formatDate(date)}
    </time>
  );
}

/** 17:40 */
export function TimeText({ iso }: { iso: string }) {
  return <time dateTime={iso}>{formatTime(iso)}</time>;
}
