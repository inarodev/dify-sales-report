import { Container } from "@/components/layout/container";

export default function LoginLayout({ children }: LayoutProps<"/login">) {
  return (
    <main id="main" className="py-16">
      <Container className="max-w-2xl">{children}</Container>
    </main>
  );
}
