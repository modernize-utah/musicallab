import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { Actor } from "@/server/auth/actor";
import type { CastingService } from "@/server/casting/casting-service";
import type { NotesService } from "@/server/notes/notes-service";
import type { PlatformService } from "@/server/platform/platform-service";
import type { ProjectService } from "@/server/projects/project-service";

const noteInput = z.object({
  title: z.string(),
  body: z.string().default(""),
});

export function createNotesServer(
  actor: Actor,
  notes: NotesService,
  projects: ProjectService,
  casting: CastingService,
  platform: PlatformService,
) {
  const server = new McpServer({
    name: "web-app-template",
    version: "0.1.0",
  });

  server.registerTool(
    "platform_me",
    {
      title: "Platform membership",
      description: "Read the credential's platform role and tenant kind. Does not accept a tenant id.",
      inputSchema: z.object({}),
    },
    async () => {
      const me = await platform.me(actor);
      return { content: [{ type: "text", text: JSON.stringify(me) }], structuredContent: me };
    },
  );

  server.registerTool(
    "platform_grant_staff",
    {
      title: "Grant platform staff",
      description: "Grant the staff role on Musical Lab. Takes a user id and no tenant id.",
      inputSchema: z.object({ userId: z.string() }),
    },
    async ({ userId }) => {
      const granted = await platform.grantStaff(actor, userId);
      return { content: [{ type: "text", text: JSON.stringify(granted) }], structuredContent: granted };
    },
  );

  server.registerTool(
    "notes_list",
    {
      title: "List notes",
      description: "List notes for the authenticated tenant only.",
      inputSchema: z.object({}),
    },
    async () => {
      const rows = await notes.list(actor);
      return {
        content: [{ type: "text", text: JSON.stringify({ notes: rows }) }],
        structuredContent: { notes: rows },
      };
    },
  );

  server.registerTool(
    "notes_create",
    {
      title: "Create note",
      description: "Create a note in the authenticated tenant.",
      inputSchema: noteInput,
    },
    async ({ title, body }) => {
      const note = await notes.create(actor, { title, body });
      return {
        content: [{ type: "text", text: JSON.stringify({ note }) }],
        structuredContent: { note },
      };
    },
  );

  server.registerTool(
    "projects_list",
    {
      title: "List projects",
      description: "List projects for the authenticated community.",
      inputSchema: z.object({}),
    },
    async () => {
      const rows = await projects.list(actor);
      return { content: [{ type: "text", text: JSON.stringify({ projects: rows }) }] };
    },
  );

  server.registerTool(
    "needs_list",
    {
      title: "List needs",
      description: "List casting needs for a project in the authenticated community.",
      inputSchema: z.object({ projectId: z.string() }),
    },
    async ({ projectId }) => {
      const rows = await casting.listNeeds(actor, projectId);
      return { content: [{ type: "text", text: JSON.stringify({ needs: rows }) }] };
    },
  );

  server.registerTool(
    "proposals_list",
    {
      title: "List proposals",
      description: "List volunteer proposals for a project in the authenticated community.",
      inputSchema: z.object({ projectId: z.string() }),
    },
    async ({ projectId }) => {
      const rows = await casting.listProposals(actor, projectId);
      return { content: [{ type: "text", text: JSON.stringify({ proposals: rows }) }] };
    },
  );

  server.registerTool(
    "proposals_decide",
    {
      title: "Accept or decline a proposal",
      description: "Accept or decline a proposal. Decline requires a comment.",
      inputSchema: z.object({
        proposalId: z.string(),
        decision: z.enum(["accept", "decline"]),
        comment: z.string().default(""),
      }),
    },
    async ({ proposalId, decision, comment }) => {
      const proposal =
        decision === "accept"
          ? await casting.accept(actor, proposalId, comment)
          : await casting.decline(actor, proposalId, comment);
      return { content: [{ type: "text", text: JSON.stringify({ proposal }) }] };
    },
  );

  return server;
}
