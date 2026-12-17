import { CheckCircle2Icon, CircleIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The owner and the project manager must both sign off on some steps. Shows where each one
 * stands, such as "Owner accepted" or "Project manager has not confirmed", with the caller's actions.
 */
export function DualConfirmation({
  verb,
  owner,
  manager,
  className,
  children,
}: {
  verb: "accepted" | "confirmed";
  owner: boolean;
  manager: boolean;
  className?: string;
  children?: React.ReactNode;
}) {
  const rows = [
    { who: "Owner", done: owner },
    { who: "Project manager", done: manager },
  ];
  return (
    <div className={cn("flex flex-col gap-3 rounded-lg border border-border p-4", className)}>
      <ul className="flex flex-col gap-1 text-sm">
        {rows.map(({ who, done }) => (
          <li key={who} className="flex items-center gap-2">
            {done ? (
              <CheckCircle2Icon className="size-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            ) : (
              <CircleIcon className="size-4 text-muted-foreground" aria-hidden="true" />
            )}
            <span>{done ? `${who} ${verb}` : `${who} has not ${verb === "accepted" ? "accepted" : "confirmed"}`}</span>
          </li>
        ))}
      </ul>
      {children ? <div className="flex flex-wrap gap-2">{children}</div> : null}
    </div>
  );
}
