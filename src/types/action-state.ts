import type { Prep } from "@/schemas/prep";
import type { Check } from "@/schemas/report";
import type { ReportRefs } from "@/types/report";

export type ActionState =
  | { status: "idle" }
  | { status: "error"; message?: string; fieldErrors?: Record<string, string> }
  | { status: "success" };

export type ActionError = Extract<ActionState, { status: "error" }>;

type IdleOrError = Exclude<ActionState, { status: "success" }>;

/** existingIdは、同じ日にもう出してある日報 */
export type ReportError = ActionError & { existingId?: number };

export type SaveReportActionState =
  { status: "idle" } | ReportError | { status: "success"; reportId: number };

export type CheckReportActionState =
  | { status: "idle" }
  | ReportError
  | { status: "success"; hints: Check["hints"] };

export type PrepActionState =
  IdleOrError | { status: "success"; items: Prep["items"]; refs: ReportRefs };

/** partsは答えの文章で、数字のところは根拠の日報のID */
export type ChatActionState =
  | IdleOrError
  | {
      status: "success";
      parts: (string | number)[];
      refs: ReportRefs;
      conversationId: string;
    };
