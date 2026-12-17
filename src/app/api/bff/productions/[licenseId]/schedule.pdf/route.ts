import { bffRoute } from "@/server/bff";
import { getScheduleService } from "@/server/composition";

export const GET = bffRoute({
  notFound: "Production was not found",
  run: async ({ actor, params }) => {
    const bytes = await getScheduleService().eventPdf(actor, params.licenseId);
    return bytes && new Response(Buffer.from(bytes), {
      headers: { "content-type": "application/pdf", "content-disposition": 'attachment; filename="schedule.pdf"' },
    });
  },
});
