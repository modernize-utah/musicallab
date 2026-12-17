import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getTicketService } from "@/server/composition";

const createDiscountCode = z.object({
  code: z.string().min(1),
  amountCents: z.number().nullish(),
  percent: z.number().nullish(),
});

export const POST = bffRoute({
  body: createDiscountCode,
  notFound: "Production was not found",
  run: async ({ actor, params, body }) => {
    const code = await getTicketService().createDiscountCode(actor, params.licenseId, {
      code: body.code,
      amountCents: body.amountCents ?? null,
      percent: body.percent ?? null,
    });
    return code && Response.json({ code }, { status: 201 });
  },
});
