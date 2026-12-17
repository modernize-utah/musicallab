import "server-only";
import type { z } from "zod";
import type { Actor } from "@/server/auth/actor";
import { isResponse, requireSession } from "@/server/auth/require-session";
import { httpError } from "@/server/http";

type Params = Record<string, string>;

type Body<S> = S extends z.ZodType ? z.output<S> : undefined;

export type BffInput<S> = {
  actor: Actor;
  params: Params;
  body: Body<S>;
  request: Request;
};

export type BffOptions<S extends z.ZodType | undefined> = {
  /** Require an active tenant on the session. */
  tenant?: boolean;
  /** JSON body schema. Parsed after the session is checked. */
  body?: S;
  /** Message for the 404 sent when `run` returns null. */
  notFound?: string;
  run: (input: BffInput<S>) => Promise<Response | null>;
};

export function invalidRequest(issues?: z.core.$ZodIssue[]) {
  return Response.json(
    {
      error: "invalid request",
      ...(issues ? { issues: issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })) } : {}),
    },
    { status: 400 },
  );
}

export type UploadForm = {
  file(name?: string): File | null;
  text(name: string): string | null;
  list(name: string): string[];
};

/** Reads a multipart body. Returns null when the request is not multipart. */
export async function readUploadForm(request: Request): Promise<UploadForm | null> {
  if (!(request.headers.get("content-type") ?? "").includes("multipart/form-data")) return null;
  const form = await request.formData();
  return {
    file: (name = "file") => {
      const value = form.get(name);
      return value instanceof File ? value : null;
    },
    text: (name) => {
      const value = form.get(name);
      return typeof value === "string" ? value : null;
    },
    list: (name) => {
      const value = form.get(name);
      return typeof value === "string" ? value.split(",").map((item) => item.trim()).filter(Boolean) : [];
    },
  };
}

export function bffRoute<S extends z.ZodType | undefined = undefined>(options: BffOptions<S>) {
  return async (request: Request, context?: { params: Promise<Params> }): Promise<Response> => {
    const actor = await requireSession({ tenant: options.tenant ?? false });
    if (isResponse(actor)) return actor;
    const params = context ? await context.params : {};
    let body = undefined as Body<S>;
    if (options.body) {
      const raw = await request.json().catch(() => undefined);
      const parsed = options.body.safeParse(raw);
      if (!parsed.success) return invalidRequest(parsed.error.issues);
      body = parsed.data as Body<S>;
    }
    try {
      const response = await options.run({ actor, params, body, request });
      return response ?? Response.json({ error: options.notFound ?? "Not found" }, { status: 404 });
    } catch (error) {
      return httpError(error);
    }
  };
}
