import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export function SignInPanel() {
  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>
          <h1 className="text-2xl leading-snug font-semibold">Sign-in is not configured</h1>
        </CardTitle>
        <CardDescription>
          Add AUTH_SECRET, DATABASE_URL, MU_AUTH_CLIENT_ID, and MU_AUTH_CLIENT_SECRET. Sign-in continues at
          Modernize Utah.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button variant="outline" asChild>
          <Link href="/">Back to home</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
