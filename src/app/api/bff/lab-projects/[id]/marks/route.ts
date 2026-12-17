import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getReleaseService } from "@/server/composition";

const setMark = z
  .object({
    targetType: z.string().optional(),
    targetId: z.string().optional(),
    mark: z.string().optional(),
    note: z.string().optional(),
  })
  .default({});

export const PUT = bffRoute({
  body: setMark,
  notFound: "Project was not found",
  run: async ({ actor, params, body }) => {
    const mark = await getReleaseService().setMark(actor, params.id, body);
    return mark && Response.json({ mark });
  },
});
