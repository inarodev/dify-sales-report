import { type Judgement, JUDGEMENTS } from "@/lib/domain";
import type { Assessment } from "@/types/deal";

/** 手当てが要りそうな順 */
const URGENCY: Record<Judgement, number> = {
  失注しそう: 1,
  止まっている: 2,
  もう一押し: 3,
  不明: 4,
  順調: 5,
};

const JUDGEMENTS_BY_URGENCY = JUDGEMENTS.toSorted(
  (a, b) => URGENCY[a] - URGENCY[b],
);

type JudgementGroup = { judgement: Judgement; assessments: Assessment[] };

/** 案件を判定ごとに分け、手当てが要りそうな順に並べる。上司が確定した判定があれば、そちらで分ける */
export function groupByJudgement(assessments: Assessment[]): JudgementGroup[] {
  const groups = Map.groupBy(
    assessments,
    (a) => a.confirmed_judgement ?? a.ai_judgement,
  );
  return JUDGEMENTS_BY_URGENCY.flatMap((judgement) => {
    const group = groups.get(judgement);
    return group ? [{ judgement, assessments: group }] : [];
  });
}
