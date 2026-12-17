import { assertMayCast, type MinorPolicy, type PersonRelationship } from "@/lib/minors";
import type { Actor } from "@/server/auth/actor";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";
import { createId } from "@/server/ids";

const ADMIN = new Set(["owner", "producer_admin"]);

export type AuditionQuestion = { id: string; prompt: string; required: boolean; position: number };

export type AuditionRecord = {
  id: string;
  licenseId: string;
  title: string;
  opensAt: string;
  closesAt: string;
  videoAllowed: boolean;
  questions: AuditionQuestion[];
};

export type ApplicationRecord = {
  id: string;
  auditionId: string;
  userId: string;
  status: "submitted" | "seen";
  videoPathname: string;
  answers: Array<{ questionId: string; body: string }>;
};

export type NoteRecord = { id: string; applicationId: string; authorUserId: string; body: string };
export type CastRecord = { id: string; licenseId: string; name: string; position: number };
export type PlacementRecord = { id: string; castId: string; userId: string; characterId: string; understudy: boolean };

export type PerformerView = {
  name: string;
  email: string;
  vocalRange: string;
  training: string;
  interests: string;
  media: Array<{ kind: string; url: string; pathname: string }>;
};

export type AuditionRepository = {
  license(id: string): Promise<{ producerTenantId: string; status: string; state: string | null } | null>;
  role(tenantId: string, userId: string): Promise<string | null>;
  assignments(tenantId: string, licenseId: string): Promise<Array<{ userId: string; position: string }>>;
  birthDate(userId: string): Promise<string | null>;
  relationships(tenantId: string): Promise<PersonRelationship[]>;
  policies(): Promise<MinorPolicy[]>;
  character(tenantId: string, characterId: string): Promise<{ id: string; licenseId: string; name: string } | null>;
  characters(tenantId: string, licenseId: string): Promise<Array<{ id: string; name: string }>>;
  insertAudition(tenantId: string, audition: AuditionRecord): Promise<void>;
  audition(tenantId: string, auditionId: string): Promise<AuditionRecord | null>;
  insertApplication(tenantId: string, application: ApplicationRecord): Promise<void>;
  applicationByUser(tenantId: string, auditionId: string, userId: string): Promise<ApplicationRecord | null>;
  application(tenantId: string, applicationId: string): Promise<ApplicationRecord | null>;
  applications(tenantId: string, auditionId: string): Promise<ApplicationRecord[]>;
  markSeen(tenantId: string, applicationId: string): Promise<void>;
  insertNote(tenantId: string, note: NoteRecord): Promise<void>;
  notes(tenantId: string, applicationId: string): Promise<NoteRecord[]>;
  insertCast(tenantId: string, cast: CastRecord): Promise<void>;
  casts(tenantId: string, licenseId: string): Promise<CastRecord[]>;
  cast(tenantId: string, castId: string): Promise<CastRecord | null>;
  insertPlacement(tenantId: string, placement: PlacementRecord): Promise<void>;
  placements(tenantId: string, castId: string): Promise<PlacementRecord[]>;
  ensureCastAssignment(tenantId: string, licenseId: string, userId: string): Promise<void>;
  profile(userId: string): Promise<PerformerView>;
};

export function auditionVideoPath(tenantId: string, licenseId: string, applicationId: string) {
  return `tenants/${tenantId}/productions/${licenseId}/auditions/${applicationId}`;
}

function today(now: Date) {
  return now.toISOString().slice(0, 10);
}

function resolvePolicy(state: string | null, policies: MinorPolicy[]): MinorPolicy {
  return (
    (state ? policies.find((policy) => policy.state === state) : undefined) ??
    policies.find((policy) => policy.state === "default") ?? {
      state: "default",
      guardianRequiredUnder: 18,
      chatLimited: true,
    }
  );
}

export function createAuditionService(
  repository: AuditionRepository,
  isStaff: (actor: Actor) => Promise<boolean>,
  options?: { now?: () => Date },
) {
  const now = options?.now ?? (() => new Date());

  async function licenseOf(licenseId: string) {
    const license = await repository.license(licenseId);
    if (!license || license.status !== "accepted") return null;
    return license;
  }

  async function level(actor: Actor, license: { producerTenantId: string }, licenseId: string) {
    const platform = await isStaff(actor);
    if (!actor.tenantId || actor.tenantId !== license.producerTenantId) return platform ? "platform" : null;
    const role = await repository.role(license.producerTenantId, actor.userId ?? "");
    if (!role) return platform ? "platform" : null;
    if (ADMIN.has(role)) return "staff";
    const assignments = await repository.assignments(license.producerTenantId, licenseId);
    if (assignments.some((row) => row.userId === actor.userId && row.position === "staff")) return "staff";
    return "member";
  }

  async function presented(tenantId: string, application: ApplicationRecord, audition: AuditionRecord, includeNotes: boolean) {
    const answers = audition.questions.map((question) => ({
      prompt: question.prompt,
      body: application.answers.find((answer) => answer.questionId === question.id)?.body ?? "",
    }));
    const profile = await repository.profile(application.userId);
    const base = {
      id: application.id,
      userId: application.userId,
      status: application.status,
      videoPathname: application.videoPathname,
      profile,
      answers,
    };
    if (!includeNotes) return base;
    return { ...base, notes: await repository.notes(tenantId, application.id) };
  }

  return {
    async access(actor: Actor, licenseId: string) {
      const license = await licenseOf(licenseId);
      if (!license) return null;
      const who = await level(actor, license, licenseId);
      if (!who) return null;
      return { canManage: who === "staff", level: who };
    },
    async publish(actor: Actor, licenseId: string, input: { title: string; opensAt: string; closesAt: string; videoAllowed: boolean; questions: Array<{ prompt: string; required: boolean }> }) {
      const license = await licenseOf(licenseId);
      if (!license) return null;
      if ((await level(actor, license, licenseId)) !== "staff") {
        throw new TenantScopeError("Only production staff can publish an audition");
      }
      const title = input.title.trim();
      if (!title) throw new ValidationError("An audition needs a title");
      const opensAt = new Date(input.opensAt);
      const closesAt = new Date(input.closesAt);
      if (Number.isNaN(opensAt.getTime()) || Number.isNaN(closesAt.getTime()) || closesAt.getTime() <= opensAt.getTime()) {
        throw new ValidationError("The audition needs an open and a close time");
      }
      const questions = input.questions.map((question, index) => ({
        id: createId("question"),
        prompt: question.prompt.trim(),
        required: question.required,
        position: index,
      }));
      if (questions.some((question) => !question.prompt)) throw new ValidationError("Each question needs a prompt");
      const audition: AuditionRecord = {
        id: createId("audition"),
        licenseId,
        title,
        opensAt: opensAt.toISOString(),
        closesAt: closesAt.toISOString(),
        videoAllowed: input.videoAllowed,
        questions,
      };
      await repository.insertAudition(license.producerTenantId, audition);
      return audition;
    },
    async readAudition(actor: Actor, auditionId: string) {
      const found = await findAudition(repository, actor, auditionId, isStaff);
      if (!found) return null;
      return { audition: found.audition, canManage: found.level === "staff" };
    },
    async apply(actor: Actor, auditionId: string, input: { applicationId?: string; answers: Array<{ questionId: string; body: string }>; videoPathname?: string }) {
      const found = await findAudition(repository, actor, auditionId, isStaff);
      if (!found || found.level === "platform") return null;
      const { audition, license } = found;
      const moment = now();
      if (moment.getTime() < new Date(audition.opensAt).getTime() || moment.getTime() >= new Date(audition.closesAt).getTime()) {
        throw new ValidationError("This audition is not open");
      }
      const videoPathname = input.videoPathname?.trim() ?? "";
      if (videoPathname && !audition.videoAllowed) throw new ValidationError("This audition does not accept video");
      for (const question of audition.questions) {
        if (!question.required) continue;
        const answer = input.answers.find((item) => item.questionId === question.id);
        if (!answer || !answer.body.trim()) throw new ValidationError("Answer every required question");
      }
      const existing = await repository.applicationByUser(license.producerTenantId, audition.id, actor.userId ?? "");
      if (existing) return existing;
      const applicationId = input.applicationId || createId("apply");
      if (videoPathname && !videoPathname.startsWith(auditionVideoPath(license.producerTenantId, audition.licenseId, applicationId))) {
        throw new ValidationError("Audition video must stay with this application");
      }
      const application: ApplicationRecord = {
        id: applicationId,
        auditionId: audition.id,
        userId: actor.userId ?? "",
        status: "submitted",
        videoPathname,
        answers: input.answers.map((answer) => ({ questionId: answer.questionId, body: answer.body.trim() })),
      };
      await repository.insertApplication(license.producerTenantId, application);
      return application;
    },
    async readApplication(actor: Actor, applicationId: string) {
      const located = await locateApplication(repository, actor, applicationId, isStaff);
      if (!located) return null;
      const includeNotes = located.level === "staff" || located.level === "platform";
      if (includeNotes && located.application.status !== "seen") {
        await repository.markSeen(located.license.producerTenantId, applicationId);
        located.application.status = "seen";
      }
      return presented(located.license.producerTenantId, located.application, located.audition, includeNotes);
    },
    async listApplications(actor: Actor, auditionId: string) {
      const found = await findAudition(repository, actor, auditionId, isStaff);
      if (!found || (found.level !== "staff" && found.level !== "platform")) return null;
      const rows = await repository.applications(found.license.producerTenantId, auditionId);
      return Promise.all(rows.map((row) => presented(found.license.producerTenantId, row, found.audition, true)));
    },
    async addNote(actor: Actor, applicationId: string, body: string) {
      const located = await locateApplication(repository, actor, applicationId, isStaff);
      if (!located) return null;
      if (located.level !== "staff") throw new TenantScopeError("Only production staff can write audition notes");
      const text = body.trim();
      if (!text) throw new ValidationError("A note needs text");
      const note: NoteRecord = { id: createId("note"), applicationId, authorUserId: actor.userId ?? "", body: text };
      await repository.insertNote(located.license.producerTenantId, note);
      return note;
    },
    async createCast(actor: Actor, licenseId: string, input: { name: string }) {
      const license = await licenseOf(licenseId);
      if (!license) return null;
      if ((await level(actor, license, licenseId)) !== "staff") throw new TenantScopeError("Only production staff can create a cast");
      const name = input.name.trim();
      if (!name) throw new ValidationError("A cast needs a name");
      const existing = await repository.casts(license.producerTenantId, licenseId);
      const cast: CastRecord = { id: createId("cast"), licenseId, name, position: existing.length };
      await repository.insertCast(license.producerTenantId, cast);
      return cast;
    },
    async place(actor: Actor, castId: string, input: { userId: string; characterId: string; understudy: boolean }) {
      const cast = await findCast(repository, actor, castId, isStaff);
      if (!cast) return null;
      if (cast.level !== "staff") throw new TenantScopeError("Only production staff can place a cast");
      const character = await repository.character(cast.license.producerTenantId, input.characterId);
      if (!character || character.licenseId !== cast.cast.licenseId) {
        throw new ValidationError("That character is not in this production");
      }
      const policy = resolvePolicy(cast.license.state, await repository.policies());
      assertMayCast({
        userId: input.userId,
        birthDate: await repository.birthDate(input.userId),
        relationships: await repository.relationships(cast.license.producerTenantId),
        policy,
        today: today(now()),
      });
      const placement: PlacementRecord = {
        id: createId("place"),
        castId,
        userId: input.userId,
        characterId: input.characterId,
        understudy: input.understudy,
      };
      await repository.insertPlacement(cast.license.producerTenantId, placement);
      await repository.ensureCastAssignment(cast.license.producerTenantId, cast.cast.licenseId, input.userId);
      return { ...placement, characterName: character.name };
    },
    async board(actor: Actor, licenseId: string) {
      const license = await licenseOf(licenseId);
      if (!license) return null;
      const who = await level(actor, license, licenseId);
      if (!who) return null;
      const [characters, casts] = await Promise.all([
        repository.characters(license.producerTenantId, licenseId),
        repository.casts(license.producerTenantId, licenseId),
      ]);
      const detailed = await Promise.all(
        casts.map(async (cast) => {
          const placements = await repository.placements(license.producerTenantId, cast.id);
          return {
            ...cast,
            placements: placements.map((placement) => ({
              ...placement,
              characterName: characters.find((character) => character.id === placement.characterId)?.name ?? "",
            })),
          };
        }),
      );
      return { canManage: who === "staff", characters, casts: detailed };
    },
  };
}

async function findAudition(repository: AuditionRepository, actor: Actor, auditionId: string, isStaff: (actor: Actor) => Promise<boolean>) {
  const tenants = actor.tenantId ? [actor.tenantId] : [];
  for (const tenantId of tenants) {
    const audition = await repository.audition(tenantId, auditionId);
    if (!audition) continue;
    const license = await repository.license(audition.licenseId);
    if (!license || license.producerTenantId !== tenantId || license.status !== "accepted") continue;
    const service = createAuditionService(repository, isStaff);
    const access = await service.access(actor, audition.licenseId);
    if (!access) continue;
    return { audition, license, level: access.level };
  }
  return null;
}

async function locateApplication(repository: AuditionRepository, actor: Actor, applicationId: string, isStaff: (actor: Actor) => Promise<boolean>) {
  if (!actor.tenantId) return null;
  const application = await repository.application(actor.tenantId, applicationId);
  if (!application) return null;
  const found = await findAudition(repository, actor, application.auditionId, isStaff);
  if (!found) return null;
  if (found.level === "member" && application.userId !== actor.userId) return null;
  return { ...found, application };
}

async function findCast(repository: AuditionRepository, actor: Actor, castId: string, isStaff: (actor: Actor) => Promise<boolean>) {
  if (!actor.tenantId) return null;
  const cast = await repository.cast(actor.tenantId, castId);
  if (!cast) return null;
  const license = await repository.license(cast.licenseId);
  if (!license || license.producerTenantId !== actor.tenantId) return null;
  const access = await createAuditionService(repository, isStaff).access(actor, cast.licenseId);
  if (!access) return null;
  return { cast, license, level: access.level };
}

export type AuditionService = ReturnType<typeof createAuditionService>;
