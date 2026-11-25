import type { Actor } from "@/server/auth/actor";
import { requireTenant } from "@/server/auth/actor";
import { canManageProject, type ProjectRoleRecord, type RoleRecord } from "@/server/access";
import { classifyLink } from "@/lib/embeds";
import { validateAsset } from "@/lib/assets";
import { requireSlug } from "@/lib/slug";
import { createId } from "@/server/db/scoped";
import { ValidationError } from "@/server/tenancy/errors";

export type AssetRecord = {
  id: string;
  tenantId: string;
  projectId: string;
  proposalId: string | null;
  pathname: string;
  contentType: string;
  size: number;
  label: string;
  uploadedBy: string;
};

export type LinkRecord = {
  id: string;
  tenantId: string;
  projectId: string;
  proposalId: string | null;
  url: string;
  label: string;
  embeddable: boolean;
  provider: string;
};

export type EventRecord = {
  id: string;
  tenantId: string;
  projectId: string;
  title: string;
  startsAt: string;
  endsAt: string;
  location: string;
  kind: "rehearsal" | "performance" | "other";
};

export type PageRecord = {
  id: string;
  tenantId: string;
  projectId: string;
  title: string;
  slug: string;
  doc: { type: "doc"; content?: Array<{ type?: string; [key: string]: unknown }> };
  status: "draft" | "published";
};

export type ContentRepository = {
  roles(tenantId: string): Promise<RoleRecord[]>;
  projectRoles(tenantId: string, projectId: string): Promise<ProjectRoleRecord[]>;
  listAssets(tenantId: string, projectId: string): Promise<AssetRecord[]>;
  insertAsset(asset: AssetRecord): Promise<void>;
  listLinks(tenantId: string, projectId: string): Promise<LinkRecord[]>;
  insertLink(link: LinkRecord): Promise<void>;
  listEvents(tenantId: string, projectId: string): Promise<EventRecord[]>;
  insertEvent(event: EventRecord): Promise<void>;
  listPages(tenantId: string, projectId: string): Promise<PageRecord[]>;
  savePage(page: PageRecord): Promise<void>;
  publicPages(projectId: string, access: "listed" | { token: string }): Promise<PageRecord[]>;
  publicLinks(projectId: string, access: "listed" | { token: string }): Promise<LinkRecord[]>;
  publicEvents(projectId: string, access: "listed" | { token: string }): Promise<EventRecord[]>;
  publicAssets(projectId: string, access: "listed" | { token: string }): Promise<AssetRecord[]>;
  attachNeed(input: { id: string; tenantId: string; projectId: string; pageId: string; needId: string }): Promise<void>;
  publicPageNeeds(projectId: string, access: "listed" | { token: string }): Promise<Array<{ pageId: string; needId: string }>>;
};

async function assertManager(repository: ContentRepository, actor: Actor, projectId: string) {
  const tenantId = requireTenant(actor);
  const [roles, memberships] = await Promise.all([
    repository.roles(tenantId),
    repository.projectRoles(tenantId, projectId),
  ]);
  if (!canManageProject({ roles, memberships, userId: actor.userId, machine: actor.method === "api-key" })) {
    throw new ValidationError("You cannot manage this project");
  }
  return tenantId;
}

function pageDoc(value: unknown): PageRecord["doc"] {
  if (!value || typeof value !== "object" || Array.isArray(value) || (value as { type?: string }).type !== "doc") {
    throw new ValidationError("Page content must be a TipTap document");
  }
  return value as PageRecord["doc"];
}

export function createContentService(repository: ContentRepository) {
  return {
    async list(actor: Actor, projectId: string) {
      const tenantId = await assertManager(repository, actor, projectId);
      const [assets, links, events, pages] = await Promise.all([
        repository.listAssets(tenantId, projectId),
        repository.listLinks(tenantId, projectId),
        repository.listEvents(tenantId, projectId),
        repository.listPages(tenantId, projectId),
      ]);
      return {
        assets: assets.filter((row) => row.tenantId === tenantId && !row.proposalId),
        links: links.filter((row) => row.tenantId === tenantId && !row.proposalId),
        events: events.filter((row) => row.tenantId === tenantId),
        pages: pages.filter((row) => row.tenantId === tenantId),
      };
    },
    async addAsset(
      actor: Actor,
      projectId: string,
      file: { pathname: string; contentType: string; size: number; name: string; label?: string; proposalId?: string | null },
    ) {
      const tenantId = actor.tenantId ? await assertManager(repository, actor, projectId) : requireTenant(actor);
      const valid = validateAsset(file);
      const asset: AssetRecord = {
        id: createId("file"),
        tenantId,
        projectId,
        proposalId: file.proposalId ?? null,
        pathname: file.pathname,
        contentType: valid.contentType,
        size: valid.size,
        label: (file.label ?? file.name).trim(),
        uploadedBy: actor.userId ?? "",
      };
      await repository.insertAsset(asset);
      return asset;
    },
    async addLink(actor: Actor, projectId: string, input: { url: string; label?: string; proposalId?: string | null }) {
      const tenantId = requireTenant(actor);
      if (!input.proposalId) {
        await assertManager(repository, actor, projectId);
      }
      const url = input.url.trim();
      let parsed: URL;
      try {
        parsed = new URL(url);
      } catch {
        throw new ValidationError("Enter a valid URL");
      }
      if (parsed.protocol !== "https:") {
        throw new ValidationError("Links must start with https");
      }
      const classified = classifyLink(url);
      const link: LinkRecord = {
        id: createId("link"),
        tenantId,
        projectId,
        proposalId: input.proposalId ?? null,
        url,
        label: (input.label ?? "").trim(),
        embeddable: classified.embeddable,
        provider: classified.provider,
      };
      await repository.insertLink(link);
      return link;
    },
    async addEvent(
      actor: Actor,
      projectId: string,
      input: { title: string; startsAt: string; endsAt: string; location?: string; kind: EventRecord["kind"] },
    ) {
      const tenantId = await assertManager(repository, actor, projectId);
      if (!input.title.trim()) {
        throw new ValidationError("Event title is required");
      }
      if (input.kind !== "rehearsal" && input.kind !== "performance" && input.kind !== "other") {
        throw new ValidationError("Event kind must be rehearsal, performance, or other");
      }
      if (Number.isNaN(Date.parse(input.startsAt)) || Number.isNaN(Date.parse(input.endsAt))) {
        throw new ValidationError("Event dates are required");
      }
      const event: EventRecord = {
        id: createId("event"),
        tenantId,
        projectId,
        title: input.title.trim(),
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        location: (input.location ?? "").trim(),
        kind: input.kind,
      };
      await repository.insertEvent(event);
      return event;
    },
    async savePage(
      actor: Actor,
      projectId: string,
      input: { id?: string; title: string; slug?: string; doc: unknown; status: "draft" | "published" },
    ) {
      const tenantId = await assertManager(repository, actor, projectId);
      if (input.status !== "draft" && input.status !== "published") {
        throw new ValidationError("Page status must be draft or published");
      }
      const page: PageRecord = {
        id: input.id || createId("page"),
        tenantId,
        projectId,
        title: input.title.trim(),
        slug: requireSlug(input.slug?.trim() || input.title),
        doc: pageDoc(input.doc),
        status: input.status,
      };
      if (!page.title) {
        throw new ValidationError("Page title is required");
      }
      await repository.savePage(page);
      return page;
    },
    async attachNeed(actor: Actor, projectId: string, input: { pageId: string; needId: string }) {
      const tenantId = await assertManager(repository, actor, projectId);
      await repository.attachNeed({
        id: createId("pneed"),
        tenantId,
        projectId,
        pageId: input.pageId,
        needId: input.needId,
      });
    },
    async publicContent(projectId: string, access: "listed" | { token: string }) {
      const [pages, links, events, assets] = await Promise.all([
        repository.publicPages(projectId, access),
        repository.publicLinks(projectId, access),
        repository.publicEvents(projectId, access),
        repository.publicAssets(projectId, access),
      ]);
      return {
        pages: pages.filter((page) => page.status === "published"),
        links: links.filter((link) => !link.proposalId),
        events,
        assets: assets.filter((asset) => !asset.proposalId),
        pageNeeds: await repository.publicPageNeeds(projectId, access),
      };
    },
  };
}

export type ContentService = ReturnType<typeof createContentService>;
