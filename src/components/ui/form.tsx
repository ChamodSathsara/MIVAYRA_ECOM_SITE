import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = ({ className, ...p }: React.ComponentProps<"input">) => <input className={cn("field", className)} {...p} />;
export const Textarea = ({ className, ...p }: React.ComponentProps<"textarea">) => <textarea className={cn("field min-h-24", className)} {...p} />;
export const Select = ({ className, ...p }: React.ComponentProps<"select">) => <select className={cn("field pr-8", className)} {...p} />;

/** Label, control, hint and error, joined up for screen readers. */
export function Field({ label, hint, error, children, className }: { label: string; hint?: string; error?: string; children: React.ReactElement<{ id?: string; "aria-describedby"?: string; "aria-invalid"?: boolean }>; className?: string }) {
  const id = React.useId();
  const note = error || hint;
  return (
    <div className={className}>
      <label htmlFor={children.props.id ?? id} className="mb-1.5 block text-[0.95rem] font-medium">{label}</label>
      {React.cloneElement(children, { id: children.props.id ?? id, "aria-describedby": note ? `${id}-n` : undefined, "aria-invalid": error ? true : undefined })}
      {note && <p id={`${id}-n`} className={cn("mt-1.5 text-sm", error ? "text-danger" : "text-muted")}>{note}</p>}
    </div>
  );
}
export function Check({ label, hint, className, ...p }: React.ComponentProps<"input"> & { label: React.ReactNode; hint?: string }) {
  return (
    <label className={cn("flex min-h-11 items-start gap-3 py-2", className)}>
      <input type="checkbox" className="mt-1 size-5 shrink-0 accent-burgundy" {...p} />
      <span>{label}{hint && <span className="block text-sm text-muted">{hint}</span>}</span>
    </label>
  );
}
