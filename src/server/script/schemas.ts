import { z } from "zod";
import { CREDIT_KINDS } from "@/lib/script";

/** Request schemas shared by the BFF routes, the Hono API, and the MCP tools. */

export const creditFields = {
  kind: z.enum(CREDIT_KINDS),
  name: z.string().min(1),
  userId: z.string().nullish(),
  detail: z.string().optional(),
  position: z.number().optional(),
};

export const creditCreate = z.object(creditFields);
export const creditUpdate = creditCreate.partial();

export const namedRowFields = {
  name: z.string().min(1),
  description: z.string().optional(),
};

export const namedRowCreate = z.object(namedRowFields);
export const namedRowUpdate = namedRowCreate.partial();
