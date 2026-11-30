import { forwardRef, useId, type InputHTMLAttributes } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, id, className = "", "aria-describedby": describedBy, ...props },
  ref,
) {
  const fallbackId = useId();
  const inputId = id ?? props.name ?? fallbackId;
  const errorId = `${inputId}-error`;
  const descriptionIds = [describedBy, error ? errorId : null].filter(Boolean).join(" ");
  return (
    <div className="grid gap-2 text-sm font-medium text-[var(--ink)]">
      <label htmlFor={inputId}>{label}</label>
      <input
        ref={ref}
        id={inputId}
        className={`min-h-12 w-full rounded-xl border bg-white px-4 text-base outline-none transition placeholder:text-slate-400 focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--primary-ring)] ${error ? "border-red-400" : "border-[var(--border)]"} ${className}`}
        aria-invalid={Boolean(error)}
        aria-describedby={descriptionIds || undefined}
        {...props}
      />
      {error ? <span id={errorId} className="text-xs font-normal text-red-600">{error}</span> : null}
    </div>
  );
});

