import type { Digest } from "@/schemas/summary";

export type Summary = {
  target_date: string;
  overall: string;
  members: Digest["members"];
  concerns: Digest["concerns"];
  created_at: string;
  mailed_at: string | null;
};
