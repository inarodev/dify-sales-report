// ダミーデータの舞台：架空の会社・商品・メンバー・競合・顧客。
// 名前はすべて架空。自社と顧客には「SAMPLE」「サンプル」を付け、競合の名前は検索で同名の製品がないことを確かめた（2026-12-19）

export const COMPANY = {
  name: "SAMPLE CLOUD",
  description: "中小企業向けの業務管理クラウドを売る、架空のSaaS会社",
  team: "営業部 法人営業課（営業担当者6人、課長1人）",
  product: "SAMPLE WORKS",
  productDescription:
    "中小企業向けの業務管理クラウド。勤怠管理、申請・承認、経費精算、請求書、案件・工数管理をひとつにまとめる",
} as const;

export type Competitor = { name: string; description: string };

export const COMPETITORS: Competitor[] = [
  {
    name: "ジムラク",
    description: "低価格の事務クラウド。1人あたり月400円から。勤怠と申請が中心",
  },
  {
    name: "ゼンカン",
    description: "多機能で高価格の業務管理クラウド。在庫管理まである",
  },
];

export type MemberId = "m1" | "m2" | "m3" | "m4" | "m5" | "m6" | "boss";

export type Member = {
  id: MemberId;
  name: string;
  /** 日報やまとめで呼ぶときの名前（名字） */
  call: string;
  role: "sales" | "manager";
  /** ダミーのアドレス。メールの実際の送り先は.env.localのMAIL_TOにする */
  email: string;
  /** 日報の書き方のくせ（ダミーデータの生成で使う） */
  style?: string;
  /** 休んだ日（日報なし） */
  daysOff?: string[];
};

export const MEMBERS: Member[] = [
  {
    id: "m1",
    name: "川村 真理子",
    call: "川村",
    role: "sales",
    email: "kawamura@example.com",
    style:
      "詳しく丁寧に書く。です・ます調。経緯・背景・先方の発言を細かく書き、1件の商談内容は200〜350字。所感も2〜3文、丁寧に書く",
    daysOff: ["2026-10-30"],
  },
  {
    id: "m2",
    name: "北野 大輔",
    call: "北野",
    role: "sales",
    email: "kitano@example.com",
    style:
      "一言しか書かない。商談内容は「〇〇訪問。見積もり提出。」のような体言止めの1行（30字まで）で、何をしたかだけは分かる。「感触よし」は商談で週に1、2回まで。失注・社内作業・テレアポ・会議には書かない。顧客に言われたこと・次のアクションは指定がなければ空欄。所感は書かない",
    daysOff: ["2026-11-13", "2026-11-27"],
  },
  {
    id: "m3",
    name: "栗田 彩花",
    call: "栗田",
    role: "sales",
    email: "kurita@example.com",
    style:
      "数字中心で書く。人数・単価・金額・件数・日付を必ず書き、「→」や「・」で短く区切る。感想はほとんど書かない。所感はその日の数字のまとめ（訪問件数・架電件数など）",
    daysOff: ["2026-11-20"],
  },
  {
    id: "m4",
    name: "小池 健一",
    call: "小池",
    role: "sales",
    email: "koike@example.com",
    style:
      "愚痴や感想が多い。くだけた口調（〜だった、〜なんだよな）。事実と感想が混ざり、所感が長い（150〜300字）。天気・電車・昼ごはん・社内への不満などの雑談の中に、仕事の大事な話がさらっと混ざる",
    daysOff: ["2026-10-09", "2026-12-11"],
  },
  {
    id: "m5",
    name: "坂口 美穂",
    call: "坂口",
    role: "sales",
    email: "sakaguchi@example.com",
    style:
      "ふつうの丁寧さ（です・ます調）で、商談内容は80〜150字。次のアクションをよく書き忘れる。所感は1文か空欄",
    daysOff: ["2026-10-23"],
  },
  {
    id: "m6",
    name: "柴田 亮",
    call: "柴田",
    role: "sales",
    email: "shibata@example.com",
    style:
      "標準的な書き方。です・ます調で、事実・先方の反応・次のアクションを過不足なく書く。商談内容は100〜180字。所感は1〜2文",
    daysOff: ["2026-11-06"],
  },
  {
    id: "boss",
    name: "須藤 和也",
    call: "須藤",
    role: "manager",
    email: "sudo@example.com",
  },
];

export type CustomerId = `c${string}`;

export type Customer = {
  id: CustomerId;
  name: string;
  industry: string;
  employees: number;
  /** 担当の営業 */
  owner: MemberId;
  /** 先方の窓口（わからなければ空） */
  contact: string;
  /** 既存のお客さんの契約（新規の見込み客はなし） */
  contract?: {
    plan: "ライト" | "スタンダード" | "プロ";
    users: number;
    renewal: string;
  };
  /** 抱えている課題（新規訪問・ヒアリングで話す内容） */
  pain?: string;
};

export const CUSTOMERS: Customer[] = [
  // 既存のお客さん
  {
    id: "c01",
    name: "サンプル精機",
    industry: "精密部品の製造",
    employees: 85,
    owner: "m1",
    contact: "森田課長（総務課）",
    contract: { plan: "スタンダード", users: 70, renewal: "2027-04" },
  },
  {
    id: "c02",
    name: "サンプル運輸",
    industry: "運送",
    employees: 120,
    owner: "m1",
    contact: "宮本部長（管理部）",
    contract: { plan: "プロ", users: 100, renewal: "2027-03" },
  },
  {
    id: "c03",
    name: "サンプル食品",
    industry: "惣菜の製造",
    employees: 60,
    owner: "m6",
    contact: "中川さん（経理）",
    contract: { plan: "スタンダード", users: 55, renewal: "2027-06" },
  },
  {
    id: "c04",
    name: "サンプル設計事務所",
    industry: "建築設計",
    employees: 25,
    owner: "m3",
    contact: "吉田所長",
    contract: { plan: "スタンダード", users: 25, renewal: "2027-09" },
  },
  {
    id: "c05",
    name: "サンプル介護サービス",
    industry: "訪問介護",
    employees: 150,
    owner: "m4",
    contact: "西村事務長",
    contract: { plan: "スタンダード", users: 150, renewal: "2027-07" },
  },
  {
    id: "c06",
    name: "サンプル不動産",
    industry: "不動産仲介",
    employees: 40,
    owner: "m5",
    contact: "松井さん（総務）",
    contract: { plan: "スタンダード", users: 40, renewal: "2027-05" },
  },
  {
    id: "c07",
    name: "サンプル印刷",
    industry: "商業印刷",
    employees: 55,
    owner: "m2",
    contact: "大西社長",
    contract: { plan: "ライト", users: 55, renewal: "2027-08" },
  },
  {
    id: "c08",
    name: "サンプル電機工業",
    industry: "電子機器の製造",
    employees: 200,
    owner: "m3",
    contact: "石田部長（情報システム）",
    contract: { plan: "スタンダード", users: 200, renewal: "2027-10" },
  },
  {
    id: "c09",
    name: "サンプル税理士法人",
    industry: "税理士法人",
    employees: 18,
    owner: "m6",
    contact: "平野代表",
    contract: { plan: "スタンダード", users: 18, renewal: "2027-01" },
  },
  {
    id: "c10",
    name: "サンプル薬局",
    industry: "調剤薬局（9店舗）",
    employees: 70,
    owner: "m4",
    contact: "岡本さん（本部の総務）",
    contract: { plan: "スタンダード", users: 70, renewal: "2027-04" },
  },
  {
    id: "c11",
    name: "サンプル建設",
    industry: "総合建設",
    employees: 90,
    owner: "m2",
    contact: "原田部長",
    contract: { plan: "ライト", users: 90, renewal: "2027-06" },
  },
  {
    id: "c12",
    name: "サンプル広告",
    industry: "広告制作",
    employees: 30,
    owner: "m5",
    contact: "野口さん（管理部）",
    contract: { plan: "スタンダード", users: 30, renewal: "2027-02" },
  },
  // 新規の見込み客
  {
    id: "c13",
    name: "サンプル工務店",
    industry: "住宅の工務店",
    employees: 35,
    owner: "m2",
    contact: "山口社長",
    pain: "現場の日報と勤怠が紙で、月末の集計に手間がかかる",
  },
  {
    id: "c14",
    name: "サンプル商事",
    industry: "機械工具の卸売",
    employees: 45,
    owner: "m3",
    contact: "藤井部長",
    pain: "経費精算がExcelで、月末の締めが遅れる",
  },
  {
    id: "c15",
    name: "サンプル水産",
    industry: "水産加工",
    employees: 80,
    owner: "m6",
    contact: "小松課長",
    pain: "工場のシフトと勤怠の集計に手間がかかる",
  },
  {
    id: "c16",
    name: "サンプル歯科",
    industry: "歯科医院（5院）",
    employees: 60,
    owner: "m2",
    contact: "内田事務長",
    pain: "院ごとの勤怠をまとめるのが大変",
  },
  {
    id: "c17",
    name: "サンプル物流",
    industry: "倉庫・配送",
    employees: 150,
    owner: "m4",
    contact: "田中部長（管理部）",
    pain: "拠点ごとに申請の書式がばらばらで、承認に時間がかかる",
  },
  {
    id: "c18",
    name: "サンプル化粧品",
    industry: "化粧品の製造",
    employees: 50,
    owner: "m5",
    contact: "横山さん（総務）",
    pain: "紙の稟議で、承認までに1週間かかる",
  },
  {
    id: "c19",
    name: "サンプル会計事務所",
    industry: "会計事務所",
    employees: 12,
    owner: "m3",
    contact: "斉藤所長",
    pain: "顧問先ごとにかかった工数がわからない",
  },
  {
    id: "c20",
    name: "サンプルホーム",
    industry: "住宅リフォーム",
    employees: 28,
    owner: "m6",
    contact: "菅原社長",
    pain: "現場ごとの工数と原価を把握できていない",
  },
  {
    id: "c21",
    name: "サンプル技研",
    industry: "産業機械の製造",
    employees: 110,
    owner: "m1",
    contact: "村上部長（管理本部）",
    pain: "部品の在庫と作業の工数をひとつの仕組みで見たい",
  },
  {
    id: "c22",
    name: "サンプルフードサービス",
    industry: "飲食店（12店舗）",
    employees: 180,
    owner: "m4",
    contact: "太田部長（経営企画）",
    pain: "アルバイトの勤怠の集計に毎月時間がかかる",
  },
  {
    id: "c23",
    name: "サンプル木材",
    industry: "木材の加工・販売",
    employees: 40,
    owner: "m2",
    contact: "長谷川専務",
    pain: "勤怠をタイムカードで集計している",
  },
  {
    id: "c24",
    name: "サンプル旅館",
    industry: "温泉旅館",
    employees: 60,
    owner: "m5",
    contact: "河合支配人",
    pain: "中抜けのある勤務や変形労働時間制のシフト管理が大変",
  },
  {
    id: "c25",
    name: "サンプル保育園",
    industry: "保育園（4園）",
    employees: 70,
    owner: "m1",
    contact: "近藤理事長",
    pain: "園ごとに勤怠の締め方がばらばらで、集計に毎月3日かかる",
  },
  {
    id: "c26",
    name: "サンプルIT",
    industry: "システム開発",
    employees: 25,
    owner: "m3",
    contact: "青山社長",
    pain: "案件ごとの工数をスプレッドシートで管理していて、赤字に気づくのが遅い",
  },
  {
    id: "c27",
    name: "サンプル自動車",
    industry: "自動車整備",
    employees: 45,
    owner: "m6",
    contact: "千葉工場長",
    pain: "整備士の勤怠を紙で管理している",
  },
  {
    id: "c28",
    name: "サンプル観光バス",
    industry: "観光バス",
    employees: 80,
    owner: "m4",
    contact: "島田課長",
    pain: "運転手の拘束時間の管理と、出張の経費精算が手作業",
  },
  {
    id: "c29",
    name: "サンプル楽器",
    industry: "楽器の販売・音楽教室",
    employees: 35,
    owner: "m5",
    contact: "今井部長",
    pain: "教室の講師の勤怠と交通費の精算が手作業",
  },
  {
    id: "c30",
    name: "サンプル電設",
    industry: "電気工事",
    employees: 55,
    owner: "m2",
    contact: "福田社長",
    pain: "直行直帰が多く、勤怠を正しくつかめていない",
  },
  {
    id: "c31",
    name: "サンプルベーカリー",
    industry: "パン屋（3店舗）",
    employees: 40,
    owner: "m1",
    contact: "桜井オーナー",
    pain: "3店舗のパート・アルバイトの勤怠を本部でまとめたい",
  },
  {
    id: "c32",
    name: "サンプル金属",
    industry: "金属加工",
    employees: 70,
    owner: "m6",
    contact: "武田課長（社長は安藤社長）",
    pain: "紙の申請書と経費精算をなくしたい",
  },
  {
    id: "c33",
    name: "サンプル家具",
    industry: "家具の製造",
    employees: 90,
    owner: "m1",
    contact: "新井部長",
    pain: "材料と製品の在庫、勤怠をまとめて管理したい",
  },
  {
    id: "c34",
    name: "サンプルクリニック",
    industry: "内科クリニック（3院）",
    employees: 45,
    owner: "m1",
    contact: "江口事務長",
    pain: "3院の勤怠と、医師の学会出張の経費精算をまとめたい",
  },
  {
    id: "c35",
    name: "サンプル眼鏡",
    industry: "眼鏡店（6店舗）",
    employees: 45,
    owner: "m2",
    contact: "",
  },
  {
    id: "c36",
    name: "サンプル製菓",
    industry: "菓子の製造",
    employees: 65,
    owner: "m3",
    contact: "坂本課長（社長は杉山社長）",
    pain: "工場の勤怠と、営業の経費精算が紙",
  },
  {
    id: "c37",
    name: "サンプル塗装",
    industry: "塗装工事",
    employees: 30,
    owner: "m6",
    contact: "前田社長",
    pain: "職人の勤怠を日報から手で集計している",
  },
  {
    id: "c38",
    name: "サンプル写真館",
    industry: "写真館",
    employees: 15,
    owner: "m3",
    contact: "工藤オーナー",
    pain: "シフトと勤怠を紙で管理している",
  },
  {
    id: "c39",
    name: "サンプル学習塾",
    industry: "学習塾（5教室）",
    employees: 40,
    owner: "m5",
    contact: "松本塾長",
    pain: "講師のコマ数と勤怠の集計が手作業",
  },
  {
    id: "c40",
    name: "サンプル清掃サービス",
    industry: "ビルメンテナンス",
    employees: 120,
    owner: "m4",
    contact: "酒井部長",
    pain: "現場ごとのスタッフの勤怠を電話とFAXで集めている",
  },
];
