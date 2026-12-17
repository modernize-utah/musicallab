import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { Actor } from "@/server/auth/actor";
import { toolResult } from "@/server/mcp/tool-result";
import { creditFields, namedRowFields } from "@/server/script/schemas";
import type { ServiceDeps } from "@/server/service-deps";

export function registerScriptTools(
  server: McpServer,
  actor: Actor,
  { credits, company, script, songs, labNotes, labAssets, versions }: ServiceDeps,
) {
  server.registerTool(
    "lab_credit_list",
    {
      title: "List lab credits",
      description: "List the credits on a lab project. Does not accept a tenant id.",
      inputSchema: z.object({ projectId: z.string() }),
    },
    async ({ projectId }) => {
      const rows = await credits.list(actor, projectId);
      return toolResult({ credits: rows });
    },
  );

  server.registerTool(
    "lab_credit_create",
    {
      title: "Add a lab credit",
      description: "Record who created the book, lyrics, music, or arrangement. Does not accept a tenant id.",
      inputSchema: z.object({ projectId: z.string(), ...creditFields }),
    },
    async ({ projectId, ...input }) => {
      const credit = await credits.create(actor, projectId, input);
      return toolResult({ credit });
    },
  );

  server.registerTool(
    "lab_character_list",
    {
      title: "List characters",
      description: "List the characters on a lab project. Does not accept a tenant id.",
      inputSchema: z.object({ projectId: z.string() }),
    },
    async ({ projectId }) => {
      const characters = await company.listCharacters(actor, projectId);
      return toolResult({ characters });
    },
  );

  server.registerTool(
    "lab_character_create",
    {
      title: "Add a character",
      description: "Add a character to a lab project. Does not accept a tenant id.",
      inputSchema: z.object({ projectId: z.string(), ...namedRowFields }),
    },
    async ({ projectId, name, description }) => {
      const character = await company.createCharacter(actor, projectId, { name, description });
      return toolResult({ character });
    },
  );

  server.registerTool(
    "lab_ensemble_create",
    {
      title: "Add an ensemble",
      description: "Add an ensemble to a lab project. Does not accept a tenant id.",
      inputSchema: z.object({ projectId: z.string(), ...namedRowFields }),
    },
    async ({ projectId, name, description }) => {
      const ensemble = await company.createEnsemble(actor, projectId, { name, description });
      return toolResult({ ensemble });
    },
  );

  server.registerTool(
    "lab_location_create",
    {
      title: "Add a location",
      description: "Add a location to a lab project. Does not accept a tenant id.",
      inputSchema: z.object({ projectId: z.string(), ...namedRowFields }),
    },
    async ({ projectId, name, description }) => {
      const location = await company.createLocation(actor, projectId, { name, description });
      return toolResult({ location });
    },
  );

  server.registerTool(
    "lab_act_create",
    {
      title: "Create an act",
      description: "Add an act to a lab project the caller can write. Does not accept a tenant id.",
      inputSchema: z.object({ projectId: z.string(), title: z.string() }),
    },
    async ({ projectId, title }) => {
      const act = await script.createAct(actor, projectId, { title });
      return toolResult({ act });
    },
  );

  server.registerTool(
    "lab_scene_create",
    {
      title: "Create a scene",
      description: "Add a scene to an act in a lab project the caller can write. Does not accept a tenant id.",
      inputSchema: z.object({ projectId: z.string(), actId: z.string(), title: z.string() }),
    },
    async ({ projectId, actId, title }) => {
      const scene = await script.createScene(actor, projectId, actId, { title });
      return toolResult({ scene });
    },
  );

  server.registerTool(
    "lab_content_create",
    {
      title: "Create a script line",
      description: "Add dialog or a song lyric to a scene. Speaker names are tokens. Does not accept a tenant id.",
      inputSchema: z.object({
        projectId: z.string(),
        sceneId: z.string(),
        kind: z.enum(["dialog", "song"]),
        body: z.string(),
        position: z.number().optional(),
      }),
    },
    async ({ projectId, sceneId, kind, body, position }) => {
      const content = await script.createContent(actor, projectId, sceneId, { kind, body, position });
      return toolResult({ content });
    },
  );

  server.registerTool(
    "lab_scene_render",
    {
      title: "Render a scene",
      description: "Read a scene with speaker tokens replaced by current names. Does not accept a tenant id.",
      inputSchema: z.object({ projectId: z.string(), sceneId: z.string() }),
    },
    async ({ projectId, sceneId }) => {
      const rendered = await script.renderScene(actor, projectId, sceneId);
      return toolResult({ rendered });
    },
  );

  server.registerTool(
    "lab_song_create",
    {
      title: "Create a song",
      description: "Add a song to a scene in a lab project the caller can write. Does not accept a tenant id.",
      inputSchema: z.object({
        projectId: z.string(),
        sceneId: z.string(),
        title: z.string(),
        description: z.string().optional(),
      }),
    },
    async ({ projectId, sceneId, title, description }) => {
      const song = await songs.create(actor, projectId, { sceneId, title, description });
      return toolResult({ song });
    },
  );

  server.registerTool(
    "lab_song_list",
    {
      title: "List songs",
      description: "List a lab project's songs in act, scene, and title order. Does not accept a tenant id.",
      inputSchema: z.object({ projectId: z.string() }),
    },
    async ({ projectId }) => {
      const list = await songs.list(actor, projectId);
      return toolResult({ songs: list });
    },
  );

  server.registerTool(
    "lab_song_link_content",
    {
      title: "Link a lyric to a song",
      description: "Point one song-lyric line at a song in the same scene, or clear the link. Does not accept a tenant id.",
      inputSchema: z.object({ projectId: z.string(), contentId: z.string(), songId: z.string().nullable() }),
    },
    async ({ projectId, contentId, songId }) => {
      const content = await songs.linkContent(actor, projectId, contentId, songId);
      return toolResult({ content });
    },
  );

  server.registerTool(
    "lab_note_create",
    {
      title: "Create a production note",
      description: "Attach a director note to an act, scene, line, character, ensemble, or song. Does not accept a tenant id.",
      inputSchema: z.object({
        projectId: z.string(),
        targetType: z.enum(["act", "scene", "content", "character", "ensemble", "song"]),
        targetId: z.string(),
        body: z.string(),
      }),
    },
    async ({ projectId, targetType, targetId, body }) => {
      const note = await labNotes.createNote(actor, projectId, { targetType, targetId, body });
      return toolResult({ note });
    },
  );

  server.registerTool(
    "lab_note_list",
    {
      title: "List production notes",
      description: "List director notes for a lab project, optionally for one target. Does not accept a tenant id.",
      inputSchema: z.object({
        projectId: z.string(),
        targetType: z.string().optional(),
        targetId: z.string().optional(),
      }),
    },
    async ({ projectId, targetType, targetId }) => {
      const noteList = await labNotes.listNotes(actor, projectId, { targetType, targetId });
      return toolResult({ noteList });
    },
  );

  server.registerTool(
    "lab_asset_list",
    {
      title: "List project assets",
      description: "List private files uploaded to a lab project. Does not accept a tenant id.",
      inputSchema: z.object({ projectId: z.string() }),
    },
    async ({ projectId }) => {
      const assetList = await labAssets.listAssets(actor, projectId);
      return toolResult({ assetList });
    },
  );

  server.registerTool(
    "lab_asset_create",
    {
      title: "Record a project asset",
      description: "Record a file that was already stored under the project's private blob prefix. Authorship must be human. Does not accept a tenant id.",
      inputSchema: z.object({
        projectId: z.string(),
        label: z.string(),
        tags: z.array(z.string()).default([]),
        pathname: z.string(),
        contentType: z.string().default("application/octet-stream"),
        size: z.number().default(0),
        authorship: z.literal("human"),
      }),
    },
    async ({ projectId, label, tags, pathname, contentType, size, authorship }) => {
      const asset = await labAssets.createAsset(actor, projectId, { label, tags, pathname, contentType, size, authorship });
      return toolResult({ asset });
    },
  );

  server.registerTool(
    "lab_project_snapshot",
    {
      title: "Snapshot a lab project",
      description: "Freeze the working script, songs, notes, and asset metadata as the next project version. Does not accept a tenant id.",
      inputSchema: z.object({ projectId: z.string(), label: z.string().optional() }),
    },
    async ({ projectId, label }) => {
      const version = await versions.snapshot(actor, projectId, { label });
      return toolResult({ version });
    },
  );

  server.registerTool(
    "lab_project_list_versions",
    {
      title: "List project versions",
      description: "List frozen versions of a lab project. The working head is not a version number. Does not accept a tenant id.",
      inputSchema: z.object({ projectId: z.string() }),
    },
    async ({ projectId }) => {
      const versionList = await versions.listVersions(actor, projectId);
      return toolResult({ versionList });
    },
  );

  server.registerTool(
    "lab_scene_list_revisions",
    {
      title: "List scene revisions",
      description: "List saved revisions of a scene, including the rendered lines at each save. Does not accept a tenant id.",
      inputSchema: z.object({ projectId: z.string(), sceneId: z.string() }),
    },
    async ({ projectId, sceneId }) => {
      const revisions = await versions.listSceneRevisions(actor, projectId, sceneId);
      return toolResult({ revisions });
    },
  );
}
