import { Hono } from "hono";
import { z } from "zod";
import type { Actor } from "@/server/auth/actor";
import type { createPeopleService } from "@/server/productions/people-service";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

type Env = { Variables: { actor: Actor } };
type PeopleService = ReturnType<typeof createPeopleService>;

function caught(error: unknown) {
  if (error instanceof ValidationError) return Response.json({ error: error.message }, { status: 400 });
  if (error instanceof TenantScopeError) return Response.json({ error: error.message }, { status: 403 });
  throw error;
}

function missing() {
  return Response.json({ error: "Production was not found" }, { status: 404 });
}

const positions = z.array(z.enum(["staff", "cast", "volunteer", "parent", "crew"])).min(1);

export function registerPeopleRoutes(app: Hono<Env>, people: PeopleService) {
  app.post("/productions/invites/accept", async (c) => {
    const parsed = z.object({ token: z.string().min(1) }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
    try {
      const accepted = await people.accept(c.get("actor"), parsed.data.token);
      return c.json({ accepted });
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/productions/:licenseId/invites", async (c) => {
    const parsed = z.object({ email: z.string(), positions }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
    try {
      const invite = await people.invite(c.get("actor"), c.req.param("licenseId"), parsed.data);
      return invite ? c.json({ invite }, 201) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.get("/productions/:licenseId/people", async (c) => {
    try {
      const peopleList = await people.list(c.get("actor"), c.req.param("licenseId"));
      return peopleList ? c.json(peopleList) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/productions/:licenseId/assignments", async (c) => {
    const parsed = z.object({ userId: z.string(), position: z.enum(["staff", "cast", "volunteer", "parent", "crew"]) }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
    try {
      const assignment = await people.assign(c.get("actor"), c.req.param("licenseId"), parsed.data);
      return assignment ? c.json({ assignment }, 201) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/productions/:licenseId/relationships", async (c) => {
    const parsed = z
      .object({ kind: z.enum(["parent", "guardian", "sibling"]), fromUserId: z.string(), toUserId: z.string() })
      .safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
    try {
      const relationship = await people.link(c.get("actor"), c.req.param("licenseId"), parsed.data);
      return relationship ? c.json({ relationship }, 201) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.put("/me/performer-profile", async (c) => {
    const parsed = z.object({ vocalRange: z.string(), training: z.string(), interests: z.string() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
    try {
      await people.updateProfile(c.get("actor"), parsed.data);
      return c.json({ profile: parsed.data });
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/me/profile-media", async (c) => {
    const parsed = z
      .object({ kind: z.enum(["image", "audio", "link"]), url: z.string(), pathname: z.string(), contentType: z.string() })
      .safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
    try {
      await people.addMedia(c.get("actor"), parsed.data);
      return c.json({ media: parsed.data }, 201);
    } catch (error) {
      return caught(error);
    }
  });
}
