import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { Actor } from "@/server/auth/actor";
import { toolResult } from "@/server/mcp/tool-result";
import { CHANGE_MARKS } from "@/server/release/release-service";
import type { ServiceDeps } from "@/server/service-deps";

export function registerMaterialTools(
  server: McpServer,
  actor: Actor,
  { demos, vetting, betas, catalogs, release }: ServiceDeps,
) {
  server.registerTool(
    "lab_demo_status",
    {
      title: "Read the demo package",
      description: "Read missing demo slots and the owner and project manager checkoffs. Does not accept a tenant id.",
      inputSchema: z.object({ projectId: z.string() }),
    },
    async ({ projectId }) => {
      const demo = await demos.status(actor, projectId);
      return toolResult({ demo });
    },
  );

  server.registerTool(
    "lab_demo_put_slot",
    {
      title: "Record a demo file",
      description: "Record a pathname already stored under the demo prefix. This tool does not upload bytes. Does not accept a tenant id.",
      inputSchema: z.object({
        projectId: z.string(),
        slot: z.string(),
        songId: z.string().nullable().optional(),
        authorship: z.string(),
        pathname: z.string(),
        label: z.string(),
        contentType: z.string().optional(),
        size: z.number().optional(),
      }),
    },
    async ({ projectId, slot, songId, authorship, pathname, label, contentType, size }) => {
      const file = await demos.putSlot(actor, projectId, { slot, songId, authorship, pathname, label, contentType, size });
      return toolResult({ file });
    },
  );

  server.registerTool(
    "lab_demo_accept",
    {
      title: "Check off the demo package",
      description: "Record the caller's acceptance. Both acceptances move the project into demo vetting when every required file is present. Does not accept a tenant id.",
      inputSchema: z.object({ projectId: z.string() }),
    },
    async ({ projectId }) => {
      const demo = await demos.accept(actor, projectId);
      return toolResult({ demo });
    },
  );

  server.registerTool(
    "lab_vetting_set_rule",
    {
      title: "Set a vetting rule",
      description: "Set the review rule for the book or a song on the open vetting round. Does not accept a tenant id.",
      inputSchema: z.object({
        projectId: z.string(),
        targetType: z.string(),
        songId: z.string().nullable().optional(),
        minReviews: z.number(),
        minScore: z.number().nullable().optional(),
        requireComment: z.boolean().optional(),
      }),
    },
    async ({ projectId, targetType, songId, minReviews, minScore, requireComment }) => {
      const vettingStatus = await vetting.setRule(actor, projectId, { targetType, songId, minReviews, minScore, requireComment });
      return toolResult({ vetting: vettingStatus });
    },
  );

  server.registerTool(
    "lab_vetting_review",
    {
      title: "Review a vetting target",
      description: "Leave a score and a comment on the book or a song. The owner cannot review their own project. Does not accept a tenant id.",
      inputSchema: z.object({
        projectId: z.string(),
        targetType: z.string(),
        songId: z.string().nullable().optional(),
        score: z.number().nullable().optional(),
        body: z.string().optional(),
      }),
    },
    async ({ projectId, targetType, songId, score, body }) => {
      const vettingStatus = await vetting.review(actor, projectId, { targetType, songId, score, body });
      return toolResult({ vetting: vettingStatus });
    },
  );

  server.registerTool(
    "lab_vetting_enter_beta_prep",
    {
      title: "Enter beta prep",
      description: "Move the project into beta prep after the owner and project manager have approved every target. Does not accept a tenant id.",
      inputSchema: z.object({ projectId: z.string() }),
    },
    async ({ projectId }) => {
      const vettingStatus = await vetting.enterBetaPrep(actor, projectId);
      return toolResult({ vetting: vettingStatus });
    },
  );

  server.registerTool(
    "lab_beta_status",
    {
      title: "Read the beta package",
      description: "Read missing beta slots and the owner and project manager checkoffs. Does not accept a tenant id.",
      inputSchema: z.object({ projectId: z.string() }),
    },
    async ({ projectId }) => {
      const beta = await betas.status(actor, projectId);
      return toolResult({ beta });
    },
  );

  server.registerTool(
    "lab_beta_put_slot",
    {
      title: "Record a beta file",
      description: "Record a pathname already stored under the beta prefix. This tool does not upload bytes. Authorship must be human. Does not accept a tenant id.",
      inputSchema: z.object({
        projectId: z.string(),
        slot: z.string(),
        songId: z.string().nullable().optional(),
        authorship: z.string(),
        pathname: z.string(),
        label: z.string(),
        tags: z.array(z.string()).optional(),
        contentType: z.string().optional(),
        size: z.number().optional(),
      }),
    },
    async ({ projectId, slot, songId, authorship, pathname, label, tags, contentType, size }) => {
      const file = await betas.putSlot(actor, projectId, { slot, songId, authorship, pathname, label, tags, contentType, size });
      return toolResult({ file });
    },
  );

  server.registerTool(
    "lab_beta_accept",
    {
      title: "Check off the beta package",
      description: "Record the caller's acceptance. Both acceptances move the project into beta production when every required file is present. Does not accept a tenant id.",
      inputSchema: z.object({ projectId: z.string() }),
    },
    async ({ projectId }) => {
      const beta = await betas.accept(actor, projectId);
      return toolResult({ beta });
    },
  );

  server.registerTool(
    "lab_terms_save",
    {
      title: "Save license terms",
      description: "Attach terms to a frozen project version. Beta price is stored as 0 and both confirmations are cleared. Does not accept a tenant id.",
      inputSchema: z.object({
        projectId: z.string(),
        versionId: z.string(),
        kind: z.string(),
        licensePriceCents: z.number().optional(),
        restrictions: z.string().optional(),
        minProductions: z.number().nullable().optional(),
        maxProductions: z.number().nullable().optional(),
      }),
    },
    async ({ projectId, versionId, kind, licensePriceCents, restrictions, minProductions, maxProductions }) => {
      const terms = await catalogs.saveTerms(actor, projectId, versionId, {
        kind,
        licensePriceCents,
        restrictions,
        minProductions,
        maxProductions,
      });
      return toolResult({ terms });
    },
  );

  server.registerTool(
    "lab_catalog_list",
    {
      title: "List the public catalog",
      description: "List Beta and Final shows that are public and have confirmed terms. Does not accept a tenant id.",
      inputSchema: z.object({}),
    },
    async () => {
      const shows = await catalogs.listCatalog();
      return toolResult({ shows });
    },
  );

  server.registerTool(
    "lab_feedback_submit",
    {
      title: "Submit beta feedback",
      description: "Submit the caller's production feedback packet. Does not accept a tenant id.",
      inputSchema: z.object({
        licenseId: z.string(),
        overall: z.string(),
        comments: z.object({ scenes: z.record(z.string(), z.string()).optional(), songs: z.record(z.string(), z.string()).optional() }).optional(),
      }),
    },
    async ({ licenseId, overall, comments }) => {
      const packet = await release.submitPacket(actor, licenseId, {
        overall,
        comments: { scenes: comments?.scenes ?? {}, songs: comments?.songs ?? {} },
      });
      return toolResult({ packet });
    },
  );

  server.registerTool(
    "lab_mark_set",
    {
      title: "Mark a scene or song",
      description: "Record a keep, cut, rewrite, replace, shorten, or lengthen mark. Does not accept a tenant id.",
      inputSchema: z.object({
        projectId: z.string(),
        targetType: z.enum(["scene", "song"]),
        targetId: z.string(),
        mark: z.enum(CHANGE_MARKS),
        note: z.string().optional(),
      }),
    },
    async ({ projectId, targetType, targetId, mark, note }) => {
      const saved = await release.setMark(actor, projectId, { targetType, targetId, mark, note });
      return toolResult({ mark: saved });
    },
  );

  server.registerTool(
    "lab_project_release",
    {
      title: "Release the final version",
      description: "Snapshot the working script as final when both confirmations are in. Does not accept a tenant id.",
      inputSchema: z.object({ projectId: z.string() }),
    },
    async ({ projectId }) => {
      const released = await release.release(actor, projectId);
      return toolResult({ release: released });
    },
  );
}
