// Replaces a view's top-level `mx-auto ... max-w-*` wrapper div with PageContainer.
// Only the element directly after `return (` is changed; its closing tag is found by indentation.
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const dir = "src/components/views";
const open = /^(\s*)<div className="mx-auto flex w-full (max-w-\w+) flex-col gap-\d+(?: px-\d+ py-\d+)?">$/;
const sizes = { "max-w-xl": ' size="narrow"', "max-w-3xl": "", "max-w-5xl": ' size="wide"' };

for (const file of readdirSync(dir).filter((name) => name.endsWith(".tsx") && !name.endsWith(".test.tsx"))) {
  const path = join(dir, file);
  const lines = readFileSync(path, "utf8").split("\n");
  let changed = false;
  for (let index = 1; index < lines.length; index += 1) {
    const match = lines[index].match(open);
    if (!match || !lines[index - 1].trim().endsWith("return (")) continue;
    const indent = match[1];
    const close = lines.findIndex((line, at) => at > index && line === `${indent}</div>`);
    if (close < 0 || lines[close + 1]?.trim() !== ");") continue;
    lines[index] = `${indent}<PageContainer${sizes[match[2]] ?? ""}>`;
    lines[close] = `${indent}</PageContainer>`;
    changed = true;
  }
  if (!changed) continue;
  let source = lines.join("\n");
  if (/import \{([^}]*)\} from "@\/components\/common\/page";/.test(source)) {
    source = source.replace(/import \{([^}]*)\} from "@\/components\/common\/page";/, (_m, names) => {
      const set = new Set(names.split(",").map((name) => name.trim()).filter(Boolean));
      set.add("PageContainer");
      return `import { ${[...set].sort().join(", ")} } from "@/components/common/page";`;
    });
  } else {
    const all = source.split("\n");
    let last = -1;
    all.forEach((line, at) => {
      if (line.startsWith("import ")) last = at;
    });
    all.splice(last + 1, 0, 'import { PageContainer } from "@/components/common/page";');
    source = all.join("\n");
  }
  writeFileSync(path, source);
  console.log(file);
}
