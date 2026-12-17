#!/usr/bin/env node
// Replace raw <select> elements in views with NativeSelect.
import { readFileSync, writeFileSync } from "node:fs";

const IMPORT = 'import { NativeSelect } from "@/components/common/native-select";';

for (const path of process.argv.slice(2)) {
  let source = readFileSync(path, "utf8");
  if (!source.includes("<select")) continue;
  let start = source.indexOf("<select");
  while (start !== -1) {
    let depth = 0;
    let end = start + "<select".length;
    for (; end < source.length; end++) {
      const char = source[end];
      if (char === "{") depth++;
      else if (char === "}") depth--;
      else if (char === ">" && depth === 0) break;
    }
    const attributes = source.slice(start + "<select".length, end).replace(/\s+className="[^"]*"/, "");
    source = `${source.slice(0, start)}<NativeSelect${attributes}>${source.slice(end + 1)}`;
    start = source.indexOf("<select", start);
  }
  source = source.replaceAll("</select>", "</NativeSelect>");
  if (!source.includes(IMPORT)) {
    const lines = source.split("\n");
    const lastImport = lines.findLastIndex((line) => line.startsWith("import "));
    lines.splice(lastImport + 1, 0, IMPORT);
    source = lines.join("\n");
  }
  writeFileSync(path, source);
  console.log(`updated ${path}`);
}
