export type PitchDraftFields = {
  title: string;
  premise: string;
  outline: string;
  storyline: string;
  slug: string | null;
};

/** True when the local draft differs from the last saved pitch fields. */
export function pitchDraftDirty(saved: PitchDraftFields, draft: PitchDraftFields | null): boolean {
  if (!draft) return false;
  return (
    draft.title !== saved.title ||
    draft.premise !== saved.premise ||
    draft.outline !== saved.outline ||
    draft.storyline !== saved.storyline ||
    (draft.slug ?? "") !== (saved.slug ?? "")
  );
}
