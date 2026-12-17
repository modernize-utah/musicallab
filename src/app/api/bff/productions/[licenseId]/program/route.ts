import { z } from "zod";
import { bffRoute, invalidRequest } from "@/server/bff";
import { getProgramService } from "@/server/composition";
import { uploadProgramFile } from "@/server/files/blob-store";

const NOT_FOUND = "Production was not found";

export const GET = bffRoute({
  notFound: NOT_FOUND,
  run: async ({ actor, params }) => {
    const program = await getProgramService().editor(actor, params.licenseId);
    return program && Response.json({ program });
  },
});

const saveProgram = z.object({
  mode: z.enum(["upload", "live"]),
  accent: z.string().optional(),
  font: z.string().optional(),
});

export const PUT = bffRoute({
  body: saveProgram,
  notFound: NOT_FOUND,
  run: async ({ actor, params, body }) => {
    const program = await getProgramService().saveProgram(actor, params.licenseId, body);
    return program && Response.json({ program });
  },
});

export const POST = bffRoute({
  notFound: NOT_FOUND,
  run: async ({ actor, params, request }) => {
    if (!actor.tenantId) return null;
    const contentType = request.headers.get("content-type") ?? "";
    if (!contentType.includes("multipart/form-data")) return invalidRequest();
    const form = await request.formData();
    const file = form.get("file");
    const kind = form.get("kind");
    if (!(file instanceof File) || (kind !== "cover" && kind !== "upload" && kind !== "logo")) {
      return invalidRequest();
    }
    const stored = await uploadProgramFile(actor.tenantId, params.licenseId, file);
    if (kind === "logo") {
      const sponsorId = form.get("sponsorId");
      if (typeof sponsorId !== "string" || !sponsorId) return invalidRequest();
      const sponsor = await getProgramService().setSponsorLogo(actor, params.licenseId, sponsorId, stored.pathname);
      return sponsor && Response.json({ sponsor });
    }
    const program = await getProgramService().attachFile(actor, params.licenseId, kind, stored.pathname);
    return program && Response.json({ program });
  },
});
