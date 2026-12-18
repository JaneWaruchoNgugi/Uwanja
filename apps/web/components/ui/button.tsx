import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils/cn";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap font-display font-bold tracking-wide transition-[background,color,box-shadow,transform] duration-150 outline-none focus-visible:ring-2 focus-visible:ring-volt focus-visible:ring-offset-2 focus-visible:ring-offset-night disabled:pointer-events-none disabled:opacity-50 active:translate-y-px [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "btn-neon hover:brightness-110",
        violet: "btn-violet hover:brightness-110",
        gold: "bg-gold text-night hover:bg-gold-bright",
        outline: "border border-line bg-transparent text-ink hover:border-ink-muted hover:bg-raised",
        ghost: "text-ink-muted hover:bg-raised hover:text-ink",
        subtle: "bg-raised text-ink hover:bg-line",
        danger: "bg-signal text-white hover:bg-signal/90",
        link: "text-volt underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 rounded-lg px-4 text-base",
        sm: "h-8 rounded-md px-3 text-sm",
        lg: "h-12 rounded-xl px-6 text-lg",
        xl: "h-14 rounded-xl px-8 text-2xl",
        icon: "size-10 rounded-md",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "button";
  return <Comp data-slot="button" className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}

export { buttonVariants };
