export const NEED_CATEGORIES = ["performance", "writing", "music", "design", "other"] as const;

export type NeedCategory = (typeof NEED_CATEGORIES)[number];

export const FULFILLMENTS = ["owner", "lab_staff", "volunteer", "paid"] as const;

export type Fulfillment = (typeof FULFILLMENTS)[number];

export const MILESTONE_KINDS = ["general", "funding"] as const;

export type MilestoneKind = (typeof MILESTONE_KINDS)[number];

export type CashLine = {
  fulfillment: Fulfillment;
  quantity: number;
  rateCents: number;
  countsAsCash: boolean;
};

export function lineCash(line: CashLine) {
  if (line.fulfillment === "owner") {
    return 0;
  }
  const amount = Math.round(line.quantity * line.rateCents);
  if (!Number.isFinite(amount) || amount < 0) {
    return 0;
  }
  if (line.fulfillment === "paid") {
    return amount;
  }
  return line.countsAsCash ? amount : 0;
}

export function cashGoal(lines: CashLine[]) {
  return lines.reduce((sum, line) => sum + lineCash(line), 0);
}

export function estimateCents(lines: CashLine[]) {
  return lines.reduce((sum, line) => {
    if (line.fulfillment === "owner") {
      return sum;
    }
    const amount = Math.round(line.quantity * line.rateCents);
    return sum + (Number.isFinite(amount) && amount > 0 ? amount : 0);
  }, 0);
}

export function formatCents(cents: number) {
  const negative = cents < 0;
  const abs = Math.abs(Math.round(cents));
  return `${negative ? "-" : ""}$${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

export function providerUserIds(lines: Array<{ fulfillment: Fulfillment; providerUserId: string | null }>) {
  return [...new Set(lines.flatMap((line) => (line.fulfillment !== "owner" && line.providerUserId ? [line.providerUserId] : [])))];
}
