import { forwardRef, useId, type SelectHTMLAttributes } from "react";

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  error?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, error, id, className = "", children, "aria-describedby": describedBy, ...props },
  ref,
) {
  const fallbackId = useId();
  const selectId = id ?? props.name ?? fallbackId;
  const errorId = `${selectId}-error`;
  const descriptionIds = [describedBy, error ? errorId : null].filter(Boolean).join(" ");
  return (
    <div className="grid gap-2 text-sm font-medium text-[var(--ink)]">
      <label htmlFor={selectId}>{label}</label>
      <select
        ref={ref}
        id={selectId}
        className={`min-h-12 rounded-xl border bg-white px-4 text-base outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--primary-ring)] ${error ? "border-red-400" : "border-[var(--border)]"} ${className}`}
        aria-invalid={Boolean(error)}
        aria-describedby={descriptionIds || undefined}
        {...props}
      >
        {children}
      </select>
      {error ? <span id={errorId} className="text-xs font-normal text-red-600">{error}</span> : null}
    </div>
  );
});

