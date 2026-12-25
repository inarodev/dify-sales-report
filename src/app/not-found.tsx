import type { Metadata } from "next";
import { Container } from "@/components/layout/container";
import { PageMessage } from "@/components/layout/page-message";

export const metadata: Metadata = { title: "ページが見つかりません" };

export default function NotFound() {
  return (
    <main id="main">
      <Container>
        <PageMessage title="ページが見つかりません" titleEn="Not Found" />
      </Container>
    </main>
  );
}
