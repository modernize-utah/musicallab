import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getLicenseService } from "@/server/composition";

const acceptLicense = z.object({
  companyName: z.string().optional(),
  producerTenantId: z.string().nullish(),
});

export const POST = bffRoute({
  body: acceptLicense,
  notFound: "Production was not found",
  run: async ({ actor, params, body }) => {
    if (!body.companyName?.trim()) return Response.json({ error: "Name the company" }, { status: 400 });
    const license = await getLicenseService().accept(actor, { slug: params.slug, ...body });
    return license && Response.json({ license }, { status: 201 });
  },
});
