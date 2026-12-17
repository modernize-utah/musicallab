#!/usr/bin/env node
// Rewrites `readJson<T>(await fetch(url, init))` to `apiFetch<T>(url, init)`.
// Only rewrites init objects made of `method`, a JSON content-type header, and `body`; anything else is reported.
import { readFileSync, writeFileSync } from "node:fs";

function closing(source, open) {
  const pairs = { "(": ")", "{": "}", "[": "]", "<": ">" };
  const stack = [pairs[source[open]]];
  let quote = null;
  for (let index = open + 1; index < source.length; index += 1) {
    const char = source[index];
    if (quote) {
      if (char === "\\") index += 1;
      else if (char === quote) quote = null;
      continue;
    }
    if (char === '"' || char === "'" || char === "`") quote = char;
    else if (char === "=" && source[index + 1] === ">") index += 1;
    else if ("({[".includes(char) || (char === "<" && stack[0] === ">")) stack.unshift(pairs[char]);
    else if (char === stack[0]) {
      stack.shift();
      if (stack.length === 0) return index;
    }
  }
  return -1;
}

function splitTopLevel(text) {
  const parts = [];
  let depth = 0;
  let quote = null;
  let start = 0;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quote) {
      if (char === "\\") index += 1;
      else if (char === quote) quote = null;
      continue;
    }
    if (char === '"' || char === "'" || char === "`") quote = char;
    else if ("({[".includes(char)) depth += 1;
    else if (")}]".includes(char)) depth -= 1;
    else if (char === "," && depth === 0) {
      parts.push(text.slice(start, index));
      start = index + 1;
    }
  }
  parts.push(text.slice(start));
  return parts.map((part) => part.trim()).filter(Boolean);
}

function rewriteInit(init) {
  const body = init.trim();
  if (!body.startsWith("{") || closing(body, 0) !== body.length - 1) return null;
  const entries = splitTopLevel(body.slice(1, -1));
  const out = [];
  for (const entry of entries) {
    const match = /^(\w+)\s*:\s*([\s\S]*)$/.exec(entry) ?? /^(\w+)$/.exec(entry);
    if (!match) return null;
    const [, key, value = key] = match;
    if (key === "method") out.push(`method: ${value}`);
    else if (key === "headers") {
      if (!/^\{\s*["']content-type["']\s*:\s*["']application\/json["']\s*,?\s*\}$/i.test(value)) return null;
    } else if (key === "body") {
      const json = /^JSON\.stringify\(([\s\S]*)\)$/.exec(value);
      if (json && closing(value, "JSON.stringify".length) === value.length - 1) out.push(`body: ${json[1].trim()}`);
      else out.push(`body: ${value}`);
    } else return null;
  }
  return out.length ? `{ ${out.join(", ")} }` : "";
}

for (const file of process.argv.slice(2)) {
  let source = readFileSync(file, "utf8");
  let changed = false;
  let from = 0;
  for (;;) {
    const at = source.indexOf("readJson", from);
    if (at === -1) break;
    from = at + 1;
    let cursor = at + "readJson".length;
    let generic = "";
    if (source[cursor] === "<") {
      const end = closing(source, cursor);
      generic = source.slice(cursor, end + 1);
      cursor = end + 1;
    }
    if (source[cursor] !== "(") continue;
    const outerEnd = closing(source, cursor);
    const inner = source.slice(cursor + 1, outerEnd).trim().replace(/,$/, "");
    const call = /^await fetch\(/.exec(inner);
    if (!call) continue;
    const fetchOpen = inner.indexOf("(");
    if (closing(inner, fetchOpen) !== inner.length - 1) continue;
    const args = splitTopLevel(inner.slice(fetchOpen + 1, -1));
    let replacement;
    if (args.length === 1) replacement = `apiFetch${generic}(${args[0]})`;
    else if (args.length === 2) {
      const init = rewriteInit(args[1]);
      if (init === null) {
        console.warn(`skip ${file}:${source.slice(0, at).split("\n").length}`);
        continue;
      }
      replacement = init ? `apiFetch${generic}(${args[0]}, ${init})` : `apiFetch${generic}(${args[0]})`;
    } else continue;
    source = source.slice(0, at) + replacement + source.slice(outerEnd + 1);
    changed = true;
  }
  if (!changed) continue;
  source = source.replace(/(\s*)(await\s+)?apiFetch/g, "$1$2apiFetch");
  if (!/\breadJson\b/.test(source.replace(/import[^;]*from "@\/lib\/api";/, ""))) {
    source = source.replace(/import \{ readJson \} from "@\/lib\/api";/, 'import { apiFetch } from "@/lib/api";');
  } else if (!/\bapiFetch\b[^(]*from "@\/lib\/api"/.test(source)) {
    source = source.replace(/import \{ readJson \} from "@\/lib\/api";/, 'import { apiFetch, readJson } from "@/lib/api";');
  }
  source = source.replace(/import \{ apiFetch, readJson \} from "@\/lib\/api";/, (match) =>
    /\breadJson\(/.test(source) ? match : 'import { apiFetch } from "@/lib/api";',
  );
  writeFileSync(file, source);
  console.log(`rewrote ${file}`);
}
