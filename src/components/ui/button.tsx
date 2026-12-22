import * as React from "react";
import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[2px] font-medium transition-colors duration-200 disabled:opacity-50 [&_svg]:size-[1.15em] [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-burgundy text-gold hover:bg-wine",
        gold: "bg-gold text-wine hover:bg-[#f3dfb1]",
        outline: "border border-burgundy text-burgundy hover:bg-burgundy hover:text-gold",
        "outline-gold": "border border-gold/70 text-gold hover:bg-gold hover:text-wine",
        subtle: "bg-blush text-burgundy hover:bg-[#edd7cd]",
        ghost: "text-burgundy hover:bg-blush",
        danger: "bg-danger text-white hover:bg-[#861023]",
        whatsapp: "bg-[#0b6b52] text-white hover:bg-[#08543f]",
      },
      size: { default: "min-h-11 px-6 text-base", sm: "min-h-9 px-3.5 text-[0.95rem]", lg: "min-h-13 px-8 text-lg", icon: "size-11" },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export function Button({ className, variant, size, asChild, ...props }: React.ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "button";
  return <Comp data-slot="button" className={cn(buttonVariants({ variant, size }), className)} {...(asChild ? {} : { type: props.type ?? "button" })} {...props} />;
}
