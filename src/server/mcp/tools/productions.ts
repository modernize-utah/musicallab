import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { Actor } from "@/server/auth/actor";
import { toolResult } from "@/server/mcp/tool-result";
import { PROGRAM_FONTS } from "@/server/productions/program-service";
import type { ServiceDeps } from "@/server/service-deps";
import { eventFields } from "@/server/productions/schemas";

export function registerProductionTools(
  server: McpServer,
  actor: Actor,
  { licenses, deliveries, people, auditions, schedule, programs }: ServiceDeps,
) {
  server.registerTool(
    "catalog_license_accept",
    {
      title: "Accept catalog terms",
      description: "Accept the terms of a public Beta or Final show and copy the frozen version into the caller's producer company. Takes a slug and company name. Does not accept a tenant id.",
      inputSchema: z.object({ slug: z.string(), companyName: z.string() }),
    },
    async ({ slug, companyName }) => {
      const license = await licenses.accept(actor, { slug, companyName });
      return toolResult({ license });
    },
  );

  server.registerTool(
    "production_get_script",
    {
      title: "Read a licensed script",
      description: "Read the copied script for a license the caller may open. Takes a license id. Does not accept a tenant id.",
      inputSchema: z.object({ licenseId: z.string() }),
    },
    async ({ licenseId }) => {
      const script = await licenses.getProduction(actor, licenseId);
      return toolResult({ script });
    },
  );

  server.registerTool(
    "production_read_scene",
    {
      title: "Read one licensed scene",
      description: "Read one copied scene with interpolated names. Takes a license id and a scene id. Does not accept a tenant id.",
      inputSchema: z.object({ licenseId: z.string(), sceneId: z.string() }),
    },
    async ({ licenseId, sceneId }) => {
      const scene = await deliveries.readScene(actor, licenseId, sceneId);
      return toolResult({ scene });
    },
  );

  server.registerTool(
    "production_order_scripts",
    {
      title: "Order physical scripts",
      description: "Order printed scripts for a licensed production. The price comes from the terms. Does not accept a tenant id.",
      inputSchema: z.object({
        licenseId: z.string(),
        quantity: z.number(),
        recipientName: z.string(),
        address: z.string(),
      }),
    },
    async ({ licenseId, quantity, recipientName, address }) => {
      const order = await deliveries.orderScripts(actor, licenseId, { quantity, recipientName, address });
      return toolResult({ order });
    },
  );

  server.registerTool(
    "production_invite",
    {
      title: "Invite someone to a production",
      description: "Invite a person by email onto a licensed production with the positions they will receive. Does not accept a tenant id.",
      inputSchema: z.object({
        licenseId: z.string(),
        email: z.string(),
        positions: z.array(z.enum(["staff", "cast", "volunteer", "parent", "crew"])),
      }),
    },
    async ({ licenseId, email, positions }) => {
      const invite = await people.invite(actor, licenseId, { email, positions });
      return toolResult({ invite });
    },
  );

  server.registerTool(
    "production_link_guardian",
    {
      title: "Link a guardian",
      description: "Link a parent or guardian to a youth on a licensed production. Does not accept a tenant id.",
      inputSchema: z.object({
        licenseId: z.string(),
        fromUserId: z.string(),
        toUserId: z.string(),
        kind: z.enum(["parent", "guardian"]).default("guardian"),
      }),
    },
    async ({ licenseId, fromUserId, toUserId, kind }) => {
      const relationship = await people.link(actor, licenseId, { kind, fromUserId, toUserId });
      return toolResult({ relationship });
    },
  );

  server.registerTool(
    "performer_profile_update",
    {
      title: "Update a performer profile",
      description: "Update the caller's vocal range, training, and interests. Does not accept a tenant id.",
      inputSchema: z.object({ vocalRange: z.string(), training: z.string(), interests: z.string() }),
    },
    async ({ vocalRange, training, interests }) => {
      await people.updateProfile(actor, { vocalRange, training, interests });
      return toolResult({ vocalRange, training, interests });
    },
  );

  server.registerTool(
    "audition_publish",
    {
      title: "Publish an audition",
      description: "Publish an audition for a licensed production. Does not accept a tenant id.",
      inputSchema: z.object({
        licenseId: z.string(),
        title: z.string(),
        opensAt: z.string(),
        closesAt: z.string(),
        videoAllowed: z.boolean(),
        questions: z.array(z.object({ prompt: z.string(), required: z.boolean() })),
      }),
    },
    async ({ licenseId, title, opensAt, closesAt, videoAllowed, questions }) => {
      const audition = await auditions.publish(actor, licenseId, { title, opensAt, closesAt, videoAllowed, questions });
      return toolResult({ audition });
    },
  );

  server.registerTool(
    "audition_add_note",
    {
      title: "Write an audition note",
      description: "Write a staff note on an application. Does not accept a tenant id.",
      inputSchema: z.object({ applicationId: z.string(), body: z.string() }),
    },
    async ({ applicationId, body }) => {
      const note = await auditions.addNote(actor, applicationId, body);
      return toolResult({ note });
    },
  );

  server.registerTool(
    "cast_place",
    {
      title: "Place a person in a cast",
      description: "Place a person as a character in a cast, as principal or understudy. Does not accept a tenant id.",
      inputSchema: z.object({
        castId: z.string(),
        userId: z.string(),
        characterId: z.string(),
        understudy: z.boolean(),
      }),
    },
    async ({ castId, userId, characterId, understudy }) => {
      const placement = await auditions.place(actor, castId, { userId, characterId, understudy });
      return toolResult({ placement });
    },
  );

  server.registerTool(
    "production_event_create",
    {
      title: "Add a production event",
      description: "Add an event to a licensed production calendar. Does not accept a tenant id.",
      inputSchema: z.object({
        licenseId: z.string(),
        ...eventFields,
      }),
    },
    async ({ licenseId, ...input }) => {
      const event = await schedule.create(actor, licenseId, input);
      return toolResult({ event });
    },
  );

  server.registerTool(
    "production_event_list",
    {
      title: "List production events",
      description: "List events on a licensed production. Does not return the calendar feed token. Does not accept a tenant id.",
      inputSchema: z.object({ licenseId: z.string() }),
    },
    async ({ licenseId }) => {
      const board = await schedule.list(actor, licenseId);
      return toolResult({ events: board?.events ?? null });
    },
  );

  server.registerTool(
    "production_calendar_rotate",
    {
      title: "Rotate the calendar feed",
      description: "Replace the production calendar feed token. Staff or a company admin only. The token is returned once and is not logged. Does not accept a tenant id.",
      inputSchema: z.object({ licenseId: z.string() }),
    },
    async ({ licenseId }) => {
      const feed = await schedule.rotateFeed(actor, licenseId);
      return toolResult({ feed });
    },
  );

  server.registerTool(
    "program_export",
    {
      title: "Download program data",
      description: "Export performances, sponsors, cast, and creators for the caller's production. Does not accept a tenant id.",
      inputSchema: z.object({ licenseId: z.string() }),
    },
    async ({ licenseId }) => {
      const program = await programs.exportData(actor, licenseId);
      return toolResult({ program });
    },
  );

  server.registerTool(
    "program_publish_live",
    {
      title: "Publish a live program",
      description: "Publish the production's live program. Font is serif, sans, or mono. Does not accept a tenant id.",
      inputSchema: z.object({ licenseId: z.string(), accent: z.string().optional(), font: z.enum(PROGRAM_FONTS).optional() }),
    },
    async ({ licenseId, accent, font }) => {
      const program = await programs.saveProgram(actor, licenseId, { mode: "live", accent, font });
      return toolResult({ program });
    },
  );
}
