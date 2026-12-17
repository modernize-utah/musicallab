import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import type { Actor } from "@/server/auth/actor";
import { errorStatus } from "@/server/http";

export type ApiEnv = { Variables: { actor: Actor } };

/** Maps domain errors to HTTP responses for every route on the app. */
export function apiErrorHandler(error: Error, c: Context) {
  if (error instanceof HTTPException) return error.getResponse();
  const status = errorStatus(error);
  if (status === null) {
    console.error(error);
    return c.json({ error: "Internal Server Error" }, 500);
  }
  return Response.json({ error: error.message }, { status });
}

export function notFound(message: string) {
  return Response.json({ error: message }, { status: 404 });
}

export function missingProject() {
  return notFound("Project was not found");
}

export function missingProduction() {
  return notFound("Production was not found");
}

export function invalid() {
  return Response.json({ error: "invalid request" }, { status: 400 });
}
