import { requestMagicLink } from "@/server/auth/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function authConfigured() {
  return Boolean(
    process.env.AUTH_SECRET && process.env.DATABASE_URL && process.env.AUTH_RESEND_KEY && process.env.EMAIL_FROM,
  );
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
            Add AUTH_SECRET, DATABASE_URL, AUTH_RESEND_KEY, and EMAIL_FROM from .env.example. Sign-in sends a
            magic link with Resend.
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
        <CardDescription>We will email you a link. No password is stored.</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={requestMagicLink} className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" autoComplete="email" required />
          </div>
          <Button type="submit">Email me a link</Button>
        </form>
      </CardContent>
    </Card>
  );
}
