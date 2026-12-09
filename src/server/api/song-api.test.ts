import { createApi } from "@/server/api/create-api";
import type { Actor } from "@/server/auth/actor";
import type { LabRole } from "@/lib/lab-project";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { createScriptGate } from "@/server/script/access";
import { createSongService, type Song, type SongContent, type SongRepository } from "@/server/script/song-service";
import { TenantScopeError } from "@/server/tenancy/errors";

function api() {
  const songs: Song[] = [
    { id: "song_harbor", projectId: "proj_a", sceneId: "scene_open", title: "Harbor", description: "" },
    { id: "song_finale", projectId: "proj_a", sceneId: "scene_late", title: "Finale", description: "" },
  ];
  const contents: SongContent[] = [
    { id: "content_dialog", projectId: "proj_a", sceneId: "scene_open", kind: "dialog", songId: null },
    { id: "content_one", projectId: "proj_a", sceneId: "scene_open", kind: "song", songId: null },
    { id: "content_two", projectId: "proj_a", sceneId: "scene_open", kind: "song", songId: null },
  ];
  const repository = {
    async song(id: string) {
      return songs.find((song) => song.id === id) ?? null;
    },
    async content(id: string) {
      return contents.find((row) => row.id === id) ?? null;
    },
    async contentsForSong(songId: string) {
      return contents.filter((row) => row.songId === songId);
    },
    async link(contentId: string, songId: string | null) {
      if (songId) {
        for (const row of contents) {
          if (row.songId === songId && row.id !== contentId) row.songId = null;
        }
      }
      const row = contents.find((item) => item.id === contentId);
      if (row) row.songId = songId;
    },
  } as unknown as SongRepository;
  const roles = new Map<string, Array<{ projectId: string; role: LabRole }>>([["user_owner", [{ projectId: "proj_a", role: "owner" }]]]);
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
  const actors = new Map<string, Actor>([
    ["wak_owner", { tenantId: PLATFORM_TENANT_ID, userId: "user_owner", email: "owner@example.com", method: "session" }],
  ]);
  return {
    contents,
    app: createApi({
      authenticate: async (request) => actors.get(request.headers.get("x-api-key") ?? "") ?? null,
      notes: { list: async () => [] } as never,
      projects: { list: async () => [] } as never,
      casting: { listNeeds: async () => [] } as never,
      platform: { me: async () => ({ role: null, tenantKind: "producer" }) } as never,
      pitches: { listPublished: async () => [] } as never,
      ratings: { summary: async () => { throw new Error("unused"); } } as never,
      decisions: { listQueue: async () => [] } as never,
      labProjects: { list: async () => [] } as never,
      credits: { list: async () => [] } as never,
      company: { listCharacters: async () => [] } as never,
      script: { tree: async () => null } as never,
      songs: createSongService(repository, gate),
      labNotes: { listNotes: async () => null } as never,
      labAssets: { listAssets: async () => null } as never,
      versions: { listVersions: async () => null } as never,
      plans: { getPlan: async () => null } as never,
      campaigns: { getCampaign: async () => null } as never,
      demos: { status: async () => null } as never,
      vetting: { status: async () => null } as never,
      betas: { status: async () => null } as never,
      catalogs: { listCatalog: async () => [] } as never,
      licenses: { accept: async () => null } as never,
      deliveries: { readScene: async () => null } as never,
      people: { list: async () => null } as never,
      auditions: { publish: async () => null } as never,
      schedule: { list: async () => null } as never,
      announcements: { send: async () => null } as never,
      chat: { listChannels: async () => null } as never,
      tickets: { createOffer: async () => null } as never,
    }),
  };
}

function post(app: ReturnType<typeof api>["app"], path: string, body: unknown) {
  return app.request(`http://localhost/api/v1${path}`, {
    method: "POST",
    headers: { "x-api-key": "wak_owner", "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("song API", () => {
  it("rejects a dialog link and a song from another scene", async () => {
    const { app } = api();
    const dialog = await post(app, "/lab-projects/proj_a/contents/content_dialog/song", { songId: "song_harbor" });
    expect(dialog.status).toBe(400);
    const otherScene = await post(app, "/lab-projects/proj_a/contents/content_one/song", { songId: "song_finale" });
    expect(otherScene.status).toBe(400);
  });

  it("moves the pointer so one lyric points at the song", async () => {
    const { app, contents } = api();
    expect((await post(app, "/lab-projects/proj_a/contents/content_one/song", { songId: "song_harbor" })).status).toBe(200);
    expect((await post(app, "/lab-projects/proj_a/contents/content_two/song", { songId: "song_harbor" })).status).toBe(200);
    expect(contents.filter((row) => row.songId === "song_harbor").map((row) => row.id)).toEqual(["content_two"]);
  });
});
