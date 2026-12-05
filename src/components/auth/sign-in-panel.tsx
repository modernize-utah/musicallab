import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function SignInPanel() {
  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>
          <h1 className="text-base leading-snug font-medium">Sign-in is not configured</h1>
        </CardTitle>
        <CardDescription>
          Add AUTH_SECRET, DATABASE_URL, MU_AUTH_CLIENT_ID, and MU_AUTH_CLIENT_SECRET. Sign-in continues at
          Modernize Utah.
        </CardDescription>
      </CardHeader>
    </Card>
  );
}
