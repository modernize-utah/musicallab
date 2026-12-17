import type { Actor } from "@/server/auth/actor";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";
import { createId as newId } from "@/server/ids";
import { meetsTextContrast, normalizeHex } from "@/lib/brand";

export const PROGRAM_PAPER = "#ffffff";
export const PROGRAM_FONTS = ["serif", "sans", "mono"] as const;
export type ProgramFont = (typeof PROGRAM_FONTS)[number];
export type ProgramMode = "upload" | "live";

const SHOW_KINDS = new Set(["opening", "performance", "closing"]);
const ADMIN = new Set(["owner", "producer_admin"]);

export type ProgramPerformance = { kind: string; title: string; startsAt: string; endsAt: string; location: string };
export type ProgramSponsor = { name: string; level: string; position: number; logoPathname: string };
export type ProgramCast = { characterName: string; displayName: string; understudy: boolean; castName: string };
export type ProgramCreator = { kind: string; name: string; detail: string; position: number };
export type ProgramData = {
  performances: ProgramPerformance[];
  sponsors: ProgramSponsor[];
  cast: ProgramCast[];
  creators: ProgramCreator[];
};

export type PublicProgram = {
  title: string;
  mode: ProgramMode;
  accent: string;
  font: ProgramFont;
  coverPathname: string;
  uploadPathname: string;
  creators: Array<{ kind: string; name: string }>;
  scenes: Array<{ title: string; songs: string[] }>;
  casts: Array<{ name: string; people: Array<{ characterName: string; displayName: string; understudy: boolean }> }>;
  sponsors: Array<{ name: string; level: string; logoPathname: string }>;
};

export type StoredProgram = {
  id: string;
  licenseId: string;
  tenantId: string;
  mode: ProgramMode;
  publicToken: string;
  accent: string;
  font: ProgramFont;
  coverPathname: string;
  uploadPathname: string;
};

type License = { producerTenantId: string; status: string; title: string };

export type ProgramRepository = {
  license(licenseId: string): Promise<License | null>;
  role(tenantId: string, userId: string): Promise<string | null>;
  assignments(tenantId: string, licenseId: string): Promise<Array<{ userId: string; position: string }>>;
  performances(tenantId: string, licenseId: string): Promise<ProgramPerformance[]>;
  sponsors(tenantId: string, licenseId: string): Promise<ProgramSponsor[]>;
  cast(tenantId: string, licenseId: string): Promise<Array<ProgramCast & { userId: string; email: string; phone: string }>>;
  creators(tenantId: string, licenseId: string): Promise<Array<ProgramCreator & { userId: string | null }>>;
  scenes(tenantId: string, licenseId: string): Promise<Array<{ title: string; position: number; songs: string[] }>>;
  displayName(userId: string): Promise<string>;
  program(tenantId: string, licenseId: string): Promise<StoredProgram | null>;
  programByToken(token: string): Promise<StoredProgram | null>;
  saveProgram(program: StoredProgram): Promise<void>;
  addSponsor(tenantId: string, licenseId: string, sponsor: ProgramSponsor & { id: string }): Promise<void>;
  setSponsorLogo(tenantId: string, licenseId: string, sponsorId: string, pathname: string): Promise<void>;
};

function csvCell(value: string | number | boolean) {
  const text = String(value);
  if (/[",\n]/.test(text)) return `"${text.replaceAll('"', '""')}"`;
  return text;
}

/** The public program prints the accent as text on white, so it must meet WCAG AA like brand colors. */
export function programAccent(value: string | undefined): string | undefined {
  if (value === undefined) return undefined;
  if (value.trim() === "") return "";
  const hex = normalizeHex(value);
  if (!hex) throw new ValidationError("The accent must be a hex color, such as #7c3aed");
  if (!meetsTextContrast(hex, PROGRAM_PAPER)) throw new ValidationError("The accent is too light to read on white");
  return hex;
}

export function toCsv(data: ProgramData) {
  const header = "collection,kind,title,name,level,character,displayName,understudy,cast,detail,startsAt,endsAt,location";
  const rows = [
    ...data.performances.map((row) => ["performance", row.kind, row.title, "", "", "", "", "", "", "", row.startsAt, row.endsAt, row.location]),
    ...data.sponsors.map((row) => ["sponsor", "", "", row.name, row.level, "", "", "", "", "", "", "", ""]),
    ...data.cast.map((row) => ["cast", "", "", "", "", row.characterName, row.displayName, row.understudy, row.castName, "", "", "", ""]),
    ...data.creators.map((row) => ["creator", row.kind, "", row.name, "", "", "", "", "", row.detail, "", "", ""]),
  ];
  return [header, ...rows.map((row) => row.map(csvCell).join(","))].join("\n");
}

export function createProgramService(repository: ProgramRepository, options?: { createId?: (prefix: string) => string }) {
  const createId = options?.createId ?? newId;

  async function gate(actor: Actor, licenseId: string, edit: boolean) {
    const license = await repository.license(licenseId);
    if (!license || license.status !== "accepted" || actor.tenantId !== license.producerTenantId || !actor.userId) return null;
    const role = await repository.role(license.producerTenantId, actor.userId);
    const assignments = await repository.assignments(license.producerTenantId, licenseId);
    const staff = assignments.some((row) => row.userId === actor.userId && row.position === "staff");
    const admin = ADMIN.has(role ?? "") || staff;
    if (edit && !admin) throw new TenantScopeError("Only production staff can edit the program");
    if (!admin && !assignments.some((row) => row.userId === actor.userId)) return null;
    return license;
  }

  async function namedCast(tenantId: string, licenseId: string): Promise<ProgramCast[]> {
    const rows = await repository.cast(tenantId, licenseId);
    return Promise.all(
      rows.map(async (row) => ({
        characterName: row.characterName,
        displayName: (await repository.displayName(row.userId)) || "Cast member",
        understudy: row.understudy,
        castName: row.castName,
      })),
    );
  }

  function published(program: StoredProgram, license: License, cast: ProgramCast[], sponsors: ProgramSponsor[], creators: ProgramCreator[], scenes: Array<{ title: string; songs: string[] }>): PublicProgram {
    return {
      title: license.title,
      mode: program.mode,
      accent: program.accent,
      font: program.font,
      coverPathname: program.coverPathname,
      uploadPathname: program.uploadPathname,
      creators: creators.map((row) => ({ kind: row.kind, name: row.name })),
      scenes: scenes.map((scene) => ({ title: scene.title, songs: scene.songs })),
      casts: groupCast(cast),
      sponsors: sponsors.map((row) => ({ name: row.name, level: row.level, logoPathname: row.logoPathname })),
    };
  }

  return {
    toCsv,
    async editor(actor: Actor, licenseId: string) {
      const license = await gate(actor, licenseId, true);
      if (!license) return null;
      const [program, sponsors] = await Promise.all([
        repository.program(license.producerTenantId, licenseId),
        repository.sponsors(license.producerTenantId, licenseId),
      ]);
      return { title: license.title, program, sponsors };
    },
    async exportData(actor: Actor, licenseId: string): Promise<ProgramData | null> {
      const license = await gate(actor, licenseId, true);
      if (!license) return null;
      const [performances, sponsors, cast, creators] = await Promise.all([
        repository.performances(license.producerTenantId, licenseId),
        repository.sponsors(license.producerTenantId, licenseId),
        namedCast(license.producerTenantId, licenseId),
        repository.creators(license.producerTenantId, licenseId),
      ]);
      return {
        performances: performances.filter((row) => SHOW_KINDS.has(row.kind)),
        sponsors,
        cast,
        creators: creators.map(({ userId: _userId, ...row }) => row),
      };
    },
    async saveProgram(actor: Actor, licenseId: string, input: { mode: ProgramMode; accent?: string; font?: string }) {
      const license = await gate(actor, licenseId, true);
      if (!license) return null;
      if (input.font !== undefined && !PROGRAM_FONTS.includes(input.font as ProgramFont)) {
        throw new ValidationError("Choose serif, sans, or mono");
      }
      const accent = programAccent(input.accent);
      const current = await repository.program(license.producerTenantId, licenseId);
      const program: StoredProgram = {
        id: current?.id ?? createId("program"),
        licenseId,
        tenantId: license.producerTenantId,
        mode: input.mode,
        publicToken: current?.publicToken ?? createId("prog"),
        accent: accent ?? current?.accent ?? "",
        font: (input.font as ProgramFont | undefined) ?? current?.font ?? "serif",
        coverPathname: current?.coverPathname ?? "",
        uploadPathname: current?.uploadPathname ?? "",
      };
      await repository.saveProgram(program);
      return program;
    },
    async addSponsor(actor: Actor, licenseId: string, input: { name: string; level?: string; logoPathname?: string }) {
      const license = await gate(actor, licenseId, true);
      if (!license) return null;
      const name = input.name.trim();
      if (!name) throw new ValidationError("A sponsor needs a name");
      if (input.logoPathname) assertProgramPath(license.producerTenantId, licenseId, input.logoPathname);
      const existing = await repository.sponsors(license.producerTenantId, licenseId);
      const sponsor = {
        id: createId("sponsor"),
        name,
        level: (input.level ?? "").trim(),
        position: existing.length,
        logoPathname: input.logoPathname ?? "",
      };
      await repository.addSponsor(license.producerTenantId, licenseId, sponsor);
      return sponsor;
    },
    async setSponsorLogo(actor: Actor, licenseId: string, sponsorId: string, pathname: string) {
      const license = await gate(actor, licenseId, true);
      if (!license) return null;
      assertProgramPath(license.producerTenantId, licenseId, pathname);
      await repository.setSponsorLogo(license.producerTenantId, licenseId, sponsorId, pathname);
      return { sponsorId, logoPathname: pathname };
    },
    async attachFile(actor: Actor, licenseId: string, kind: "cover" | "upload", pathname: string) {
      const license = await gate(actor, licenseId, true);
      if (!license) return null;
      assertProgramPath(license.producerTenantId, licenseId, pathname);
      const current = await repository.program(license.producerTenantId, licenseId);
      if (!current) throw new ValidationError("Save the program before uploading");
      const next = { ...current, coverPathname: kind === "cover" ? pathname : current.coverPathname, uploadPathname: kind === "upload" ? pathname : current.uploadPathname };
      await repository.saveProgram(next);
      return next;
    },
    async rotateToken(actor: Actor, licenseId: string) {
      const license = await gate(actor, licenseId, true);
      if (!license) return null;
      const current = await repository.program(license.producerTenantId, licenseId);
      if (!current) return null;
      const next = { ...current, publicToken: createId("prog") };
      await repository.saveProgram(next);
      return next;
    },
    async getPublic(token: string): Promise<PublicProgram | null> {
      const program = await repository.programByToken(token);
      if (!program) return null;
      const license = await repository.license(program.licenseId);
      if (!license || license.status !== "accepted") return null;
      const [sponsors, cast, creators, scenes] = await Promise.all([
        repository.sponsors(program.tenantId, program.licenseId),
        namedCast(program.tenantId, program.licenseId),
        repository.creators(program.tenantId, program.licenseId),
        repository.scenes(program.tenantId, program.licenseId),
      ]);
      return published(program, license, cast, sponsors, creators.map(({ userId: _userId, ...row }) => row), scenes);
    },
    async qrTarget(actor: Actor, licenseId: string, origin: string) {
      const license = await gate(actor, licenseId, true);
      if (!license) return null;
      const program = await repository.program(license.producerTenantId, licenseId);
      if (!program) return null;
      return `${origin.replace(/\/$/, "")}/programs/${program.publicToken}`;
    },
  };
}

export function programBlobPath(tenantId: string, licenseId: string, filename: string) {
  const base = filename.split(/[/\\]/).pop()?.replace(/[^a-zA-Z0-9._-]/g, "") || "file";
  const pathname = `tenants/${tenantId}/programs/${licenseId}/${newId("file")}-${base}`;
  assertProgramPath(tenantId, licenseId, pathname);
  return pathname;
}

export function assertProgramPath(tenantId: string, licenseId: string, pathname: string) {
  const prefix = `tenants/${tenantId}/programs/${licenseId}/`;
  if (!pathname.startsWith(prefix) || pathname.includes("..") || pathname.includes("\\")) {
    throw new TenantScopeError("Blob path is outside the active tenant");
  }
}

function groupCast(rows: ProgramCast[]) {
  const casts: PublicProgram["casts"] = [];
  for (const row of rows) {
    let cast = casts.find((item) => item.name === row.castName);
    if (!cast) {
      cast = { name: row.castName, people: [] };
      casts.push(cast);
    }
    cast.people.push({ characterName: row.characterName, displayName: row.displayName, understudy: row.understudy });
  }
  return casts;
}

export type ProgramService = ReturnType<typeof createProgramService>;
