import type { Actor } from "@/server/auth/actor";
import { createBetaPackageService, type BetaFile, type BetaRepository, type BetaSnapshot } from "@/server/beta/beta-package-service";
import { betaAssetPath } from "@/server/files/lab-asset-path";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { createScriptGate } from "@/server/script/access";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

function world() {
  const state: BetaSnapshot & { removed: string[]; known: Map<string, string> } = {
    project: { id: "proj_a", workflowPhase: "beta_prep", catalogStatus: "in_development", publicAvailable: false },
    songs: [{ id: "song_1", title: "Verse" }],
    needs: [
      { category: "design", providerUserId: "user_design" },
      { category: "music", providerUserId: "user_music" },
      { category: "writing", providerUserId: "user_writing" },
    ],
    files: [],
    package: null,
    removed: [],
    known: new Map(),
  };
  const roles = new Map<string, Array<{ projectId: string; role: "owner" | "project_manager" | "collaborator" | "service_provider" }>>([
    ["user_owner", [{ projectId: "proj_a", role: "owner" }]],
    ["user_pm", [{ projectId: "proj_a", role: "project_manager" }]],
    ["user_collab", [{ projectId: "proj_a", role: "collaborator" }]],
    ["user_design", [{ projectId: "proj_a", role: "service_provider" }]],
    ["user_music", [{ projectId: "proj_a", role: "service_provider" }]],
    ["user_writing", [{ projectId: "proj_a", role: "service_provider" }]],
  ]);
  const repository: BetaRepository = {
    async read() {
      return {
        project: state.project,
        songs: state.songs,
        needs: state.needs,
        files: state.files,
        package: state.package,
      };
    },
    async authorshipFor(pathname) {
      return state.known.get(pathname) ?? null;
    },
    async saveFile(file, clearAcceptance) {
      const unique = file.slot !== "arrangement_notation" && file.slot !== "protected";
      const previous = unique ? state.files.find((item) => item.slot === file.slot && item.songId === file.songId) : undefined;
      if (previous) {
        state.files = state.files.filter((item) => item !== previous);
      }
      state.files.push(file);
      state.known.set(file.pathname, file.authorship);
      if (clearAcceptance && state.package) {
        state.package = { ...state.package, ownerAccepted: false, pmAccepted: false };
      }
      return previous ? previous.pathname : null;
    },
    async writeFlags(_projectId, next) {
      state.package = {
        id: state.package?.id ?? "beta_1",
        projectId: "proj_a",
        ownerAccepted: next.ownerAccepted,
        pmAccepted: next.pmAccepted,
      };
      if (state.project) {
        state.project = { ...state.project, workflowPhase: next.workflowPhase, catalogStatus: next.catalogStatus };
      }
    },
  };
  const gate = createScriptGate(
    {
      async project(id) {
        return id === "proj_a" ? { id } : null;
      },
      async rolesForUser(userId) {
        return roles.get(userId) ?? [];
      },
    },
    async () => {
      throw new TenantScopeError("staff required");
    },
  );
  const service = createBetaPackageService(repository, gate, async (userId) => roles.get(userId) ?? [], async (pathname) => {
    state.removed.push(pathname);
  });
  const actor = (userId: string): Actor => ({ tenantId: PLATFORM_TENANT_ID, userId, email: null, method: "session" });
  return { service, state, actor };
}

function file(
  slot: BetaFile["slot"],
  songId: string | null,
  authorship: string,
  contentType: string,
  tags: string[] = [],
): Parameters<ReturnType<typeof world>["service"]["putSlot"]>[2] {
  return {
    slot,
    songId,
    authorship,
    pathname: betaAssetPath("proj_a", `asset_${slot}${songId ? `_${songId}` : ""}`),
    label: slot,
    tags,
    contentType,
    size: 4,
  };
}

async function fill(service: ReturnType<typeof world>["service"], actor: Actor) {
  await service.putSlot(actor, "proj_a", file("beta_book", null, "human", "application/pdf"));
  await service.putSlot(actor, "proj_a", file("arrangement", "song_1", "human", "application/pdf"));
  await service.putSlot(actor, "proj_a", file("rehearsal_score", "song_1", "human", "application/pdf"));
  await service.putSlot(actor, "proj_a", file("example_track", "song_1", "human", "audio/mpeg"));
  await service.putSlot(actor, "proj_a", file("beta_backing_track", "song_1", "human", "audio/mpeg"));
}

describe("beta package", () => {
  it("rejects an AI demo pathname and a design provider uploading an arrangement", async () => {
    const { service, state, actor } = world();
    const reused = file("example_track", "song_1", "human", "audio/mpeg");
    state.known.set(reused.pathname ?? "", "ai_demo");
    await expect(service.putSlot(actor("user_owner"), "proj_a", reused)).rejects.toBeInstanceOf(ValidationError);
    await expect(service.putSlot(actor("user_design"), "proj_a", file("arrangement", "song_1", "human", "application/pdf"))).rejects.toBeInstanceOf(
      TenantScopeError,
    );
    expect(state.files).toHaveLength(0);
  });

  it("lets design upload the book and protected files, music upload a song slot, and writing upload the book", async () => {
    const { service, actor } = world();
    await expect(service.putSlot(actor("user_design"), "proj_a", file("beta_book", null, "human", "application/pdf"))).resolves.toMatchObject({
      slot: "beta_book",
    });
    await expect(
      service.putSlot(actor("user_design"), "proj_a", file("protected", null, "human", "image/png", ["branding"])),
    ).resolves.toMatchObject({ slot: "protected" });
    await expect(service.putSlot(actor("user_writing"), "proj_a", file("arrangement", "song_1", "human", "application/pdf"))).rejects.toBeInstanceOf(
      TenantScopeError,
    );
    await expect(service.putSlot(actor("user_music"), "proj_a", file("arrangement", "song_1", "human", "application/pdf"))).resolves.toMatchObject({
      slot: "arrangement",
    });
  });

  it("keeps the phase in beta prep after one acceptance and moves it when nothing is missing", async () => {
    const { service, state, actor } = world();
    await fill(service, actor("user_owner"));
    await service.accept(actor("user_owner"), "proj_a");
    expect(state.project?.workflowPhase).toBe("beta_prep");
    expect(state.package?.ownerAccepted).toBe(true);
    expect(state.package?.pmAccepted).toBe(false);
    const opened = await service.accept(actor("user_pm"), "proj_a");
    expect(state.project?.workflowPhase).toBe("beta_production");
    expect(state.project?.catalogStatus).toBe("beta");
    expect(state.project?.publicAvailable).toBe(false);
    expect(opened?.publicAvailable).toBe(false);
  });

  it("refuses the second acceptance while a required slot is empty", async () => {
    const { service, state, actor } = world();
    await service.accept(actor("user_owner"), "proj_a");
    await expect(service.accept(actor("user_pm"), "proj_a")).rejects.toBeInstanceOf(ValidationError);
    expect(state.project?.workflowPhase).toBe("beta_prep");
    expect(state.package?.pmAccepted).toBe(false);
  });

  it("returns nothing when the project is outside the caller's scope", async () => {
    const { service, actor } = world();
    const outsider = { ...actor("user_owner"), tenantId: "tenant_producer", userId: "user_outsider" };
    await expect(service.status(outsider, "proj_a")).resolves.toBeNull();
  });
});
