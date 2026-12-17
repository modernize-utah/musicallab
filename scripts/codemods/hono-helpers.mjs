// One-off codemod: replace per-file Hono helpers with src/server/api/hono-helpers.ts.
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const dir = "src/server/api";
const files = readdirSync(dir).filter((f) => f.endsWith("-routes.ts"));

for (const file of files) {
  const path = join(dir, file);
  let src = readFileSync(path, "utf8");
  const before = src;
  const imports = new Set();

  src = src.replace(/^type Env = \{ Variables: \{ actor: Actor \} \};\n\n?/m, () => {
    imports.add("type ApiEnv");
    return "";
  });
  src = src.replace(/Hono<Env>/g, "Hono<ApiEnv>");

  src = src.replace(/^function caught\(error: unknown\) \{\n[\s\S]*?\n\}\n\n?/m, () => {
    imports.add("caught");
    return "";
  });

  const missing = src.match(/^function missing\(\) \{\n\s*return Response\.json\(\{ error: "(Project|Production) was not found" \}, \{ status: 404 \}\);\n\}\n\n?/m);
  if (missing) {
    const helper = missing[1] === "Project" ? "missingProject" : "missingProduction";
    src = src.replace(missing[0], "");
    src = src.replace(/\bmissing\(\)/g, `${helper}()`);
    imports.add(helper);
  }

  if (src === before) continue;

  if (!/\bActor\b/.test(src.replace(/^import .*$/gm, ""))) {
    src = src.replace(/^import type \{ Actor \} from "@\/server\/auth\/actor";\n/m, "");
  }
  const body = src.replace(/^import .*$/gm, "");
  src = src.replace(/^import \{ ([^}]+) \} from "@\/server\/tenancy\/errors";\n/m, (line, names) => {
    const kept = names.split(",").map((n) => n.trim()).filter((n) => new RegExp(`\\b${n}\\b`).test(body));
    return kept.length ? `import { ${kept.join(", ")} } from "@/server/tenancy/errors";\n` : "";
  });

  const importLine = `import { ${[...imports].sort((a, b) => a.replace("type ", "").localeCompare(b.replace("type ", ""))).join(", ")} } from "@/server/api/hono-helpers";\n`;
  src = src.replace(/^(import [^\n]*\n)(?!import)/m, `$1${importLine}`);
  writeFileSync(path, src);
  console.log(`updated ${file}: ${[...imports].join(", ")}`);
}
