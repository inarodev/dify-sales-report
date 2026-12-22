import { redirect } from "next/navigation";
import { homeOf, requireMember } from "@/lib/session";

export default async function Home() {
  redirect(homeOf(await requireMember()));
}
