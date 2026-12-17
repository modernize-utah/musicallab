import { Badge } from "@/components/ui/badge";

type Tone = "neutral" | "success" | "warning" | "danger" | "info";

const toneClass: Record<Tone, string> = {
  neutral: "",
  success: "border-transparent bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  warning: "border-transparent bg-amber-500/15 text-amber-800 dark:text-amber-300",
  danger: "",
  info: "",
};

const toneVariant: Record<Tone, React.ComponentProps<typeof Badge>["variant"]> = {
  neutral: "outline",
  success: "outline",
  warning: "outline",
  danger: "destructive",
  info: "secondary",
};

/** A short status such as Draft, Published, Confirmed, or Paid. */
export function StatusBadge({ tone = "neutral", children }: { tone?: Tone; children: React.ReactNode }) {
  return (
    <Badge variant={toneVariant[tone]} className={toneClass[tone]}>
      {children}
    </Badge>
  );
}

/** Reads a status word and picks a tone for it. Unknown words are neutral. */
export function toneFor(status: string): Tone {
  const value = status.toLowerCase();
  if (["published", "paid", "accepted", "confirmed", "approved", "greenlit", "final", "done", "checked in"].includes(value)) return "success";
  if (["draft", "pending", "invited", "unpaid", "awaiting payment", "in review", "beta"].includes(value)) return "warning";
  if (["rejected", "void", "refused", "declined", "cancelled"].includes(value)) return "danger";
  return "neutral";
}

/** Turns a stored value such as "technical_rehearsal" into "Technical rehearsal". */
export function humanize(value: string): string {
  const words = value.replace(/[_-]+/g, " ").trim();
  return words ? words[0]!.toUpperCase() + words.slice(1) : words;
}
