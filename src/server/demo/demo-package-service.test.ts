import type { Actor } from "@/server/auth/actor";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { createDemoPackageService, type DemoFile, type DemoRepository, type DemoSnapshot } from "@/server/demo/demo-package-service";
import { demoAssetPath } from "@/server/files/lab-asset-path";
import { createScriptGate } from "@/server/script/access";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

function world() {
  const state: DemoSnapshot & { removed: string[] } = {
    project: { id: "proj_a", workflowPhase: "demo_creation", catalogStatus: "in_development" },
    songs: [{ id: "song_1", title: "Verse" }],
    needs: [{ category: "design", providerUserId: "user_design" }],
    files: [],
    package: null,
    removed: [],
  };
  const roles = new Map<string, Array<{ projectId: string; role: "owner" | "project_manager" | "collaborator" | "service_provider" }>>([
    ["user_owner", [{ projectId: "proj_a", role: "owner" }]],
    ["user_pm", [{ projectId: "proj_a", role: "project_manager" }]],
    ["user_collab", [{ projectId: "proj_a", role: "collaborator" }]],
    ["user_design", [{ projectId: "proj_a", role: "service_provider" }]],
  ]);
  const repository: DemoRepository = {
    async read() {
      return {
        project: state.project,
        songs: state.songs,
        needs: state.needs,
        files: state.files,
        package: state.package,
      };
    },
    async saveFile(file, clearAcceptance) {
      const previous = state.files.find((item) => item.slot === file.slot && item.songId === file.songId && file.slot !== "notation");
      state.files = state.files.filter((item) => item !== previous);
      state.files.push(file);
      if (clearAcceptance && state.package) {
        state.package = { ...state.package, ownerAccepted: false, pmAccepted: false };
      }
      return previous ? previous.pathname : null;
    },
    async writeFlags(_projectId, next) {
      state.package = {
        id: state.package?.id ?? "demo_1",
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
  const service = createDemoPackageService(repository, gate, async (userId) => roles.get(userId) ?? [], async (pathname) => {
    state.removed.push(pathname);
  });
  const actor = (userId: string): Actor => ({ tenantId: PLATFORM_TENANT_ID, userId, email: null, method: "session" });
  return { service, state, actor };
}

function file(slot: DemoFile["slot"], songId: string | null, authorship: DemoFile["authorship"], contentType: string): Parameters<ReturnType<typeof world>["service"]["putSlot"]>[2] {
  return {
    slot,
    songId,
    authorship,
    pathname: demoAssetPath("proj_a", `asset_${slot}`),
    label: slot,
    contentType,
    size: 4,
  };
}

describe("demo package", () => {
  it("rejects a melody sheet that is not a PDF and a provider on a design need", async () => {
    const { service, actor } = world();
    await expect(service.putSlot(actor("user_owner"), "proj_a", file("melody_sheet", "song_1", "human", "audio/midi"))).rejects.toBeInstanceOf(ValidationError);
    await expect(service.putSlot(actor("user_design"), "proj_a", file("melody_sheet", "song_1", "human", "application/pdf"))).rejects.toBeInstanceOf(TenantScopeError);
  });

  it("keeps the phase in demo creation after one acceptance and moves it only when nothing is missing", async () => {
    const { service, state, actor } = world();
    await service.putSlot(actor("user_owner"), "proj_a", file("book", null, "human", "application/pdf"));
    await service.putSlot(actor("user_pm"), "proj_a", file("melody_sheet", "song_1", "human", "application/pdf"));
    await service.putSlot(actor("user_pm"), "proj_a", file("demo_audio", "song_1", "ai_demo", "audio/mpeg"));
    await service.putSlot(actor("user_pm"), "proj_a", file("backing_track", "song_1", "human", "audio/mpeg"));
    await service.accept(actor("user_owner"), "proj_a");
    expect(state.project?.workflowPhase).toBe("demo_creation");
    expect(state.package?.ownerAccepted).toBe(true);
    expect(state.package?.pmAccepted).toBe(false);
    const opened = await service.accept(actor("user_pm"), "proj_a");
    expect(state.project?.workflowPhase).toBe("demo_vetting");
    expect(state.project?.catalogStatus).toBe("being_vetted");
    expect(opened?.workflowPhase).toBe("demo_vetting");
  });

  it("refuses the second acceptance while a required slot is empty", async () => {
    const { service, state, actor } = world();
    await service.accept(actor("user_owner"), "proj_a");
    await expect(service.accept(actor("user_pm"), "proj_a")).rejects.toBeInstanceOf(ValidationError);
    expect(state.project?.workflowPhase).toBe("demo_creation");
    expect(state.package?.pmAccepted).toBe(false);
  });

  it("clears both acceptances when a required file is replaced", async () => {
    const { service, state, actor } = world();
    await service.putSlot(actor("user_owner"), "proj_a", file("book", null, "human", "application/pdf"));
    await service.putSlot(actor("user_owner"), "proj_a", file("melody_sheet", "song_1", "human", "application/pdf"));
    await service.putSlot(actor("user_owner"), "proj_a", file("demo_audio", "song_1", "human", "audio/mpeg"));
    await service.putSlot(actor("user_owner"), "proj_a", file("backing_track", "song_1", "human", "audio/mpeg"));
    await service.accept(actor("user_owner"), "proj_a");
    await service.accept(actor("user_pm"), "proj_a");
    state.project = { id: "proj_a", workflowPhase: "demo_creation", catalogStatus: "in_development" };
    const replacement = file("book", null, "human", "application/pdf");
    replacement.pathname = demoAssetPath("proj_a", "asset_book_2");
    await service.putSlot(actor("user_owner"), "proj_a", replacement);
    expect(state.package?.ownerAccepted).toBe(false);
    expect(state.package?.pmAccepted).toBe(false);
    expect(state.files.filter((item) => item.slot === "book")).toHaveLength(1);
    expect(state.removed).toEqual([demoAssetPath("proj_a", "asset_book")]);
  });
});
