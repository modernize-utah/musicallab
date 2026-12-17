import { bffRoute } from "@/server/bff";
import { getProgramService } from "@/server/composition";
import { toCsv } from "@/server/productions/program-service";

export const GET = bffRoute({
  notFound: "Production was not found",
  run: async ({ actor, params, request }) => {
    const data = await getProgramService().exportData(actor, params.licenseId);
    if (!data) return null;
    const format = new URL(request.url).searchParams.get("format");
    if (format === "csv") {
      return new Response(toCsv(data), {
        headers: {
          "content-type": "text/csv; charset=utf-8",
          "content-disposition": "attachment; filename=\"program.csv\"",
        },
      });
    }
    return Response.json({ program: data });
  },
});
