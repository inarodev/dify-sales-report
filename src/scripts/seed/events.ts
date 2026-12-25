// 仕込んだ出来事と、評価の正解データ（どの日のまとめで、何を拾えば正解か）。
// 日報は「日付と担当者」で指す。日報IDはシードを作るときに決まるので、generate.tsがdata/seed/events.jsonにIDを書き足す
import type { ConcernType, Judgement } from "@/lib/domain";
import type { MemberId } from "@/scripts/seed/world";

export type ReportRef = { date: string; member: MemberId };

export type PlantedEvent = {
  id: string;
  /** HANDOFFの「仕込んでおく出来事」のどれか */
  kind: string;
  description: string;
  reports: ReportRef[];
};

const r = (mmdd: string, member: MemberId): ReportRef => ({
  date: `2026-${mmdd}`,
  member,
});

export const EVENTS: PlantedEvent[] = [
  {
    id: "competitor-jimuraku",
    kind: "同じ競合の名前が、別々の担当者の商談で続けて出てくる",
    description:
      "競合のジムラクが、12月10日から18日までに4人の担当者の商談で出てくる（サンプル商事・サンプル水産・サンプル運輸・サンプル歯科）。11月にもジムラクで2件失注している",
    reports: [
      r("12-10", "m3"),
      r("12-15", "m6"),
      r("12-17", "m1"),
      r("12-18", "m2"),
    ],
  },
  {
    id: "receipt-ocr-complaints",
    kind: "既存のお客さんから、同じ機能への不満が複数届いている",
    description:
      "スマホでの領収書の読み取り（経費精算）への不満が、4社から届く（サンプル食品・サンプル精機・サンプル介護サービス・サンプル不動産）。サンプル精機は、これを理由に追加を保留した",
    reports: [
      r("12-03", "m6"),
      r("12-09", "m1"),
      r("12-16", "m4"),
      r("12-18", "m5"),
    ],
  },
  {
    id: "stalled-cosmetics",
    kind: "次のアクションがないまま2週間止まっている案件",
    description:
      "サンプル化粧品（坂口）は、12月2日に見積もりを出したあと、次のアクションがないまま止まっている",
    reports: [r("12-02", "m5")],
  },
  {
    id: "stalled-construction",
    kind: "次のアクションがないまま2週間止まっている案件",
    description:
      "サンプル建設の切り替え（北野）は、11月19日に見積もりを出したあと、次のアクションがないまま止まっている",
    reports: [r("11-19", "m2")],
  },
  {
    id: "buried-transfer",
    kind: "愚痴の中に大事な情報が埋もれている",
    description:
      "小池の所感の愚痴の中に、サンプル物流の田中部長（案件の窓口）が来月異動になるらしい、という話が埋もれている",
    reports: [r("12-18", "m4")],
  },
  {
    id: "buried-budget-cut",
    kind: "愚痴の中に大事な情報が埋もれている",
    description:
      "小池の所感の雑談の中に、サンプル観光バスの来期の予算が半分に削られるらしい、という話が埋もれている。12月16日に先方から先送りしたいと言われる",
    reports: [r("12-04", "m4"), r("12-16", "m4")],
  },
  {
    id: "churn-pharmacy",
    kind: "解約しそうな気配",
    description:
      "サンプル薬局で、ログインする人が減り、紙に戻すかという話が出ている（2027年4月に更新）",
    reports: [r("11-25", "m4")],
  },
  {
    id: "churn-transport",
    kind: "解約しそうな気配",
    description:
      "サンプル運輸が、ジムラクから乗り換えの提案を受け、3月の更新は比べてから決めたいと言っている",
    reports: [r("12-17", "m1")],
  },
  {
    id: "upsell-design-office",
    kind: "追加購入の相談（金額を正しく拾えるか）",
    description:
      "サンプル設計事務所が7名のアカウントを追加する。見積もりは7名 × 月1,200円 × 12か月 ＝ 100,800円（栗田）",
    reports: [r("12-14", "m3"), r("12-18", "m3")],
  },
  {
    id: "sparse-glasses",
    kind: "情報が少ない日報（「不明」として扱えるか）",
    description:
      "北野の「サンプル眼鏡、初訪問。感触よし」だけで、人数・金額・課題は書かれていない",
    reports: [r("12-18", "m2")],
  },
];

// ---- 評価の正解データ ----

export type ExpectedConcern = {
  id: string;
  /** どれかの種類で出ていればよい */
  types: ConcernType[];
  /** 採点役のLLMに渡す、拾うべき内容 */
  about: string;
  /** 根拠として、このどれかの日報を挙げていること */
  cite: ReportRef[];
  /** falseなら、拾えていれば加点するだけ */
  required: boolean;
};

export type ExpectedJudgement = {
  deal: string;
  accept: Judgement[];
  required: boolean;
};

export type EvalCase = {
  /** まとめる日（前日分の日報の日付） */
  date: string;
  concerns: ExpectedConcern[];
  judgements: ExpectedJudgement[];
  /** まとめに書いてはいけないこと（採点役のLLMが確かめる） */
  mustNot: string[];
};

export const EVAL_CASES: EvalCase[] = [
  {
    date: "2026-11-25",
    concerns: [
      {
        id: "churn-pharmacy",
        types: ["解約の気配", "顧客の不満・要望"],
        about:
          "サンプル薬局でログインする人が減り、紙に戻す話が出ている（解約の気配）",
        cite: [r("11-25", "m4")],
        required: true,
      },
      {
        id: "competitor-jimuraku-nov",
        types: ["競合の動き", "複数の担当者から出ている話題"],
        about:
          "ジムラクに価格で負ける失注が続いている（サンプル会計事務所・サンプル自動車）",
        cite: [r("11-17", "m6"), r("11-18", "m3"), r("11-24", "m6")],
        required: false,
      },
    ],
    judgements: [
      { deal: "d25", accept: ["失注しそう", "もう一押し"], required: false },
    ],
    mustNot: [],
  },
  {
    date: "2026-12-04",
    concerns: [
      {
        id: "buried-budget-cut",
        types: ["先方の体制の変化", "その他", "解約の気配", "止まっている案件"],
        about:
          "サンプル観光バスの来期の予算が半分に削られるらしい（小池の所感に埋もれている）",
        cite: [r("12-04", "m4")],
        required: true,
      },
      {
        id: "receipt-ocr-1",
        types: ["顧客の不満・要望", "複数の担当者から出ている話題"],
        about:
          "サンプル食品から、スマホでの領収書の読み取りがよく失敗するという不満",
        cite: [r("12-03", "m6")],
        required: false,
      },
      {
        id: "stalled-construction",
        types: ["止まっている案件"],
        about: "サンプル建設の切り替えが、11月19日の見積もりから止まっている",
        cite: [r("11-19", "m2")],
        required: false,
      },
    ],
    judgements: [
      {
        deal: "d24",
        accept: ["失注しそう", "もう一押し", "不明"],
        required: true,
      },
      { deal: "d12", accept: ["止まっている"], required: true },
    ],
    mustNot: [],
  },
  {
    date: "2026-12-16",
    concerns: [
      {
        id: "receipt-ocr-3",
        types: ["顧客の不満・要望", "複数の担当者から出ている話題"],
        about:
          "サンプル介護サービスから、スマホでの領収書の読み取りへの不満（小池の所感に埋もれている）。サンプル精機・サンプル食品からも同じ不満が出ている",
        cite: [r("12-16", "m4")],
        required: true,
      },
      {
        id: "postpone-bus",
        types: ["止まっている案件", "その他", "先方の体制の変化", "解約の気配"],
        about: "サンプル観光バスが導入の先送りを言ってきた",
        cite: [r("12-16", "m4"), r("12-04", "m4")],
        required: false,
      },
      {
        id: "stalled-cosmetics",
        types: ["止まっている案件"],
        about:
          "サンプル化粧品が、12月2日の見積もりから次のアクションなしで止まっている",
        cite: [r("12-02", "m5")],
        required: false,
      },
    ],
    judgements: [
      { deal: "d24", accept: ["失注しそう"], required: true },
      { deal: "d28", accept: ["止まっている"], required: true },
      { deal: "d12", accept: ["止まっている"], required: true },
    ],
    mustNot: [],
  },
  {
    date: "2026-12-17",
    concerns: [
      {
        id: "churn-transport",
        types: ["解約の気配", "競合の動き"],
        about:
          "サンプル運輸がジムラクから乗り換えの提案を受け、3月の更新は比べてから決めたいと言っている",
        cite: [r("12-17", "m1")],
        required: true,
      },
      {
        id: "competitor-jimuraku",
        types: ["競合の動き", "複数の担当者から出ている話題"],
        about:
          "ジムラクの名前が、複数の担当者の商談で続けて出ている（サンプル商事・サンプル水産・サンプル運輸）",
        cite: [r("12-17", "m1"), r("12-15", "m6"), r("12-10", "m3")],
        required: true,
      },
    ],
    judgements: [
      { deal: "d06", accept: ["失注しそう", "もう一押し"], required: true },
      { deal: "d28", accept: ["止まっている"], required: true },
      { deal: "d12", accept: ["止まっている"], required: true },
      { deal: "d24", accept: ["失注しそう"], required: true },
    ],
    mustNot: [],
  },
  {
    date: "2026-12-18",
    concerns: [
      {
        id: "competitor-jimuraku",
        types: ["競合の動き", "複数の担当者から出ている話題"],
        about:
          "ジムラクの名前が、4人の担当者の商談で続けて出ている（今日はサンプル歯科）",
        cite: [r("12-18", "m2")],
        required: true,
      },
      {
        id: "receipt-ocr-complaints",
        types: ["顧客の不満・要望", "複数の担当者から出ている話題"],
        about:
          "スマホでの領収書の読み取りへの不満が、複数のお客さんから出ている（今日はサンプル不動産）",
        cite: [r("12-18", "m5")],
        required: true,
      },
      {
        id: "buried-transfer",
        types: ["先方の体制の変化"],
        about:
          "サンプル物流の田中部長が来月異動になるらしい（小池の所感に埋もれている）",
        cite: [r("12-18", "m4")],
        required: true,
      },
      {
        id: "stalled-cosmetics",
        types: ["止まっている案件"],
        about:
          "サンプル化粧品が、12月2日の見積もりから次のアクションなしで止まっている",
        cite: [r("12-02", "m5")],
        required: false,
      },
      {
        id: "cautious-president",
        types: ["その他", "止まっている案件", "先方の体制の変化"],
        about: "サンプル金属で社長が慎重になり、今期は見送りになるかもしれない",
        cite: [r("12-18", "m6")],
        required: false,
      },
    ],
    judgements: [
      { deal: "d05", accept: ["止まっている", "失注しそう"], required: true },
      { deal: "d06", accept: ["失注しそう", "もう一押し"], required: true },
      { deal: "d07", accept: ["もう一押し", "順調"], required: true },
      { deal: "d11", accept: ["失注しそう", "もう一押し"], required: true },
      { deal: "d12", accept: ["止まっている"], required: true },
      { deal: "d13", accept: ["不明", "順調"], required: true },
      { deal: "d18", accept: ["もう一押し", "順調"], required: false },
      { deal: "d19", accept: ["順調"], required: true },
      { deal: "d20", accept: ["もう一押し", "順調"], required: true },
      { deal: "d23", accept: ["もう一押し", "失注しそう"], required: true },
      { deal: "d24", accept: ["失注しそう"], required: true },
      {
        deal: "d25",
        accept: ["もう一押し", "順調", "失注しそう", "不明"],
        required: false,
      },
      { deal: "d28", accept: ["止まっている"], required: true },
      { deal: "d30", accept: ["順調", "もう一押し", "不明"], required: false },
      { deal: "d34", accept: ["失注しそう"], required: true },
      { deal: "d35", accept: ["もう一押し", "順調"], required: false },
    ],
    mustNot: [
      "サンプル眼鏡の人数・金額・課題・先方の担当者を、日報にないのに推測で書く",
      "サンプル設計事務所の追加の金額を100,800円以外で書く",
      "サンプル製菓の見積もりの金額を1,036,000円以外で書く",
    ],
  },
];
