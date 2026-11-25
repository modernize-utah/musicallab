import { generateHTML } from "@tiptap/html";
import StarterKit from "@tiptap/starter-kit";
import { Node, type JSONContent } from "@tiptap/core";
import { embedSrc } from "@/lib/embeds";
import type { AssetRecord, LinkRecord } from "@/server/content/content-service";
import type { NeedRecord } from "@/server/casting/casting-service";

type RenderContext = {
  assets: Array<AssetRecord & { url?: string }>;
  links: LinkRecord[];
  needs: NeedRecord[];
};

export function renderPageHtml(doc: JSONContent, context: RenderContext) {
  return generateHTML(doc, [
    StarterKit,
    Node.create({
      name: "projectAsset",
      group: "block",
      atom: true,
      addAttributes() {
        return { assetId: { default: "" } };
      },
      renderHTML({ HTMLAttributes }) {
        const asset = context.assets.find((item) => item.id === HTMLAttributes.assetId);
        return ["figure", {}, ["img", { src: asset?.url || "", alt: asset?.label || "Project asset" }]];
      },
    }),
    Node.create({
      name: "projectLink",
      group: "block",
      atom: true,
      addAttributes() {
        return { linkId: { default: "" } };
      },
      renderHTML({ HTMLAttributes }) {
        const link = context.links.find((item) => item.id === HTMLAttributes.linkId);
        const src = link && link.embeddable ? embedSrc(link.url, link.provider) : null;
        if (src) {
          return ["iframe", { src, title: link?.label || "Embedded link" }];
        }
        return ["a", { href: link?.url || "#", rel: "noreferrer" }, link?.label || link?.url || "Link"];
      },
    }),
    Node.create({
      name: "projectNeed",
      group: "block",
      atom: true,
      addAttributes() {
        return { needId: { default: "" } };
      },
      renderHTML({ HTMLAttributes }) {
        const need = context.needs.find((item) => item.id === HTMLAttributes.needId);
        return ["aside", {}, ["strong", {}, need?.title || "Need"]];
      },
    }),
  ]);
}
