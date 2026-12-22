// 社内アプリのDB（SQLite）の表の定義。npm run db:resetで、作り直してダミーデータを入れる

/** 参照される表が後に消えるよう、参照する側から並べる */
export const TABLES = [
  "deal_assessments",
  "daily_summaries",
  "report_activities",
  "daily_reports",
  "deals",
  "customers",
  "members",
] as const;

export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS members (
  id        TEXT PRIMARY KEY,
  name      TEXT NOT NULL,
  call_name TEXT NOT NULL,
  role      TEXT NOT NULL CHECK (role IN ('sales', 'manager')),
  email     TEXT NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS customers (
  id             TEXT PRIMARY KEY,
  name           TEXT NOT NULL,
  industry       TEXT NOT NULL,
  employees      INTEGER NOT NULL,
  owner_id       TEXT NOT NULL REFERENCES members(id),
  contact        TEXT NOT NULL,
  -- 契約中のお客さんだけ入る
  contract_plan  TEXT,
  contract_users INTEGER,
  renewal_month  TEXT
) STRICT;

CREATE TABLE IF NOT EXISTS deals (
  id               TEXT PRIMARY KEY,
  customer_id      TEXT NOT NULL REFERENCES customers(id),
  member_id        TEXT NOT NULL REFERENCES members(id),
  kind             TEXT NOT NULL,
  title            TEXT NOT NULL,
  plan             TEXT,
  users            INTEGER,
  amount           INTEGER,
  phase            TEXT NOT NULL,
  first_visit_date TEXT NOT NULL,
  closed_date      TEXT,
  lost_reason      TEXT,
  lost_detail      TEXT
) STRICT;

CREATE TABLE IF NOT EXISTS daily_reports (
  id               INTEGER PRIMARY KEY,
  member_id        TEXT NOT NULL REFERENCES members(id),
  report_date      TEXT NOT NULL,
  note             TEXT NOT NULL DEFAULT '',
  submitted_at     TEXT NOT NULL,
  updated_at       TEXT,
  -- 日報は1人1日1件
  UNIQUE (member_id, report_date)
) STRICT;
CREATE INDEX IF NOT EXISTS idx_reports_date ON daily_reports (report_date);

CREATE TABLE IF NOT EXISTS report_activities (
  id            INTEGER PRIMARY KEY,
  report_id     INTEGER NOT NULL REFERENCES daily_reports(id) ON DELETE CASCADE,
  seq           INTEGER NOT NULL,
  customer_id   TEXT REFERENCES customers(id),
  deal_id       TEXT REFERENCES deals(id),
  activity_type TEXT NOT NULL,
  content       TEXT NOT NULL,
  customer_said TEXT NOT NULL DEFAULT '',
  next_action   TEXT NOT NULL DEFAULT '',
  UNIQUE (report_id, seq)
) STRICT;
CREATE INDEX IF NOT EXISTS idx_activities_customer ON report_activities (customer_id);
CREATE INDEX IF NOT EXISTS idx_activities_deal ON report_activities (deal_id);

CREATE TABLE IF NOT EXISTS daily_summaries (
  id               INTEGER PRIMARY KEY,
  target_date      TEXT NOT NULL UNIQUE,
  overall          TEXT NOT NULL,
  -- 根拠の日報IDを含むJSON
  member_summaries TEXT NOT NULL CHECK (json_valid(member_summaries)),
  concerns         TEXT NOT NULL CHECK (json_valid(concerns)),
  created_at       TEXT NOT NULL,
  mailed_at        TEXT
) STRICT;

CREATE TABLE IF NOT EXISTS deal_assessments (
  id                  INTEGER PRIMARY KEY,
  deal_id             TEXT NOT NULL REFERENCES deals(id),
  target_date         TEXT NOT NULL,
  ai_judgement        TEXT NOT NULL,
  ai_reason           TEXT NOT NULL,
  evidence_report_ids TEXT NOT NULL CHECK (json_valid(evidence_report_ids)),
  -- 上司が確認・修正した判定。未確認ならNULL
  confirmed_judgement TEXT,
  confirmed_note      TEXT,
  confirmed_at        TEXT,
  UNIQUE (deal_id, target_date)
) STRICT;
`;
