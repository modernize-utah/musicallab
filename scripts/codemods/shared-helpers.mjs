// One-off codemod: use src/server/ids.ts and src/server/db/row.ts instead of per-file copies.
import { readFileSync, writeFileSync } from "node:fs";
import { execSync } from "node:child_process";

const files = execSync("rg -l --glob '!src/generated/**' --glob '!src/app/api/bff/**' --glob '!src/server/mcp/**' 'function (createId|hashToken|text|number)\\(|createId as newId|createId[^\\n]*from \"@/server/db/scoped\"' src/server src/app", { encoding: "utf8" })
  .trim()
  .split("\n")
  .filter((f) => f && !f.endsWith("src/server/ids.ts") && !f.endsWith("src/server/db/row.ts") && !f.endsWith("src/server/db/scoped.ts"));

const helper = (name, body) => new RegExp(`^function ${name}\\([^)]*\\)(?:: \\w+)? \\{\\n${body}\\n\\}\\n\\n?`, "m");
const patterns = {
  createId: helper("createId", "  return `\\$\\{prefix\\}_\\$\\{randomBytes\\(12\\)\\.toString\\(\"base64url\"\\)\\}`;"),
  createIdCredit: helper("createId", "  return `credit_\\$\\{randomBytes\\(12\\)\\.toString\\(\"base64url\"\\)\\}`;"),
  hashToken: helper("hashToken", "  return createHash\\(\"sha256\"\\)\\.update\\(token\\)\\.digest\\(\"hex\"\\);"),
  text: helper("text", "  return typeof value === \"string\" \\? value : \"\";"),
  number: helper("number", "  return typeof value === \"number\" \\? value : 0;"),
};

function addImport(src, names, from) {
  const line = `import { ${names.join(", ")} } from "${from}";\n`;
  const lastImport = [...src.matchAll(/^import [\s\S]*?;\n/gm)].pop();
  if (!lastImport) return line + src;
  const at = lastImport.index + lastImport[0].length;
  return src.slice(0, at) + line + src.slice(at);
}

for (const path of files) {
  let src = readFileSync(path, "utf8");
  const before = src;
  const ids = new Set();
  const rows = new Set();

  if (patterns.createIdCredit.test(src)) {
    src = src.replace(patterns.createIdCredit, "").replace(/\bcreateId\(\)/g, 'createId("credit")');
    ids.add("createId");
  }
  if (patterns.createId.test(src)) {
    src = src.replace(patterns.createId, "");
    ids.add("createId");
  }
  if (patterns.hashToken.test(src)) {
    src = src.replace(patterns.hashToken, "");
    ids.add("hashToken");
  }
  for (const name of ["text", "number"]) {
    if (patterns[name].test(src)) {
      src = src.replace(patterns[name], "");
      rows.add(name);
    }
  }

  src = src.replace(/^import \{ createId as newId \} from "@\/server\/db\/scoped";\n/m, () => {
    ids.add("createId");
    return "";
  });
  if (ids.has("createId")) src = src.replace(/\bnewId\(/g, "createId(");

  src = src.replace(/^import \{ ([^}]*) \} from "@\/server\/db\/scoped";\n/m, (line, names) => {
    const list = names.split(",").map((n) => n.trim());
    if (!list.includes("createId")) return line;
    ids.add("createId");
    const kept = list.filter((n) => n !== "createId");
    return kept.length ? `import { ${kept.join(", ")} } from "@/server/db/scoped";\n` : "";
  });

  if (src === before) continue;

  const body = src.replace(/^import [\s\S]*?;\n/gm, "");
  src = src.replace(/^import \{ ([^}]*) \} from "node:crypto";\n/m, (_line, names) => {
    const kept = names.split(",").map((n) => n.trim()).filter((n) => new RegExp(`\\b${n}\\b`).test(body));
    return kept.length ? `import { ${kept.join(", ")} } from "node:crypto";\n` : "";
  });

  if (ids.size) src = addImport(src, [...ids].sort(), "@/server/ids");
  if (rows.size) src = addImport(src, [...rows].sort(), "@/server/db/row");
  writeFileSync(path, src);
  console.log(`${path}: ids=${[...ids].join(",")} row=${[...rows].join(",")}`);
}
