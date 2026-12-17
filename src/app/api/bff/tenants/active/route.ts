import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getLicenseService } from "@/server/composition";

const switchTenant = z.object({
  tenantId: z.string().min(1),
});

export const POST = bffRoute({
  body: switchTenant,
  run: async ({ actor, body }) => {
    await getLicenseService().switchTenant(actor, body.tenantId);
    return Response.json({ ok: true });
  },
});
