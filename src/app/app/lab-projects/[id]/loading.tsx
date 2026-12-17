import { PageContainer } from "@/components/common/page";
import { LoadingState } from "@/components/common/states";

export default function Loading() {
  return (
    <PageContainer>
      <LoadingState label="Loading lab project…" rows={4} />
    </PageContainer>
  );
}
