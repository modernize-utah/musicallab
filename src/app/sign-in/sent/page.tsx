import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const instant = false;

export default function MagicLinkSentPage() {
  return (
    <main id="main" className="flex flex-1 items-center justify-center p-6">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>
            <h1 className="text-base leading-snug font-medium">Check your email</h1>
          </CardTitle>
          <CardDescription>Open the link we sent to finish signing in.</CardDescription>
        </CardHeader>
      </Card>
    </main>
  );
}
