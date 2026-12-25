import { redirect } from "next/navigation";
import { homeOf, requireMember } from "@/lib/session";

export default async function HomePage() {
  redirect(homeOf(await requireMember()));
}
