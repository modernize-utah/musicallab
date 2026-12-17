#!/usr/bin/env node
// Moves e2e specs onto e2e/fixtures.ts: drops the copied session helpers, the per-spec rating
// threshold changes, and the session cleanup, which the fixtures now own.
import { readFileSync, writeFileSync } from "node:fs";

function removeFunction(source, signature) {
  const start = source.indexOf(signature);
  if (start === -1) return source;
  const end = source.indexOf("\n}\n", start);
  return source.slice(0, start) + source.slice(end + 3).replace(/^\n/, "");
}

const SHARED_START = '    async function sponsor(showTitle: string, showPremise: string) {';
const SHARED_END = '    await expect(manager.getByText("This show is listed publicly.")).toBeVisible({ timeout: 45_000 });\n';

for (const file of process.argv.slice(2)) {
  let s = readFileSync(file, "utf8");

  s = s.replace(/^type Session = \{ userId: string; sessionToken: string \};\n\n?/m, "");
  for (const signature of ["async function createSession(", "async function applySession(", "async function json(", "async function upload("]) {
    s = removeFunction(s, signature);
  }

  // The nine specs that seed a listed show share one block byte for byte.
  const sharedAt = s.indexOf(SHARED_START);
  const sharedEnd = s.indexOf(SHARED_END);
  let listed = false;
  if (sharedAt !== -1 && sharedEnd !== -1 && s.slice(sharedAt, sharedEnd).includes("const { project } = await sponsor(title, premise);")) {
    const block = s.slice(sharedAt, sharedEnd + SHARED_END.length);
    if (block.includes('const { character }') && block.includes('"Beta 1"')) {
      s = s.slice(0, sharedAt) + "    const { staff, author, rater, title, restrictions, project, act, scene, song, character } = await seed.listedShow();\n" + s.slice(sharedEnd + SHARED_END.length);
      listed = true;
    }
  }
  if (listed) {
    s = s.replace(/^  const (staff|author|rater) = await createSession\(request, "(member|staff)"\);\n/gm, "");
    s = s.replace(/^  const (title|restrictions) = .*;\n/gm, "");
    for (const name of ["premise", "pdf", "audio"]) {
      const declaration = new RegExp(`^  const ${name} = .*;\\n`, "m");
      const uses = s.match(new RegExp(`\\b${name}\\b`, "g"))?.length ?? 0;
      if (uses === 1) s = s.replace(declaration, "");
    }
  }

  // Thresholds are seeded once in e2e/global.setup.ts.
  s = s.replace(/^\s*let previous: \{ minRatings: number; minAverage: number \} \| null = null;\n/m, "");
  s = s.replace(/^\s*previous = \(await json\(await page\.request\.get\("\/api\/bff\/platform\/rating-thresholds"\)\)\) as .*;\n/m, "");
  s = s.replace(/^\s*expect\(\(await page\.request\.put\("\/api\/bff\/platform\/rating-thresholds", \{ data: \{ minRatings: 1, minAverage: 4 \} \}\)\)\.ok\(\)\)\.toBeTruthy\(\);\n/m, "");

  // Sessions are deleted by the createSession fixture.
  s = s.replace(/^\s*const extra: Session\[\] = \[\];\n/m, "");
  s = s.replace(/^\s*extra\.push\([^)]*\);\n/gm, "");
  const tryAt = s.indexOf("\n  try {\n");
  const finallyAt = s.indexOf("\n  } finally {\n");
  if (tryAt !== -1 && finallyAt !== -1) {
    const close = s.indexOf("\n  }\n});", finallyAt);
    const body = s
      .slice(tryAt + "\n  try {\n".length, finallyAt + 1)
      .split("\n")
      .map((line) => (line.startsWith("  ") ? line.slice(2) : line))
      .join("\n");
    s = s.slice(0, tryAt + 1) + body + s.slice(close + "\n  }\n".length);
  }

  s = s.replace(/createSession\(request, /g, "createSession(");
  s = s.replace(/applySession\(page\.context\(\), (\w+)\.sessionToken\)/g, "applySession($1)");
  s = s.replace(/applySession\(page\.context\(\), (\w+)!\.sessionToken\)/g, "applySession($1!)");
  s = s.replace(/page\.locator\("#main"\)\.first\(\)/g, "main(page)");
  s = s.replace(/\bawait json\(/g, "await json(");

  const fixtures = ["test", "expect"];
  const used = (name) => new RegExp(`\\b${name}\\b`).test(s.replace(/^import .*$/gm, ""));
  if (used("createSession")) fixtures.push("createSession");
  if (used("applySession")) fixtures.push("applySession");
  if (listed) fixtures.push("seed");
  const stillRequest = /\brequest\./.test(s.replace(/page\.request\./g, ""));
  s = s.replace(/async \(\{ page, request \}\) =>/, `async ({ ${["page", ...(stillRequest ? ["request"] : []), ...fixtures.slice(2)].join(", ")} }) =>`);

  const imports = ["expect", "test"];
  for (const name of ["json", "main", "upload", "PDF", "AUDIO"]) if (used(name)) imports.push(name);
  const types = used("Session") ? ["type Session"] : [];
  s = s.replace(/^import \{[^}]*\} from "@playwright\/test";\n/m, `import { ${[...imports, ...types].join(", ")} } from "./fixtures";\n`);
  if (!/\brandomBytes\b/.test(s.replace(/^import .*$/gm, ""))) s = s.replace(/^import \{ randomBytes \} from "node:crypto";\n/m, "");

  writeFileSync(file, s);
  console.log(`${listed ? "listed " : "       "}${file}`);
}
