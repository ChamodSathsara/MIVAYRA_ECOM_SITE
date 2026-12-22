"use client";
import * as React from "react";
import { Dialog as D } from "radix-ui";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export const Dialog = D.Root;
export const DialogTrigger = D.Trigger;
export const DialogClose = D.Close;

export function DialogContent({ className, children, title, closeLabel = "Close", side, ...props }: React.ComponentProps<typeof D.Content> & { title: string; closeLabel?: string; side?: "left" | "right" }) {
  return (
    <D.Portal>
      <D.Overlay className="overlay fixed inset-0 z-50 bg-wine/55" />
      <D.Content
        aria-describedby={undefined}
        style={{ "--from": side === "left" ? "-100%" : "100%" } as React.CSSProperties}
        className={cn(
          "fixed z-50 flex flex-col bg-ivory text-charcoal shadow-2xl",
          side ? cn("sheet inset-y-0 w-[min(26rem,92vw)]", side === "left" ? "left-0" : "right-0") : "pop left-1/2 top-1/2 max-h-[90dvh] w-[min(40rem,94vw)] -translate-x-1/2 -translate-y-1/2",
          className,
        )}
        {...props}
      >
        <div className="flex items-center justify-between gap-4 border-b px-5 py-3">
          <D.Title className="font-display text-xl">{title}</D.Title>
          <D.Close className="-mr-2 grid size-11 place-items-center hover:bg-blush" aria-label={closeLabel}><X className="size-5" /></D.Close>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
      </D.Content>
    </D.Portal>
  );
}
