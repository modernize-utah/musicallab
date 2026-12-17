import { cn } from "@/lib/utils";

/** A labelled native checkbox. */
export function Checkbox({
  label,
  className,
  ...props
}: Omit<React.ComponentProps<"input">, "type"> & { label: React.ReactNode }) {
  return (
    <label className={cn("flex items-center gap-2 text-sm", className)}>
      <input
        type="checkbox"
        className="size-4 shrink-0 rounded border border-input accent-primary focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"
        {...props}
      />
      <span>{label}</span>
    </label>
  );
}

/** Groups related checkboxes or radios under a visible legend. */
export function CheckboxGroup({
  legend,
  className,
  children,
}: {
  legend: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset className={cn("flex flex-col gap-2", className)}>
      <legend className="mb-1 text-sm font-medium">{legend}</legend>
      {children}
    </fieldset>
  );
}
