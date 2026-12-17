import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { Actor } from "@/server/auth/actor";
import { toolResult } from "@/server/mcp/tool-result";
import type { ServiceDeps } from "@/server/service-deps";
import { materialFields, pitchTextFields } from "@/server/pitches/schemas";

export function registerPitchTools(server: McpServer, actor: Actor, { pitches, ratings, decisions }: ServiceDeps) {
  server.registerTool(
    "pitch_create",
    {
      title: "Create a pitch",
      description: "Create a draft pitch for the signed-in platform member. Does not accept a tenant id.",
      inputSchema: z.object({ title: z.string() }),
    },
    async ({ title }) => {
      const pitch = await pitches.create(actor, { title });
      return toolResult({ pitch });
    },
  );

  server.registerTool(
    "pitch_update",
    {
      title: "Update a pitch",
      description: "Update the title and text of a pitch the caller may edit. Does not accept a tenant id.",
      inputSchema: z.object({
        id: z.string(),
        ...pitchTextFields,
      }),
    },
    async ({ id, ...input }) => {
      const pitch = await pitches.update(actor, id, input);
      return toolResult({ pitch });
    },
  );

  server.registerTool(
    "pitch_add_material",
    {
      title: "Add pitch material",
      description: "Attach material to a pitch. Does not accept a tenant id.",
      inputSchema: z.object({
        id: z.string(),
        ...materialFields,
      }),
    },
    async ({ id, ...input }) => {
      const pitch = await pitches.addMaterial(actor, id, input);
      return toolResult({ pitch });
    },
  );

  server.registerTool(
    "pitch_publish",
    {
      title: "Publish a pitch",
      description: "Publish a pitch the caller may edit. Does not accept a tenant id.",
      inputSchema: z.object({ id: z.string() }),
    },
    async ({ id }) => {
      const pitch = await pitches.publish(actor, id);
      return toolResult({ pitch });
    },
  );

  server.registerTool(
    "pitch_list_mine",
    {
      title: "List my pitches",
      description: "List the caller's pitches, or every pitch when the caller is platform staff. Does not accept a tenant id.",
      inputSchema: z.object({}),
    },
    async () => {
      const rows = await pitches.list(actor);
      return toolResult({ pitches: rows });
    },
  );

  server.registerTool(
    "pitch_rate",
    {
      title: "Rate a pitch",
      description: "Set the signed-in member's score for a published pitch. Takes a pitch id and a score. Does not accept a tenant id.",
      inputSchema: z.object({ pitchId: z.string(), score: z.number() }),
    },
    async ({ pitchId, score }) => {
      const summary = await ratings.rate(actor, pitchId, score);
      return toolResult({ summary });
    },
  );

  server.registerTool(
    "pitch_rating_summary",
    {
      title: "Pitch rating summary",
      description: "Read the public rating count and average for a pitch. Does not accept a tenant id.",
      inputSchema: z.object({ pitchId: z.string() }),
    },
    async ({ pitchId }) => {
      const summary = await ratings.summary(pitchId, actor.userId);
      return toolResult({ summary });
    },
  );

  server.registerTool(
    "staff_pitch_queue",
    {
      title: "Staff pitch queue",
      description: "List published pitches with their public rating summary and current staff decision. Does not accept a tenant id.",
      inputSchema: z.object({}),
    },
    async () => {
      const queue = await decisions.listQueue(actor);
      return toolResult({ pitches: queue });
    },
  );

  server.registerTool(
    "staff_pitch_decide",
    {
      title: "Decide a pitch",
      description: "Record a staff score, terms mark, and greenlight or rejection for a published pitch. Does not accept a tenant id.",
      inputSchema: z.object({
        pitchId: z.string(),
        score: z.number(),
        decision: z.enum(["greenlit", "rejected"]),
        tosCompliant: z.boolean(),
        comment: z.string().optional(),
      }),
    },
    async ({ pitchId, score, decision, tosCompliant, comment }) => {
      const pitch = await decisions.save(actor, pitchId, { score, decision, tosCompliant, comment });
      return toolResult({ pitch });
    },
  );
}
