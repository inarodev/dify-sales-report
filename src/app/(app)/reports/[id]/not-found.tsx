import { Container } from "@/components/layout/container";
import { PageMessage } from "@/components/layout/page-message";

export default function NotFound() {
  return (
    <Container>
      <PageMessage
        title="日報が見つかりません"
        titleEn="Not Found"
        note="消えたか、見られる人が決まっている日報です。"
      />
    </Container>
  );
}
