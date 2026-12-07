import { randomBytes } from "node:crypto";
import { getPool } from "@/server/db/client";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";

export const instant = false;

type Body = { userId?: string; role?: string };

function devOnly(): Response | null {
  if (process.env.NODE_ENV === "production") {
    return new Response(null, { status: 404 });
  }
  if (!process.env.DATABASE_URL) {
    return Response.json({ error: "DATABASE_URL is not set" }, { status: 500 });
  }
  return null;
}

export async function POST(request: Request) {
  const blocked = devOnly();
  if (blocked) return blocked;
  const body = (await request.json()) as Body;
  const userId = body.userId ?? "";
  const role = body.role === "staff" ? "staff" : "member";
  if (!userId.startsWith("user_")) {
    return Response.json({ error: "userId is required" }, { status: 400 });
  }

  const sessionToken = randomBytes(24).toString("hex");
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    await client.query(
      `INSERT INTO users (id, name, email) VALUES ($1, $2, $3)
       ON CONFLICT (id) DO NOTHING`,
      [userId, "Member", `${userId}@example.com`],
    );
    await client.query("DELETE FROM sessions WHERE user_id = $1", [userId]);
    // sessions.expires is timestamp without time zone. A one-hour lifetime is read
    // back already expired, and Auth.js then discards the session.
    await client.query(
      "INSERT INTO sessions (id, session_token, user_id, expires) VALUES ($1, $2, $3, $4)",
      [`session_${userId}`, sessionToken, userId, new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)],
    );
    await client.query("SELECT set_config('app.tenant_id', $1, true)", [PLATFORM_TENANT_ID]);
    await client.query("SELECT set_config('app.user_id', $1, true)", [userId]);
    await client.query(
      `INSERT INTO memberships (id, tenant_id, user_id, role)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (tenant_id, user_id) DO UPDATE SET role = EXCLUDED.role`,
      [`member_${userId}`, PLATFORM_TENANT_ID, userId, role],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  return Response.json({ sessionToken });
}

export async function DELETE(request: Request) {
  const blocked = devOnly();
  if (blocked) return blocked;
  const body = (await request.json()) as Body;
  const userId = body.userId ?? "";
  if (!userId.startsWith("user_")) {
    return Response.json({ error: "userId is required" }, { status: 400 });
  }

  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT set_config('app.tenant_id', $1, true)", [PLATFORM_TENANT_ID]);
    await client.query("SELECT set_config('app.user_id', $1, true)", [userId]);
    await client.query("DELETE FROM memberships WHERE user_id = $1", [userId]);
    await client.query("DELETE FROM user_profiles WHERE user_id = $1", [userId]);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  await getPool().query("DELETE FROM sessions WHERE user_id = $1", [userId]);
  await getPool().query("DELETE FROM users WHERE id = $1", [userId]);
  return new Response(null, { status: 204 });
}
