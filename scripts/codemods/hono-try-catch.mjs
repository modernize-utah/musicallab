// One-off codemod: createApi maps domain errors in app.onError, so per-route try/catch is redundant.
import { readFileSync, writeFileSync } from "node:fs";

const block = /^([ \t]*)try \{\n([\s\S]*?)\n\1\} catch \(error\) \{\n\1  return caught\(error\);\n\1\}\n/gm;

for (const path of process.argv.slice(2)) {
  let src = readFileSync(path, "utf8");
  let count = 0;
  src = src.replace(block, (_match, indent, body) => {
    count += 1;
    const dedented = body
      .split("\n")
      .map((line) => (line.startsWith(`${indent}  `) ? indent + line.slice(indent.length + 2) : line))
      .join("\n");
    return `${dedented}\n`;
  });
  if (!/\bcaught\(/.test(src)) {
    src = src.replace(/(import \{[^}]*?)\bcaught, /, "$1").replace(/, caught\b(?=[^}]*\} from "@\/server\/api\/hono-helpers")/, "");
  }
  writeFileSync(path, src);
  console.log(`${path}: removed ${count}, caught left: ${(src.match(/\bcaught\(/g) ?? []).length}`);
}
