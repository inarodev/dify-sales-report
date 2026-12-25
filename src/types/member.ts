import type { Role } from "@/lib/domain";

export type Member = {
  id: string;
  name: string;
  call_name: string;
  role: Role;
  email: string;
};
