import { isResponse, requireSession } from "@/server/auth/require-session";
import { getCastingService, getContentService, getProjectService } from "@/server/composition";
import { httpError } from "@/server/http";
import { validateAsset } from "@/lib/assets";
import { uploadTenantFile } from "@/server/files/blob-store";

type Json = Record<string, unknown>;

export async function GET(_request: Request, context: { params: Promise<{ projectId: string }> }) {
  const actor = await requireSession({ tenant: true });
  if (isResponse(actor)) {
    return actor;
  }
  const { projectId } = await context.params;
  try {
    const project = await getProjectService().get(actor, projectId);
    if (!project) {
      return Response.json({ error: "Project not found" }, { status: 404 });
    }
    const [content, needs, proposals] = await Promise.all([
      getContentService().list(actor, projectId),
      getCastingService().listNeeds(actor, projectId),
      getCastingService().listProposals(actor, projectId),
    ]);
    return Response.json({
      project,
      ...content,
      needs,
      proposals,
      castingComplete: getCastingService().castingComplete(needs, proposals),
    });
  } catch (error) {
    return httpError(error);
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ projectId: string }> }) {
  const actor = await requireSession({ tenant: true });
  if (isResponse(actor)) {
    return actor;
  }
  const { projectId } = await context.params;
  const body = (await request.json().catch(() => null)) as Json | null;
  if (!body) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  try {
    const project = await getProjectService().update(actor, projectId, {
      title: typeof body.title === "string" ? body.title : undefined,
      summary: typeof body.summary === "string" ? body.summary : undefined,
      slug: typeof body.slug === "string" ? body.slug : undefined,
      status: body.status === "draft" || body.status === "published" ? body.status : undefined,
      visibility: body.visibility === "listed" || body.visibility === "unlisted" ? body.visibility : undefined,
      organizationId: body.organizationId === null || typeof body.organizationId === "string" ? body.organizationId : undefined,
    });
    return Response.json({ project });
  } catch (error) {
    return httpError(error);
  }
}

export async function POST(request: Request, context: { params: Promise<{ projectId: string }> }) {
  const actor = await requireSession({ tenant: true });
  if (isResponse(actor) || !actor.tenantId) {
    return actor instanceof Response ? actor : Response.json({ error: "select a tenant" }, { status: 409 });
  }
  const { projectId } = await context.params;
  const contentType = request.headers.get("content-type") ?? "";
  try {
    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      const file = form.get("file");
      if (!(file instanceof File)) {
        return Response.json({ error: "Choose a file" }, { status: 400 });
      }
      validateAsset({ contentType: file.type, size: file.size, name: file.name });
      const stored = await uploadTenantFile(actor.tenantId, file);
      const asset = await getContentService().addAsset(actor, projectId, {
        ...stored,
        name: file.name,
        label: String(form.get("label") ?? file.name),
        proposalId: typeof form.get("proposalId") === "string" ? String(form.get("proposalId")) : null,
      });
      return Response.json({ asset }, { status: 201 });
    }
    const body = (await request.json().catch(() => null)) as Json | null;
    if (!body || typeof body.type !== "string") {
      return Response.json({ error: "invalid request" }, { status: 400 });
    }
    if (body.type === "link") {
      const link = await getContentService().addLink(actor, projectId, {
        url: String(body.url ?? ""),
        label: typeof body.label === "string" ? body.label : undefined,
      });
      return Response.json({ link }, { status: 201 });
    }
    if (body.type === "event") {
      const event = await getContentService().addEvent(actor, projectId, {
        title: String(body.title ?? ""),
        startsAt: String(body.startsAt ?? ""),
        endsAt: String(body.endsAt ?? ""),
        location: typeof body.location === "string" ? body.location : undefined,
        kind: body.kind === "rehearsal" || body.kind === "performance" || body.kind === "other" ? body.kind : "other",
      });
      return Response.json({ event }, { status: 201 });
    }
    if (body.type === "page") {
      const page = await getContentService().savePage(actor, projectId, {
        id: typeof body.id === "string" ? body.id : undefined,
        title: String(body.title ?? ""),
        slug: typeof body.slug === "string" ? body.slug : undefined,
        doc: body.doc,
        status: body.status === "published" ? "published" : "draft",
      });
      return Response.json({ page }, { status: 201 });
    }
    if (body.type === "page-need") {
      await getContentService().attachNeed(actor, projectId, {
        pageId: String(body.pageId ?? ""),
        needId: String(body.needId ?? ""),
      });
      return Response.json({ ok: true });
    }
    if (body.type === "need") {
      const need = await getCastingService().createNeed(actor, projectId, {
        title: String(body.title ?? ""),
        description: String(body.description ?? ""),
        capacity: typeof body.capacity === "number" ? body.capacity : null,
        vocalRange: String(body.vocalRange ?? ""),
        gender: String(body.gender ?? ""),
        minAge: typeof body.minAge === "number" ? body.minAge : null,
        maxAge: typeof body.maxAge === "number" ? body.maxAge : null,
        skills: String(body.skills ?? ""),
        eventIds: Array.isArray(body.eventIds) ? body.eventIds.filter((id): id is string => typeof id === "string") : [],
      });
      return Response.json({ need }, { status: 201 });
    }
    if (body.type === "ready") {
      const need = await getCastingService().markReady(actor, String(body.needId ?? ""), body.ready === true);
      return Response.json({ need });
    }
    if (body.type === "recommend") {
      const proposal = await getCastingService().recommend(actor, {
        needId: String(body.needId ?? ""),
        applicantId: String(body.applicantId ?? ""),
        description: String(body.description ?? ""),
      });
      return Response.json({ proposal }, { status: 201 });
    }
    if (body.type === "message") {
      const { getMessageService } = await import("@/server/composition");
      const result = await getMessageService().send(actor, projectId, String(body.body ?? ""));
      return Response.json(result, { status: 201 });
    }
    return Response.json({ error: "invalid request" }, { status: 400 });
  } catch (error) {
    if (error instanceof Error && error.message === "Blob storage is not configured") {
      return Response.json({ error: error.message }, { status: 503 });
    }
    return httpError(error);
  }
}
