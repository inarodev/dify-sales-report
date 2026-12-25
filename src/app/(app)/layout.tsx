import { SiteHeader } from "@/components/layout/site-header";
import { requireMember } from "@/lib/session";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const member = await requireMember();

  return (
    <>
      <SiteHeader member={member} />
      <main id="main" className="py-8">
        {children}
      </main>
    </>
  );
}
