import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function SetupRequired() {
  return (
    <main id="main" className="mx-auto flex w-full max-w-xl flex-1 items-center p-6">
      <Card className="w-full">
        <CardHeader>
          <CardTitle>
            <h1 className="text-base leading-snug font-medium">Connect this app</h1>
          </CardTitle>
          <CardDescription>
            Signed-in pages stay closed until Auth.js and Postgres are configured. Copy .env.example to
            .env.local and follow docs/setup.md.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            <li>AUTH_SECRET</li>
            <li>DATABASE_URL</li>
            <li>MU_AUTH_CLIENT_ID</li>
            <li>MU_AUTH_CLIENT_SECRET</li>
          </ul>
        </CardContent>
      </Card>
    </main>
  );
}
