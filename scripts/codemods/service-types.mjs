// One-off codemod: use the named XService types instead of ReturnType<typeof createXService>.
import { readFileSync, writeFileSync } from "node:fs";

for (const path of process.argv.slice(2)) {
  let src = readFileSync(path, "utf8");
  const aliases = [...src.matchAll(/^type (\w+) = ReturnType<typeof create(\w+Service)>;\n\n?/gm)];
  for (const [line, alias, name] of aliases) {
    src = src.replace(line, "");
    if (alias !== name) src = src.replace(new RegExp(`\\b${alias}\\b`, "g"), name);
  }
  src = src.replace(/ReturnType<typeof create(\w+Service)>/g, "$1");
  src = src.replace(/\bcreate(\w+Service)\b(?=[^\n]*\} from)/g, (match, name, offset) => {
    const lineStart = src.lastIndexOf("\n", offset) + 1;
    return src.slice(lineStart, offset).startsWith("import type") ? name : match;
  });
  writeFileSync(path, src);
}
