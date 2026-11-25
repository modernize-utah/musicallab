import { ApplyView } from "@/components/views/apply-view";

export const instant = false;
export const metadata = { title: "Apply" };

export default async function ApplyPage({
  params,
  searchParams,
}: {
  params: Promise<{ needId: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { needId } = await params;
  const { token } = await searchParams;
  return <ApplyView needId={needId} token={token} />;
}
