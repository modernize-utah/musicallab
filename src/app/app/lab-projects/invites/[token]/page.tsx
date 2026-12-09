import { AcceptLabInvite } from "@/components/views/accept-lab-invite";

export const instant = false;
export const metadata = { title: "Lab project invite" };

export default async function LabInvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <AcceptLabInvite token={token} />;
}
