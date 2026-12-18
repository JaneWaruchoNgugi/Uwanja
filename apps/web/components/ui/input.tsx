import type { ComponentProps } from "react";
import { cn } from "@/lib/utils/cn";

export function Input({ className, type, ...props }: ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-11 w-full rounded-md border border-line bg-night px-3 text-sm text-ink placeholder:text-ink-faint transition-colors outline-none focus-visible:border-volt focus-visible:ring-2 focus-visible:ring-volt/30 aria-invalid:border-signal disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}
