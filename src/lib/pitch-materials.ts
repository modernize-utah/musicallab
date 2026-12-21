import { materialLabels, type MaterialKind } from "@/lib/pitch-kinds";

type NamedMaterial = {
  id: string;
  kind: MaterialKind;
  title: string;
};

/** Accessible name for a material. Duplicate titles get a 1-based index. */
export function materialAccessName(material: NamedMaterial, materials: NamedMaterial[]) {
  const base = material.title.trim() || materialLabels[material.kind];
  const twins = materials.filter((item) => (item.title.trim() || materialLabels[item.kind]) === base);
  if (twins.length < 2) return base;
  return `${base} (${twins.findIndex((item) => item.id === material.id) + 1})`;
}
