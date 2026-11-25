"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Node, type JSONContent } from "@tiptap/core";

const assetNode = Node.create({
  name: "projectAsset",
  group: "block",
  atom: true,
  addAttributes() {
    return { assetId: { default: "" } };
  },
  renderHTML({ HTMLAttributes }) {
    return ["figure", { "data-asset-id": HTMLAttributes.assetId }, `Asset ${HTMLAttributes.assetId}`];
  },
});

const linkNode = Node.create({
  name: "projectLink",
  group: "block",
  atom: true,
  addAttributes() {
    return { linkId: { default: "" } };
  },
  renderHTML({ HTMLAttributes }) {
    return ["p", { "data-link-id": HTMLAttributes.linkId }, `Link ${HTMLAttributes.linkId}`];
  },
});

const needNode = Node.create({
  name: "projectNeed",
  group: "block",
  atom: true,
  addAttributes() {
    return { needId: { default: "" } };
  },
  renderHTML({ HTMLAttributes }) {
    return ["aside", { "data-need-id": HTMLAttributes.needId }, `Need ${HTMLAttributes.needId}`];
  },
});

export function PageEditor({
  doc,
  onChange,
}: {
  doc: JSONContent;
  onChange: (doc: JSONContent) => void;
}) {
  const editor = useEditor({
    extensions: [StarterKit, assetNode, linkNode, needNode],
    content: doc,
    immediatelyRender: false,
    onUpdate: ({ editor: current }) => {
      onChange(current.getJSON());
    },
  });

  return (
    <div className="rounded-lg border border-border p-3">
      <p className="mb-2 text-sm text-muted-foreground">Page editor</p>
      <EditorContent editor={editor} className="min-h-32 text-sm" />
    </div>
  );
}

export function insertNode(editorDoc: JSONContent, node: JSONContent) {
  return {
    type: "doc" as const,
    content: [...(editorDoc.content ?? []), node],
  };
}
