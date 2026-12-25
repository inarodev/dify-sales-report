import { z } from "zod";

export const loginSchema = z.object({ memberId: z.string().min(1) });
