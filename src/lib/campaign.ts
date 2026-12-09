export const PERK_TYPES = ["sponsorship_productions", "tickets", "early_demos", "cast_recording", "backstage", "qa_session"] as const;

export type PerkType = (typeof PERK_TYPES)[number];

export const PERK_LABELS: Record<PerkType, string> = {
  sponsorship_productions: "Sponsorship of productions",
  tickets: "Tickets",
  early_demos: "Early demos",
  cast_recording: "Cast recording",
  backstage: "Backstage",
  qa_session: "Question session",
};

export const FUNDRAISER_STATEMENT = "Musical Lab runs this fundraiser. Musical Lab is a nonprofit subsidiary of Modernize Utah.";

export const CHECKOUT_STATEMENT = "Checkout arrives through Zeffy. This page does not charge a card.";
