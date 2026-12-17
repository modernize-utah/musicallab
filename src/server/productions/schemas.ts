import { z } from "zod";

/** Request schemas shared by the BFF routes, the Hono API, and the MCP tools. */

export const audience = z
  .object({
    positions: z.array(z.string()).optional(),
    castId: z.string().optional(),
    characterId: z.string().optional(),
    sceneId: z.string().optional(),
    songId: z.string().optional(),
    relationship: z.object({ kind: z.enum(["guardians_of", "siblings_of"]), userId: z.string() }).optional(),
  })
  .strict();

export const announcementFields = {
  body: z.string().min(1),
  audience,
};

export const announcementSend = z.object(announcementFields);

export const eventFields = {
  kind: z.string().min(1),
  title: z.string().min(1),
  startsAt: z.string().min(1),
  endsAt: z.string().min(1),
  location: z.string().optional(),
  sceneId: z.string().nullish(),
  songId: z.string().nullish(),
};

export const eventInput = z.object(eventFields);
