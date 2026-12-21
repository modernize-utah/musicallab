import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export function SetupRequired() {
  return (
    <main id="main" className="mx-auto flex w-full max-w-xl flex-1 items-center p-6">
      <Card className="w-full">
        <CardHeader>
          <CardTitle>
            <h1 className="text-2xl leading-snug font-semibold">Connect this app</h1>
          </CardTitle>
          <CardDescription>
            Signed-in pages stay closed until Auth.js and Postgres are configured. Copy .env.example to
            .env.local and follow docs/setup.md.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            <li>AUTH_SECRET</li>
            <li>DATABASE_URL</li>
            <li>MU_AUTH_CLIENT_ID</li>
            <li>MU_AUTH_CLIENT_SECRET</li>
          </ul>
          <Button variant="outline" className="w-fit" asChild>
            <Link href="/">Back to home</Link>
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
