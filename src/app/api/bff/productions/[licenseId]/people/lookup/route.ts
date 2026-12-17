import { bffRoute } from "@/server/bff";
import { getPeopleService } from "@/server/composition";
import { ValidationError } from "@/lib/errors";

export const GET = bffRoute({
  notFound: "Production was not found",
  run: async ({ actor, params, request }) => {
    const email = new URL(request.url).searchParams.get("email") ?? "";
    if (!email.includes("@")) throw new ValidationError("Enter an email address");
    const person = await getPeopleService().lookup(actor, params.licenseId, email);
    return person && Response.json({ person });
  },
});
