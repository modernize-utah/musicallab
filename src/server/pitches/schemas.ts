import { z } from "zod";
import { MATERIAL_KINDS } from "@/lib/pitch-kinds";

/** Request schemas shared by the BFF routes, the Hono API, and the MCP tools. */

export const pitchCreate = z.object({ title: z.string() });

export const pitchTextFields = {
  title: z.string().optional(),
  premise: z.string().optional(),
  outline: z.string().optional(),
  storyline: z.string().optional(),
  slug: z.string().optional(),
};

export const pitchText = z.object(pitchTextFields);

export const materialFields = {
  kind: z.enum(MATERIAL_KINDS),
  title: z.string().optional(),
  body: z.string().optional(),
  url: z.string().optional(),
  pathname: z.string().optional(),
  contentType: z.string().optional(),
};

export const materialCreate = z.object(materialFields);

export const ratingInput = z.object({ score: z.number() });
