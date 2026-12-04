import { signInWithMuAuth } from "@/server/auth/actions";
import { muAuthConfigured } from "@/server/auth/mu-auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function authConfigured() {
  return muAuthConfigured();
}

export function SignInPanel() {
  if (!authConfigured()) {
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

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>
          <h1 className="text-base leading-snug font-medium">Sign in</h1>
        </CardTitle>
        <CardDescription>Continue with your Modernize Utah account.</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={signInWithMuAuth}>
          <Button type="submit">Continue with Modernize Utah</Button>
        </form>
      </CardContent>
    </Card>
  );
}
