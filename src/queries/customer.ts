import "server-only";
import { selectAll } from "@/lib/db/rows";
import type { CustomerOption } from "@/types/customer";
import type { Db } from "@/types/db";

export function listCustomers(db: Db): CustomerOption[] {
  return selectAll(db, "SELECT id, name, owner_id FROM customers ORDER BY id");
}
