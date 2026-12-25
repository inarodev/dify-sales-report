import "server-only";
import { selectAll, selectOne } from "@/lib/db/rows";
import type { Db } from "@/types/db";
import type { Member } from "@/types/member";

export function listMembers(db: Db): Member[] {
  return selectAll(db, "SELECT * FROM members ORDER BY role DESC, id");
}

export function listSalesMembers(db: Db): Member[] {
  return selectAll(
    db,
    "SELECT * FROM members WHERE role = 'sales' ORDER BY id",
  );
}

export function findMember(db: Db, id: string): Member | undefined {
  return selectOne(db, "SELECT * FROM members WHERE id = ?", id);
}
