import type { Judgement } from "@/lib/domain";

const STYLE: Record<Judgement, string> = {
  失注しそう: "bg-danger-pale text-danger",
  止まっている: "bg-voice-pale text-voice-ink",
  もう一押し: "bg-navy-pale text-navy",
  順調: "bg-ok-pale text-ok",
  不明: "bg-page text-ink-soft",
};

/** 手当てが要りそうな順。一覧はこの順に並べる */
export const JUDGEMENT_ORDER: Judgement[] = [
  "失注しそう",
  "止まっている",
  "もう一押し",
  "不明",
  "順調",
];

export function JudgementBadge({ judgement }: { judgement: Judgement }) {
  return (
    <span
      className={`inline-block rounded px-2 py-0.5 text-sm font-semibold whitespace-nowrap ${STYLE[judgement]}`}
    >
      {judgement}
    </span>
  );
}
