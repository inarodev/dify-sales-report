import { PageHeading } from "@/components/layout/page-heading";
import { TextLink } from "@/components/ui/text-link";

/** まとめをまだ作っていないときの、案件の画面 */
export function DealListEmpty() {
  return (
    <div className="flex flex-col gap-5">
      <PageHeading title="案件" />
      <p>
        案件の判定は、<TextLink href="/today">今朝のまとめ</TextLink>
        を作ると、ここに並びます。
      </p>
    </div>
  );
}
