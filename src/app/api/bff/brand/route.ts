import { z } from "zod";
import { parseBrandInput } from "@/lib/brand";
import { requireTenant } from "@/server/auth/actor";
import { bffRoute } from "@/server/bff";
import { getBrand, saveBrand } from "@/server/composition";

export const GET = bffRoute({
  tenant: true,
  run: async ({ actor }) => Response.json({ brand: await getBrand(requireTenant(actor)) }),
});

const brandInput = z.object({
  slug: z.string().optional(),
  name: z.string().optional(),
  primary: z.string().optional(),
  foreground: z.string().optional(),
  logoUrl: z.string().nullish(),
  radius: z.string().optional(),
});

export const PUT = bffRoute({
  tenant: true,
  body: brandInput,
  run: async ({ actor, body }) => {
    const brand = parseBrandInput({
      slug: body.slug ?? "",
      name: body.name ?? "",
      primary: body.primary ?? "",
      foreground: body.foreground ?? "",
      logoUrl: body.logoUrl,
      radius: body.radius ?? "",
    });
    return Response.json({ brand: await saveBrand(requireTenant(actor), brand) });
  },
});
