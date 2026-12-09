export const MATERIAL_KINDS = [
  "scene",
  "song",
  "character_sketch",
  "artwork",
  "theme",
  "note",
  "link",
  "file",
] as const;

export type MaterialKind = (typeof MATERIAL_KINDS)[number];

export const materialLabels: Record<MaterialKind, string> = {
  scene: "Scene",
  song: "Song",
  character_sketch: "Character sketch",
  artwork: "Artwork",
  theme: "Theme",
  note: "Note",
  link: "Link",
  file: "File",
};
