// Replaces each view's own <main> with PageContainer (or PublicPage for standalone pages)
// and single-line h1 elements with PageHeader.
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const dir = "src/components/views";
const publicViews = new Set(["ticket-sale.tsx", "payment-return.tsx"]);
const mainOpen = /<main id="main" className="mx-auto flex w-full (max-w-\w+) flex-col[^"]*">/;
const h1 = /<h1 className="text-(?:2xl|3xl) font-semibold(?: tracking-tight)?">(.+?)<\/h1>/g;

for (const file of readdirSync(dir).filter((name) => name.endsWith(".tsx") && !name.endsWith(".test.tsx"))) {
  const path = join(dir, file);
  let source = readFileSync(path, "utf8");
  const before = source;
  const names = new Set();

  const open = source.match(mainOpen);
  if (open) {
    const size = open[1] === "max-w-xl" ? ' size="narrow"' : "";
    const tag = publicViews.has(file) ? "PublicPage" : "PageContainer";
    names.add(tag);
    source = source.replace(mainOpen, `<${tag}${size}>`).replace("</main>", `</${tag}>`);
  }

  source = source.replace(h1, (_match, content) => {
    names.add("PageHeader");
    const title = content.startsWith("{") && content.endsWith("}") ? content : JSON.stringify(content);
    return `<PageHeader title=${title.startsWith("{") ? title : `{${title}}`} />`;
  });

  if (source === before) continue;
  const imports = [...names].sort().join(", ");
  const lines = source.split("\n");
  let last = -1;
  lines.forEach((line, index) => {
    if (line.startsWith("import ")) last = index;
  });
  lines.splice(last + 1, 0, `import { ${imports} } from "@/components/common/page";`);
  writeFileSync(path, lines.join("\n"));
  console.log(`${file}: ${imports}`);
}
