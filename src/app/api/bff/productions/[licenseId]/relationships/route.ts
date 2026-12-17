import { z } from "zod";
import type { PersonRelationship } from "@/lib/minors";
import { bffRoute } from "@/server/bff";
import { getPeopleService } from "@/server/composition";

const linkPeople = z.object({
  kind: z.string().min(1),
  fromUserId: z.string().min(1),
  toUserId: z.string().min(1),
});

export const POST = bffRoute({
  body: linkPeople,
  notFound: "Production was not found",
  run: async ({ actor, params, body }) => {
    const relationship = await getPeopleService().link(actor, params.licenseId, {
      ...body,
      kind: body.kind as PersonRelationship["kind"],
    });
    return relationship && Response.json({ relationship }, { status: 201 });
  },
});
