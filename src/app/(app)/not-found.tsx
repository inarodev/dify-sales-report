import { Container } from "@/components/layout/container";
import { PageMessage } from "@/components/layout/page-message";

export default function NotFound() {
  return (
    <Container>
      <PageMessage title="ページが見つかりません" titleEn="Not Found" />
    </Container>
  );
}
