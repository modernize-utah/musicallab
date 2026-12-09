import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { Actor } from "@/server/auth/actor";
import type { CastingService } from "@/server/casting/casting-service";
import type { NotesService } from "@/server/notes/notes-service";
import type { PlatformService } from "@/server/platform/platform-service";
import { MATERIAL_KINDS, type PitchService } from "@/server/pitches/pitch-service";
import type { RatingService } from "@/server/pitches/rating-service";
import type { StaffDecisionService } from "@/server/pitches/staff-decision-service";
import type { LabProjectService } from "@/server/projects/lab-project-service";
import type { CompanyService } from "@/server/script/company-service";
import type { CreditService } from "@/server/script/credit-service";
import type { ScriptService } from "@/server/script/script-service";
import type { AssetService } from "@/server/script/asset-service";
import type { NoteService } from "@/server/script/note-service";
import type { SongService } from "@/server/script/song-service";
import type { VersionService } from "@/server/script/version-service";
import type { PlanService } from "@/server/planning/plan-service";
import type { CampaignService } from "@/server/planning/campaign-service";
import type { DemoService } from "@/server/demo/demo-package-service";
import type { BetaService } from "@/server/beta/beta-package-service";
import type { CatalogService } from "@/server/catalog/catalog-service";
import type { LicenseService } from "@/server/license/license-service";
import type { ScriptDeliveryService } from "@/server/productions/script-delivery-service";
import type { createPeopleService } from "@/server/productions/people-service";
import type { createAuditionService } from "@/server/productions/audition-service";
import type { createScheduleService } from "@/server/productions/schedule-service";
import type { Audience, createAnnouncementService } from "@/server/productions/announcement-service";
import type { createChatService } from "@/server/productions/chat-service";
import type { createTicketService } from "@/server/tickets/ticket-service";
import type { VettingService } from "@/server/vetting/vetting-service";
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
  pitches: PitchService,
  ratings: RatingService,
  decisions: StaffDecisionService,
  labProjects: LabProjectService,
  credits: CreditService,
  company: CompanyService,
  script: ScriptService,
  songs: SongService,
  labNotes: NoteService,
  labAssets: AssetService,
  versions: VersionService,
  plans: PlanService,
  campaigns: CampaignService,
  demos: DemoService,
  vetting: VettingService,
  betas: BetaService,
  catalogs: CatalogService,
  licenses: LicenseService,
  deliveries: ScriptDeliveryService,
  people: ReturnType<typeof createPeopleService>,
  auditions: ReturnType<typeof createAuditionService>,
  schedule: ReturnType<typeof createScheduleService>,
  announcements: ReturnType<typeof createAnnouncementService>,
  chat: ReturnType<typeof createChatService>,
  tickets: ReturnType<typeof createTicketService>,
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
    "pitch_create",
    {
      title: "Create a pitch",
      description: "Create a draft pitch for the signed-in platform member. Does not accept a tenant id.",
      inputSchema: z.object({ title: z.string() }),
    },
    async ({ title }) => {
      const pitch = await pitches.create(actor, { title });
      return { content: [{ type: "text", text: JSON.stringify({ pitch }) }], structuredContent: { pitch } };
    },
  );

  server.registerTool(
    "pitch_update",
    {
      title: "Update a pitch",
      description: "Update the title and text of a pitch the caller may edit. Does not accept a tenant id.",
      inputSchema: z.object({
        id: z.string(),
        title: z.string().optional(),
        premise: z.string().optional(),
        outline: z.string().optional(),
        storyline: z.string().optional(),
        slug: z.string().optional(),
      }),
    },
    async ({ id, ...input }) => {
      const pitch = await pitches.update(actor, id, input);
      return { content: [{ type: "text", text: JSON.stringify({ pitch }) }], structuredContent: { pitch } };
    },
  );

  server.registerTool(
    "pitch_add_material",
    {
      title: "Add pitch material",
      description: "Attach material to a pitch. Does not accept a tenant id.",
      inputSchema: z.object({
        id: z.string(),
        kind: z.enum(MATERIAL_KINDS),
        title: z.string().optional(),
        body: z.string().optional(),
        url: z.string().optional(),
        pathname: z.string().optional(),
        contentType: z.string().optional(),
      }),
    },
    async ({ id, ...input }) => {
      const pitch = await pitches.addMaterial(actor, id, input);
      return { content: [{ type: "text", text: JSON.stringify({ pitch }) }], structuredContent: { pitch } };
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
      return { content: [{ type: "text", text: JSON.stringify({ pitch }) }], structuredContent: { pitch } };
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
      return { content: [{ type: "text", text: JSON.stringify({ summary }) }], structuredContent: { summary } };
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
      return { content: [{ type: "text", text: JSON.stringify({ summary }) }], structuredContent: { summary } };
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
      const pitches = await decisions.listQueue(actor);
      return { content: [{ type: "text", text: JSON.stringify({ pitches }) }], structuredContent: { pitches } };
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
      return { content: [{ type: "text", text: JSON.stringify({ pitch }) }], structuredContent: { pitch } };
    },
  );

  server.registerTool(
    "lab_project_sponsor",
    {
      title: "Sponsor a pitch",
      description: "Turn an eligible pitch into a lab project and assign a staff project manager. Does not accept a tenant id.",
      inputSchema: z.object({ pitchId: z.string(), projectManagerUserId: z.string() }),
    },
    async ({ pitchId, projectManagerUserId }) => {
      const project = await labProjects.sponsor(actor, pitchId, projectManagerUserId);
      return { content: [{ type: "text", text: JSON.stringify({ project }) }], structuredContent: { project } };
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
      return { content: [{ type: "text", text: JSON.stringify({ projects }) }], structuredContent: { projects } };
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
      return { content: [{ type: "text", text: JSON.stringify({ project }) }], structuredContent: { project } };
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
      return { content: [{ type: "text", text: JSON.stringify({ invite }) }], structuredContent: { invite } };
    },
  );

  server.registerTool(
    "lab_credit_list",
    {
      title: "List lab credits",
      description: "List the credits on a lab project. Does not accept a tenant id.",
      inputSchema: z.object({ projectId: z.string() }),
    },
    async ({ projectId }) => {
      const rows = await credits.list(actor, projectId);
      return { content: [{ type: "text", text: JSON.stringify({ credits: rows }) }], structuredContent: { credits: rows } };
    },
  );

  server.registerTool(
    "lab_credit_create",
    {
      title: "Add a lab credit",
      description: "Record who created the book, lyrics, music, or arrangement. Does not accept a tenant id.",
      inputSchema: z.object({
        projectId: z.string(),
        kind: z.enum(["book", "lyrics", "music", "arrangement", "other"]),
        name: z.string(),
        detail: z.string().optional(),
      }),
    },
    async ({ projectId, kind, name, detail }) => {
      const credit = await credits.create(actor, projectId, { kind, name, detail });
      return { content: [{ type: "text", text: JSON.stringify({ credit }) }], structuredContent: { credit } };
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
      return { content: [{ type: "text", text: JSON.stringify({ characters }) }], structuredContent: { characters } };
    },
  );

  server.registerTool(
    "lab_character_create",
    {
      title: "Add a character",
      description: "Add a character to a lab project. Does not accept a tenant id.",
      inputSchema: z.object({ projectId: z.string(), name: z.string(), description: z.string().optional() }),
    },
    async ({ projectId, name, description }) => {
      const character = await company.createCharacter(actor, projectId, { name, description });
      return { content: [{ type: "text", text: JSON.stringify({ character }) }], structuredContent: { character } };
    },
  );

  server.registerTool(
    "lab_ensemble_create",
    {
      title: "Add an ensemble",
      description: "Add an ensemble to a lab project. Does not accept a tenant id.",
      inputSchema: z.object({ projectId: z.string(), name: z.string(), description: z.string().optional() }),
    },
    async ({ projectId, name, description }) => {
      const ensemble = await company.createEnsemble(actor, projectId, { name, description });
      return { content: [{ type: "text", text: JSON.stringify({ ensemble }) }], structuredContent: { ensemble } };
    },
  );

  server.registerTool(
    "lab_location_create",
    {
      title: "Add a location",
      description: "Add a location to a lab project. Does not accept a tenant id.",
      inputSchema: z.object({ projectId: z.string(), name: z.string(), description: z.string().optional() }),
    },
    async ({ projectId, name, description }) => {
      const location = await company.createLocation(actor, projectId, { name, description });
      return { content: [{ type: "text", text: JSON.stringify({ location }) }], structuredContent: { location } };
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
      return { content: [{ type: "text", text: JSON.stringify({ pitches: rows }) }], structuredContent: { pitches: rows } };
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

  server.registerTool(
    "lab_act_create",
    {
      title: "Create an act",
      description: "Add an act to a lab project the caller can write.",
      inputSchema: z.object({ projectId: z.string(), title: z.string() }),
    },
    async ({ projectId, title }) => {
      const act = await script.createAct(actor, projectId, { title });
      return { content: [{ type: "text", text: JSON.stringify({ act }) }] };
    },
  );

  server.registerTool(
    "lab_scene_create",
    {
      title: "Create a scene",
      description: "Add a scene to an act in a lab project the caller can write.",
      inputSchema: z.object({ projectId: z.string(), actId: z.string(), title: z.string() }),
    },
    async ({ projectId, actId, title }) => {
      const scene = await script.createScene(actor, projectId, actId, { title });
      return { content: [{ type: "text", text: JSON.stringify({ scene }) }] };
    },
  );

  server.registerTool(
    "lab_content_create",
    {
      title: "Create a script line",
      description: "Add dialog or a song lyric to a scene. Speaker names are tokens.",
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
      return { content: [{ type: "text", text: JSON.stringify({ content }) }] };
    },
  );

  server.registerTool(
    "lab_scene_render",
    {
      title: "Render a scene",
      description: "Read a scene with speaker tokens replaced by current names.",
      inputSchema: z.object({ projectId: z.string(), sceneId: z.string() }),
    },
    async ({ projectId, sceneId }) => {
      const rendered = await script.renderScene(actor, projectId, sceneId);
      return { content: [{ type: "text", text: JSON.stringify({ rendered }) }] };
    },
  );

  server.registerTool(
    "lab_song_create",
    {
      title: "Create a song",
      description: "Add a song to a scene in a lab project the caller can write.",
      inputSchema: z.object({
        projectId: z.string(),
        sceneId: z.string(),
        title: z.string(),
        description: z.string().optional(),
      }),
    },
    async ({ projectId, sceneId, title, description }) => {
      const song = await songs.create(actor, projectId, { sceneId, title, description });
      return { content: [{ type: "text", text: JSON.stringify({ song }) }] };
    },
  );

  server.registerTool(
    "lab_song_list",
    {
      title: "List songs",
      description: "List a lab project's songs in act, scene, and title order.",
      inputSchema: z.object({ projectId: z.string() }),
    },
    async ({ projectId }) => {
      const list = await songs.list(actor, projectId);
      return { content: [{ type: "text", text: JSON.stringify({ songs: list }) }] };
    },
  );

  server.registerTool(
    "lab_song_link_content",
    {
      title: "Link a lyric to a song",
      description: "Point one song-lyric line at a song in the same scene, or clear the link.",
      inputSchema: z.object({ projectId: z.string(), contentId: z.string(), songId: z.string().nullable() }),
    },
    async ({ projectId, contentId, songId }) => {
      const content = await songs.linkContent(actor, projectId, contentId, songId);
      return { content: [{ type: "text", text: JSON.stringify({ content }) }] };
    },
  );

  server.registerTool(
    "lab_note_create",
    {
      title: "Create a production note",
      description: "Attach a director note to an act, scene, line, character, ensemble, or song.",
      inputSchema: z.object({
        projectId: z.string(),
        targetType: z.enum(["act", "scene", "content", "character", "ensemble", "song"]),
        targetId: z.string(),
        body: z.string(),
      }),
    },
    async ({ projectId, targetType, targetId, body }) => {
      const note = await labNotes.createNote(actor, projectId, { targetType, targetId, body });
      return { content: [{ type: "text", text: JSON.stringify({ note }) }] };
    },
  );

  server.registerTool(
    "lab_note_list",
    {
      title: "List production notes",
      description: "List director notes for a lab project, optionally for one target.",
      inputSchema: z.object({
        projectId: z.string(),
        targetType: z.string().optional(),
        targetId: z.string().optional(),
      }),
    },
    async ({ projectId, targetType, targetId }) => {
      const list = await labNotes.listNotes(actor, projectId, { targetType, targetId });
      return { content: [{ type: "text", text: JSON.stringify(list) }] };
    },
  );

  server.registerTool(
    "lab_asset_list",
    {
      title: "List project assets",
      description: "List private files uploaded to a lab project.",
      inputSchema: z.object({ projectId: z.string() }),
    },
    async ({ projectId }) => {
      const list = await labAssets.listAssets(actor, projectId);
      return { content: [{ type: "text", text: JSON.stringify(list) }] };
    },
  );

  server.registerTool(
    "lab_asset_create",
    {
      title: "Record a project asset",
      description: "Record a file that was already stored under the project's private blob prefix. Authorship must be human.",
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
      return { content: [{ type: "text", text: JSON.stringify({ asset }) }] };
    },
  );

  server.registerTool(
    "lab_project_snapshot",
    {
      title: "Snapshot a lab project",
      description: "Freeze the working script, songs, notes, and asset metadata as the next project version.",
      inputSchema: z.object({ projectId: z.string(), label: z.string().optional() }),
    },
    async ({ projectId, label }) => {
      const version = await versions.snapshot(actor, projectId, { label });
      return { content: [{ type: "text", text: JSON.stringify({ version }) }] };
    },
  );

  server.registerTool(
    "lab_project_list_versions",
    {
      title: "List project versions",
      description: "List frozen versions of a lab project. The working head is not a version number.",
      inputSchema: z.object({ projectId: z.string() }),
    },
    async ({ projectId }) => {
      const list = await versions.listVersions(actor, projectId);
      return { content: [{ type: "text", text: JSON.stringify(list) }] };
    },
  );

  server.registerTool(
    "lab_scene_list_revisions",
    {
      title: "List scene revisions",
      description: "List saved revisions of a scene, including the rendered lines at each save.",
      inputSchema: z.object({ projectId: z.string(), sceneId: z.string() }),
    },
    async ({ projectId, sceneId }) => {
      const revisions = await versions.listSceneRevisions(actor, projectId, sceneId);
      return { content: [{ type: "text", text: JSON.stringify({ revisions }) }] };
    },
  );

  server.registerTool(
    "lab_plan_get",
    {
      title: "Read a lab project plan",
      description: "Read the cost estimate, cash goal, needs, and milestones for a lab project.",
      inputSchema: z.object({ projectId: z.string() }),
    },
    async ({ projectId }) => {
      const plan = await plans.getPlan(actor, projectId);
      return { content: [{ type: "text", text: JSON.stringify({ plan }) }] };
    },
  );

  server.registerTool(
    "lab_need_create",
    {
      title: "Add a planning need",
      description: "Add a cost line to a lab project. Owner-fulfilled work has no cash cost. Paid work always counts toward the cash goal.",
      inputSchema: z.object({
        projectId: z.string(),
        category: z.string(),
        title: z.string(),
        description: z.string().optional(),
        fulfillment: z.string(),
        quantity: z.number().optional(),
        unit: z.string().optional(),
        rateCents: z.number().int().optional(),
        countsAsCash: z.boolean().optional(),
        providerUserId: z.string().nullable().optional(),
      }),
    },
    async ({ projectId, category, title, description, fulfillment, quantity, unit, rateCents, countsAsCash, providerUserId }) => {
      const need = await plans.addNeed(actor, projectId, { category, title, description, fulfillment, quantity, unit, rateCents, countsAsCash, providerUserId });
      return { content: [{ type: "text", text: JSON.stringify({ need }) }] };
    },
  );

  server.registerTool(
    "lab_skill_profile_set",
    {
      title: "Set a skill profile",
      description: "Set the signed-in member's skills, availability, and optional hourly rate. Staff may set another member's profile.",
      inputSchema: z.object({
        userId: z.string().optional(),
        skills: z.array(z.string()),
        availability: z.string().optional(),
        hourlyRateCents: z.number().int().nullable().optional(),
      }),
    },
    async ({ userId, skills, availability, hourlyRateCents }) => {
      const profile = await plans.setSkillProfile(actor, { userId, skills, availability, hourlyRateCents });
      return { content: [{ type: "text", text: JSON.stringify({ profile }) }] };
    },
  );

  server.registerTool(
    "lab_package_create",
    {
      title: "Add a fundraising package",
      description: "Add a package built from Musical Lab perk types.",
      inputSchema: z.object({
        projectId: z.string(),
        name: z.string(),
        priceCents: z.number().int(),
        inventory: z.number().int(),
        perks: z.array(z.object({ type: z.string(), quantity: z.number().int() })),
      }),
    },
    async ({ projectId, name, priceCents, inventory, perks }) => {
      const created = await campaigns.addPackage(actor, projectId, { name, priceCents, inventory, perks });
      return { content: [{ type: "text", text: JSON.stringify({ package: created }) }] };
    },
  );

  server.registerTool(
    "lab_campaign_publish",
    {
      title: "Publish a campaign",
      description: "Publish a campaign whose goal is the plan cash total.",
      inputSchema: z.object({ projectId: z.string() }),
    },
    async ({ projectId }) => {
      const campaign = await campaigns.publish(actor, projectId);
      return { content: [{ type: "text", text: JSON.stringify({ campaign }) }] };
    },
  );

  server.registerTool(
    "lab_campaign_open_demo",
    {
      title: "Open demo creation",
      description: "Move a project into demo creation when paid funds meet the goal and providers are confirmed.",
      inputSchema: z.object({ projectId: z.string() }),
    },
    async ({ projectId }) => {
      const campaign = await campaigns.openDemoCreation(actor, projectId);
      return { content: [{ type: "text", text: JSON.stringify({ campaign }) }] };
    },
  );

  server.registerTool(
    "lab_demo_status",
    {
      title: "Read the demo package",
      description: "Read missing demo slots and the owner and project manager checkoffs.",
      inputSchema: z.object({ projectId: z.string() }),
    },
    async ({ projectId }) => {
      const demo = await demos.status(actor, projectId);
      return { content: [{ type: "text", text: JSON.stringify({ demo }) }] };
    },
  );

  server.registerTool(
    "lab_demo_put_slot",
    {
      title: "Record a demo file",
      description: "Record a pathname already stored under the demo prefix. This tool does not upload bytes.",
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
      return { content: [{ type: "text", text: JSON.stringify({ file }) }] };
    },
  );

  server.registerTool(
    "lab_demo_accept",
    {
      title: "Check off the demo package",
      description: "Record the caller's acceptance. Both acceptances move the project into demo vetting when every required file is present.",
      inputSchema: z.object({ projectId: z.string() }),
    },
    async ({ projectId }) => {
      const demo = await demos.accept(actor, projectId);
      return { content: [{ type: "text", text: JSON.stringify({ demo }) }] };
    },
  );

  server.registerTool(
    "lab_vetting_set_rule",
    {
      title: "Set a vetting rule",
      description: "Set the review rule for the book or a song on the open vetting round.",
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
      return { content: [{ type: "text", text: JSON.stringify({ vetting: vettingStatus }) }] };
    },
  );

  server.registerTool(
    "lab_vetting_review",
    {
      title: "Review a vetting target",
      description: "Leave a score and a comment on the book or a song. The owner cannot review their own project.",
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
      return { content: [{ type: "text", text: JSON.stringify({ vetting: vettingStatus }) }] };
    },
  );

  server.registerTool(
    "lab_vetting_enter_beta_prep",
    {
      title: "Enter beta prep",
      description: "Move the project into beta prep after the owner and project manager have approved every target.",
      inputSchema: z.object({ projectId: z.string() }),
    },
    async ({ projectId }) => {
      const vettingStatus = await vetting.enterBetaPrep(actor, projectId);
      return { content: [{ type: "text", text: JSON.stringify({ vetting: vettingStatus }) }] };
    },
  );

  server.registerTool(
    "lab_beta_status",
    {
      title: "Read the beta package",
      description: "Read missing beta slots and the owner and project manager checkoffs.",
      inputSchema: z.object({ projectId: z.string() }),
    },
    async ({ projectId }) => {
      const beta = await betas.status(actor, projectId);
      return { content: [{ type: "text", text: JSON.stringify({ beta }) }] };
    },
  );

  server.registerTool(
    "lab_beta_put_slot",
    {
      title: "Record a beta file",
      description: "Record a pathname already stored under the beta prefix. This tool does not upload bytes. Authorship must be human.",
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
      return { content: [{ type: "text", text: JSON.stringify({ file }) }] };
    },
  );

  server.registerTool(
    "lab_terms_save",
    {
      title: "Save license terms",
      description: "Attach terms to a frozen project version. Beta price is stored as 0 and both confirmations are cleared.",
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
      return { content: [{ type: "text", text: JSON.stringify({ terms }) }] };
    },
  );

  server.registerTool(
    "lab_catalog_list",
    {
      title: "List the public catalog",
      description: "List Beta and Final shows that are public and have confirmed terms. Takes no tenant id.",
      inputSchema: z.object({}),
    },
    async () => {
      const shows = await catalogs.listCatalog();
      return { content: [{ type: "text", text: JSON.stringify({ shows }) }] };
    },
  );

  server.registerTool(
    "catalog_license_accept",
    {
      title: "Accept catalog terms",
      description: "Accept the terms of a public Beta or Final show and copy the frozen version into the caller's producer company. Takes a slug and company name, and no tenant id.",
      inputSchema: z.object({ slug: z.string(), companyName: z.string() }),
    },
    async ({ slug, companyName }) => {
      const license = await licenses.accept(actor, { slug, companyName });
      return { content: [{ type: "text", text: JSON.stringify({ license }) }] };
    },
  );

  server.registerTool(
    "production_read_scene",
    {
      title: "Read one licensed scene",
      description: "Read one copied scene with interpolated names. Takes a license id and a scene id, and no tenant id.",
      inputSchema: z.object({ licenseId: z.string(), sceneId: z.string() }),
    },
    async ({ licenseId, sceneId }) => {
      const scene = await deliveries.readScene(actor, licenseId, sceneId);
      return { content: [{ type: "text", text: JSON.stringify({ scene }) }] };
    },
  );

  server.registerTool(
    "production_order_scripts",
    {
      title: "Order physical scripts",
      description: "Order printed scripts for a licensed production. The price comes from the terms. Takes no tenant id.",
      inputSchema: z.object({
        licenseId: z.string(),
        quantity: z.number(),
        recipientName: z.string(),
        address: z.string(),
      }),
    },
    async ({ licenseId, quantity, recipientName, address }) => {
      const order = await deliveries.orderScripts(actor, licenseId, { quantity, recipientName, address });
      return { content: [{ type: "text", text: JSON.stringify({ order }) }] };
    },
  );

  server.registerTool(
    "production_invite",
    {
      title: "Invite someone to a production",
      description: "Invite a person by email onto a licensed production with the positions they will receive. Takes no tenant id.",
      inputSchema: z.object({
        licenseId: z.string(),
        email: z.string(),
        positions: z.array(z.enum(["staff", "cast", "volunteer", "parent", "crew"])),
      }),
    },
    async ({ licenseId, email, positions }) => {
      const invite = await people.invite(actor, licenseId, { email, positions });
      return { content: [{ type: "text", text: JSON.stringify({ invite }) }] };
    },
  );

  server.registerTool(
    "production_link_guardian",
    {
      title: "Link a guardian",
      description: "Link a parent or guardian to a youth on a licensed production. Takes no tenant id.",
      inputSchema: z.object({
        licenseId: z.string(),
        fromUserId: z.string(),
        toUserId: z.string(),
        kind: z.enum(["parent", "guardian"]).default("guardian"),
      }),
    },
    async ({ licenseId, fromUserId, toUserId, kind }) => {
      const relationship = await people.link(actor, licenseId, { kind, fromUserId, toUserId });
      return { content: [{ type: "text", text: JSON.stringify({ relationship }) }] };
    },
  );

  server.registerTool(
    "performer_profile_update",
    {
      title: "Update a performer profile",
      description: "Update the caller's vocal range, training, and interests. Takes no tenant id.",
      inputSchema: z.object({ vocalRange: z.string(), training: z.string(), interests: z.string() }),
    },
    async ({ vocalRange, training, interests }) => {
      await people.updateProfile(actor, { vocalRange, training, interests });
      return { content: [{ type: "text", text: JSON.stringify({ vocalRange, training, interests }) }] };
    },
  );

  server.registerTool(
    "audition_publish",
    {
      title: "Publish an audition",
      description: "Publish an audition for a licensed production. Takes no tenant id.",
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
      return { content: [{ type: "text", text: JSON.stringify({ audition }) }] };
    },
  );

  server.registerTool(
    "audition_add_note",
    {
      title: "Write an audition note",
      description: "Write a staff note on an application. Takes no tenant id.",
      inputSchema: z.object({ applicationId: z.string(), body: z.string() }),
    },
    async ({ applicationId, body }) => {
      const note = await auditions.addNote(actor, applicationId, body);
      return { content: [{ type: "text", text: JSON.stringify({ note }) }] };
    },
  );

  server.registerTool(
    "cast_place",
    {
      title: "Place a person in a cast",
      description: "Place a person as a character in a cast, as principal or understudy. Takes no tenant id.",
      inputSchema: z.object({
        castId: z.string(),
        userId: z.string(),
        characterId: z.string(),
        understudy: z.boolean(),
      }),
    },
    async ({ castId, userId, characterId, understudy }) => {
      const placement = await auditions.place(actor, castId, { userId, characterId, understudy });
      return { content: [{ type: "text", text: JSON.stringify({ placement }) }] };
    },
  );

  server.registerTool(
    "production_event_create",
    {
      title: "Add a production event",
      description: "Add an event to a licensed production calendar. Takes no tenant id.",
      inputSchema: z.object({
        licenseId: z.string(),
        kind: z.string(),
        title: z.string(),
        startsAt: z.string(),
        endsAt: z.string(),
        location: z.string().default(""),
      }),
    },
    async ({ licenseId, kind, title, startsAt, endsAt, location }) => {
      const event = await schedule.create(actor, licenseId, { kind, title, startsAt, endsAt, location });
      return { content: [{ type: "text", text: JSON.stringify({ event }) }] };
    },
  );

  server.registerTool(
    "production_event_list",
    {
      title: "List production events",
      description: "List events on a licensed production. Does not return the calendar feed token.",
      inputSchema: z.object({ licenseId: z.string() }),
    },
    async ({ licenseId }) => {
      const board = await schedule.list(actor, licenseId);
      return { content: [{ type: "text", text: JSON.stringify({ events: board?.events ?? null }) }] };
    },
  );

  server.registerTool(
    "production_calendar_rotate",
    {
      title: "Rotate the calendar feed",
      description: "Replace the production calendar feed token. Staff or a company admin only. The token is returned once and is not logged.",
      inputSchema: z.object({ licenseId: z.string() }),
    },
    async ({ licenseId }) => {
      const feed = await schedule.rotateFeed(actor, licenseId);
      return { content: [{ type: "text", text: JSON.stringify({ feed }) }] };
    },
  );

  server.registerTool(
    "production_announce",
    {
      title: "Send a production announcement",
      description: "Send an announcement to a structured audience on a production. Takes no tenant id.",
      inputSchema: z.object({
        licenseId: z.string(),
        body: z.string(),
        audience: z.object({
          positions: z.array(z.string()).optional(),
          castId: z.string().optional(),
          characterId: z.string().optional(),
          sceneId: z.string().optional(),
          songId: z.string().optional(),
          relationship: z.object({ kind: z.enum(["guardians_of", "siblings_of"]), userId: z.string() }).optional(),
        }),
      }),
    },
    async ({ licenseId, body, audience }) => {
      const result = await announcements.send(actor, licenseId, { body, audience: audience as Audience });
      return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
    },
  );

  server.registerTool(
    "notices_list",
    {
      title: "List my notices",
      description: "List the caller's in-app production notices. Takes no tenant id.",
      inputSchema: z.object({}),
    },
    async () => {
      const notices = await announcements.listMine(actor);
      return { content: [{ type: "text", text: JSON.stringify({ notices }) }] };
    },
  );

  server.registerTool(
    "chat_open_dm",
    {
      title: "Open a direct message",
      description: "Open a direct message with another production member who opted into chat. Takes no tenant id.",
      inputSchema: z.object({ licenseId: z.string(), userId: z.string() }),
    },
    async ({ licenseId, userId }) => {
      const channel = await chat.openDm(actor, licenseId, userId);
      return { content: [{ type: "text", text: JSON.stringify({ channel }) }] };
    },
  );

  server.registerTool(
    "chat_post",
    {
      title: "Post a chat message",
      description: "Post a text message to a channel the caller belongs to. Takes no tenant id.",
      inputSchema: z.object({ channelId: z.string(), body: z.string() }),
    },
    async ({ channelId, body }) => {
      const message = await chat.post(actor, channelId, body);
      return { content: [{ type: "text", text: JSON.stringify({ message }) }] };
    },
  );

  server.registerTool(
    "chat_list_messages",
    {
      title: "List chat messages",
      description: "List messages in a channel the caller belongs to. Takes no tenant id.",
      inputSchema: z.object({ channelId: z.string() }),
    },
    async ({ channelId }) => {
      const messages = await chat.listMessages(actor, channelId);
      return { content: [{ type: "text", text: JSON.stringify({ messages }) }] };
    },
  );

  server.registerTool(
    "ticket_offer_create",
    {
      title: "Create a ticket offer",
      description: "Create a ticket offer for a production. Takes no tenant id.",
      inputSchema: z.object({ licenseId: z.string(), name: z.string(), priceCents: z.number().int(), quantity: z.number().int() }),
    },
    async ({ licenseId, name, priceCents, quantity }) => {
      const offer = await tickets.createOffer(actor, licenseId, { name, priceCents, quantity });
      return { content: [{ type: "text", text: JSON.stringify({ offer }) }] };
    },
  );

  server.registerTool(
    "ticket_order_create",
    {
      title: "Start a ticket order",
      description: "Start an unpaid ticket order. Takes no tenant id and no card.",
      inputSchema: z.object({ licenseId: z.string(), offerId: z.string(), quantity: z.number().int(), referralCode: z.string().optional(), discountCode: z.string().optional() }),
    },
    async ({ licenseId, offerId, quantity, referralCode, discountCode }) => {
      const order = await tickets.createOrder(actor, licenseId, { offerId, quantity, referralCode, discountCode });
      return { content: [{ type: "text", text: JSON.stringify({ order }) }] };
    },
  );

  server.registerTool(
    "ticket_leaderboard",
    {
      title: "Ticket seller leaderboard",
      description: "List paid ticket counts by referral code. Takes no tenant id.",
      inputSchema: z.object({ licenseId: z.string() }),
    },
    async ({ licenseId }) => {
      const leaderboard = await tickets.leaderboard(actor, licenseId);
      return { content: [{ type: "text", text: JSON.stringify({ leaderboard }) }] };
    },
  );

  server.registerTool(
    "production_get_script",
    {
      title: "Read a licensed script",
      description: "Read the copied script for a license the caller may open. Takes a license id and no tenant id.",
      inputSchema: z.object({ licenseId: z.string() }),
    },
    async ({ licenseId }) => {
      const script = await licenses.getProduction(actor, licenseId);
      return { content: [{ type: "text", text: JSON.stringify({ script }) }] };
    },
  );

  server.registerTool(
    "lab_beta_accept",
    {
      title: "Check off the beta package",
      description: "Record the caller's acceptance. Both acceptances move the project into beta production when every required file is present.",
      inputSchema: z.object({ projectId: z.string() }),
    },
    async ({ projectId }) => {
      const beta = await betas.accept(actor, projectId);
      return { content: [{ type: "text", text: JSON.stringify({ beta }) }] };
    },
  );

  return server;
}
