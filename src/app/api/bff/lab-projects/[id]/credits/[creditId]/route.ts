import { bffRoute } from "@/server/bff";
import { getCreditService } from "@/server/composition";
import { creditUpdate } from "@/server/script/schemas";

const NOT_FOUND = "Credit was not found";

export const PATCH = bffRoute({
  body: creditUpdate,
  notFound: NOT_FOUND,
  run: async ({ actor, params, body }) => {
    const credit = await getCreditService().update(actor, params.id, params.creditId, body);
    return credit && Response.json({ credit });
  },
});

export const DELETE = bffRoute({
  notFound: NOT_FOUND,
  run: async ({ actor, params }) => {
    const credit = await getCreditService().remove(actor, params.id, params.creditId);
    return credit && new Response(null, { status: 204 });
  },
});
