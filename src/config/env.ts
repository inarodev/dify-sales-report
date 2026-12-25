import "server-only";
import type { DifyConfig } from "@/types/dify";

type Env = Record<string, string | undefined>;

type DifyKeyName =
  "DIFY_WORKFLOW_API_KEY" | "DIFY_CHAT_API_KEY" | "DIFY_DATASET_API_KEY";

const DIFY_DEFAULT_BASE_URL = "https://api.dify.ai/v1";
const APP_DEFAULT_BASE_URL = "http://localhost:3000";
const MAIL_DEFAULT_FROM = "営業日報 <onboarding@resend.dev>";

function withoutTrailingSlash(url: string): string {
  return url.replace(/\/$/, "");
}

/** キーがなければnull */
export function findDifyConfig(
  keyName: DifyKeyName,
  env: Env = process.env,
): DifyConfig | null {
  const apiKey = env[keyName];
  if (!apiKey) return null;
  return {
    apiKey,
    baseUrl: withoutTrailingSlash(
      env.DIFY_API_BASE_URL || DIFY_DEFAULT_BASE_URL,
    ),
  };
}

export function difyConfigFromEnv(
  keyName: DifyKeyName,
  env: Env = process.env,
): DifyConfig {
  const config = findDifyConfig(keyName, env);
  if (!config) throw new Error(`${keyName}が設定されていません（.env.local）`);
  return config;
}

/** デモの「今日」（YYYY-MM-DD）。書かれていなければundefined */
export function demoTodayFromEnv(env: Env = process.env): string | undefined {
  return env.DEMO_TODAY || undefined;
}

/** 日報のナレッジのID。なければ、名前から探す */
export function datasetIdFromEnv(env: Env = process.env): string | undefined {
  return env.DIFY_DATASET_ID || undefined;
}

type MailConfig = {
  apiKey: string;
  to: string;
  from: string;
  /** メールに載せる、管理画面のURL */
  appBaseUrl: string;
};

/** メールの設定がなければnull。送らずに進める */
export function findMailConfig(env: Env = process.env): MailConfig | null {
  if (!env.RESEND_API_KEY || !env.MAIL_TO) return null;
  return {
    apiKey: env.RESEND_API_KEY,
    to: env.MAIL_TO,
    from: env.MAIL_FROM || MAIL_DEFAULT_FROM,
    appBaseUrl: withoutTrailingSlash(env.APP_BASE_URL || APP_DEFAULT_BASE_URL),
  };
}
