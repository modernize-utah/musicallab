import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { Actor } from "@/server/auth/actor";
import { toolResult } from "@/server/mcp/tool-result";
import type { ServiceDeps } from "@/server/service-deps";

export function registerLabProjectTools(server: McpServer, actor: Actor, { labProjects }: ServiceDeps) {
  server.registerTool(
    "lab_project_sponsor",
    {
      title: "Sponsor a pitch",
      description: "Turn an eligible pitch into a lab project and assign a staff project manager. Does not accept a tenant id.",
      inputSchema: z.object({ pitchId: z.string(), projectManagerUserId: z.string() }),
    },
    async ({ pitchId, projectManagerUserId }) => {
      const project = await labProjects.sponsor(actor, pitchId, projectManagerUserId);
      return toolResult({ project });
    },
  );

  server.registerTool(
    "lab_project_list",
    {
      title: "List lab projects",
      description: "List lab projects the caller can open. Does not accept a tenant id.",
      inputSchema: z.object({}),
    },
    async () => {
      const projects = await labProjects.list(actor);
      return toolResult({ projects });
    },
  );

  server.registerTool(
    "lab_project_get",
    {
      title: "Read a lab project",
      description: "Read one lab project and its roles. Does not accept a tenant id.",
      inputSchema: z.object({ projectId: z.string() }),
    },
    async ({ projectId }) => {
      const project = await labProjects.get(actor, projectId);
      return toolResult({ project });
    },
  );

  server.registerTool(
    "lab_project_invite",
    {
      title: "Invite someone to a lab project",
      description: "Invite a collaborator, voter, or commenter by email. Does not accept a tenant id.",
      inputSchema: z.object({ projectId: z.string(), email: z.string(), role: z.enum(["collaborator", "voter", "commenter"]) }),
    },
    async ({ projectId, email, role }) => {
      const invite = await labProjects.invite(actor, projectId, email, role);
      return toolResult({ invite });
    },
  );
}
