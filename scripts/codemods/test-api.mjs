#!/usr/bin/env node
// Rewrites `createApi({ ...30 stubs })` in API tests to `createTestApi({ ...used services })`.
// A stub is dropped when every method it defines returns a literal; anything else is kept.
import { readFileSync, writeFileSync } from "node:fs";

function closing(source, open) {
  const pairs = { "(": ")", "{": "}", "[": "]" };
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
    else if (char in pairs) stack.unshift(pairs[char]);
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

const LITERAL = /^(?:null|undefined|\[\]|false|true|\d+|"[^"]*"|\(\{[^(){}]*\}\)|\(\{[^()]*\}\))$/;

function trivial(value) {
  const match = /^\{([\s\S]*)\}\s+as\s+(?:never|unknown as \w+)$/.exec(value.trim());
  if (!match) return false;
  return splitTopLevel(match[1]).every((method) => {
    const body = /^\w+:\s*(?:async\s*)?\(\)\s*=>\s*([\s\S]+)$/.exec(method);
    return body !== null && LITERAL.test(body[1].trim());
  });
}

for (const file of process.argv.slice(2)) {
  let source = readFileSync(file, "utf8");
  let changed = false;
  for (let at = source.indexOf("createApi({"); at !== -1; at = source.indexOf("createApi({", at + 1)) {
    const open = at + "createApi(".length;
    const end = closing(source, open);
    const indent = /([ \t]*)[^\n]*$/.exec(source.slice(0, at))[1];
    const entries = splitTopLevel(source.slice(open + 1, end));
    const kept = entries.filter((entry) => {
      const match = /^(\w+):\s*([\s\S]*)$/.exec(entry);
      return !match || !trivial(match[2]);
    });
    const inner = kept.map((entry) => `${indent}  ${entry},`).join("\n");
    source = `${source.slice(0, at)}createTestApi({\n${inner}\n${indent}})${source.slice(end + 2)}`;
    changed = true;
  }
  if (!changed) continue;
  source = source.replace(/import \{ createApi \} from "@\/server\/api\/create-api";\n/, 'import { createTestApi } from "@/test/api";\n');
  writeFileSync(file, source);
  console.log(`rewrote ${file}`);
}
