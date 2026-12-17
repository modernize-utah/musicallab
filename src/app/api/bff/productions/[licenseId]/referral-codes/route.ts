import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getTicketService } from "@/server/composition";

const createReferralCode = z.object({
  userId: z.string().min(1),
  code: z.string().min(1),
});

export const POST = bffRoute({
  body: createReferralCode,
  notFound: "Production was not found",
  run: async ({ actor, params, body }) => {
    const code = await getTicketService().createReferralCode(actor, params.licenseId, body);
    return code && Response.json({ code }, { status: 201 });
  },
});
