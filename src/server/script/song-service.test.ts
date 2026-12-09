import type { Actor } from "@/server/auth/actor";
import type { LabRole } from "@/lib/lab-project";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { createScriptGate } from "@/server/script/access";
import { createSongService, type Song, type SongContent, type SongRepository } from "@/server/script/song-service";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

const owner: Actor = { method: "session", userId: "user_owner", tenantId: PLATFORM_TENANT_ID, email: "owner@example.com" };
const producer: Actor = { method: "api-key", userId: null, tenantId: "tenant_school", email: null };

function service() {
  const songs: Song[] = [];
  const contents: SongContent[] = [
    { id: "content_lyric", projectId: "proj_a", sceneId: "scene_open", kind: "song", songId: null },
    { id: "content_other", projectId: "proj_a", sceneId: "scene_open", kind: "song", songId: null },
    { id: "content_dialog", projectId: "proj_a", sceneId: "scene_open", kind: "dialog", songId: null },
    { id: "content_late", projectId: "proj_a", sceneId: "scene_late", kind: "song", songId: null },
  ];
  const scenes = [
    { id: "scene_open", projectId: "proj_a", title: "Opening", position: 0, actId: "act_1" },
    { id: "scene_late", projectId: "proj_a", title: "Finale", position: 1, actId: "act_1" },
    { id: "scene_other", projectId: "proj_b", title: "Elsewhere", position: 0, actId: "act_b" },
  ];
  const repository: SongRepository = {
    async catalog(projectId) {
      return {
        songs: songs.filter((song) => song.projectId === projectId),
        scenes: scenes.filter((scene) => scene.projectId === projectId),
        acts: [{ id: "act_1", projectId, title: "Act I", position: 0 }],
        characters: [],
        ensembles: [],
        singers: [],
      };
    },
    async song(id) {
      return songs.find((song) => song.id === id) ?? null;
    },
    async scene(id) {
      return scenes.find((scene) => scene.id === id) ?? null;
    },
    async create(song) {
      songs.push(song);
    },
    async update(song) {
      const index = songs.findIndex((row) => row.id === song.id);
      if (index >= 0) songs[index] = song;
    },
    async remove(id) {
      const index = songs.findIndex((song) => song.id === id);
      if (index >= 0) songs.splice(index, 1);
    },
    async content(id) {
      return contents.find((row) => row.id === id) ?? null;
    },
    async contentsForSong(songId) {
      return contents.filter((row) => row.songId === songId);
    },
    async link(contentId, songId) {
      if (songId) {
        for (const row of contents) {
          if (row.songId === songId && row.id !== contentId) row.songId = null;
        }
      }
      const row = contents.find((item) => item.id === contentId);
      if (row) row.songId = songId;
    },
    async replaceSingers() {},
    async characterIds() {
      return ["char_ada"];
    },
    async ensembleIds() {
      return ["ens_town"];
    },
    async scenesCitingCharacter() {
      return [];
    },
    async scenesCitingEnsemble() {
      return [];
    },
  };
  const roles = new Map<string, Array<{ projectId: string; role: LabRole }>>([["user_owner", [{ projectId: "proj_a", role: "owner" }]]]);
  const gate = createScriptGate(
    {
      async project(id) {
        return id === "proj_a" || id === "proj_b" ? { id } : null;
      },
      async rolesForUser(userId) {
        return roles.get(userId) ?? [];
      },
    },
    async () => {
      throw new TenantScopeError("staff required");
    },
  );
  return { songs: createSongService(repository, gate), rows: songs, contents };
}

describe("songs", () => {
  it("rejects a scene from another project and leaves no song", async () => {
    const { songs, rows } = service();
    await expect(songs.create(owner, "proj_a", { sceneId: "scene_other", title: "Stolen" })).rejects.toBeInstanceOf(ValidationError);
    expect(rows).toEqual([]);
  });

  it("refuses a move into another project", async () => {
    const { songs, rows } = service();
    const created = await songs.create(owner, "proj_a", { sceneId: "scene_open", title: "Harbor" });
    await expect(songs.move(owner, "proj_a", created!.id, "scene_other")).rejects.toThrow(/not in this project/);
    expect(rows[0]?.sceneId).toBe("scene_open");
  });

  it("keeps a single content pointer when a second lyric links", async () => {
    const { songs, contents } = service();
    const created = await songs.create(owner, "proj_a", { sceneId: "scene_open", title: "Harbor" });
    await songs.linkContent(owner, "proj_a", "content_lyric", created!.id);
    await songs.linkContent(owner, "proj_a", "content_other", created!.id);
    const pointing = contents.filter((row) => row.songId === created!.id);
    expect(pointing).toEqual([expect.objectContaining({ id: "content_other" })]);
  });

  it("rejects a dialog link and a song from another scene", async () => {
    const { songs } = service();
    const created = await songs.create(owner, "proj_a", { sceneId: "scene_open", title: "Harbor" });
    await expect(songs.linkContent(owner, "proj_a", "content_dialog", created!.id)).rejects.toThrow(/song lyric/);
    const finale = await songs.create(owner, "proj_a", { sceneId: "scene_late", title: "Finale" });
    await expect(songs.linkContent(owner, "proj_a", "content_lyric", finale!.id)).rejects.toThrow(/another scene/);
  });

  it("refuses to delete a song a lyric still points at", async () => {
    const { songs, rows } = service();
    const created = await songs.create(owner, "proj_a", { sceneId: "scene_open", title: "Harbor" });
    await songs.linkContent(owner, "proj_a", "content_lyric", created!.id);
    await expect(songs.remove(owner, "proj_a", created!.id)).rejects.toThrow(/Unlink the lyric/);
    expect(rows).toHaveLength(1);
  });

  it("returns nothing to a producer", async () => {
    const { songs } = service();
    expect(await songs.list(producer, "proj_a")).toBeNull();
  });
});
