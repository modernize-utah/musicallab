export const CREDIT_KINDS = ["book", "lyrics", "music", "arrangement", "other"] as const;

export type CreditKind = (typeof CREDIT_KINDS)[number];

export const creditLabels: Record<CreditKind, string> = {
  book: "Book",
  lyrics: "Lyrics",
  music: "Music",
  arrangement: "Arrangement",
  other: "Other",
};
