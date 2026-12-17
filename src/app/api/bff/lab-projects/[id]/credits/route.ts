import { bffRoute } from "@/server/bff";
import { getCreditService } from "@/server/composition";
import { creditCreate } from "@/server/script/schemas";

const NOT_FOUND = "Project was not found";

export const GET = bffRoute({
  notFound: NOT_FOUND,
  run: async ({ actor, params }) => {
    const credits = await getCreditService().list(actor, params.id);
    return credits && Response.json({ credits });
  },
});

export const POST = bffRoute({
  body: creditCreate,
  notFound: NOT_FOUND,
  run: async ({ actor, params, body }) => {
    const credit = await getCreditService().create(actor, params.id, body);
    return credit && Response.json({ credit }, { status: 201 });
  },
});
