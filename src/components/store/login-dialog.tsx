"use client";
import Image from "next/image";
import Link from "next/link";
import { Dialog as D } from "radix-ui";
import { Lock, X } from "lucide-react";
import { LoginForm } from "./account";
import { useStore } from "./provider";

/** Asks a signed-out shopper to sign in before checkout: a photo on the left, the sign-in form on the right. */
export function LoginDialog({ open, onOpenChange, next }: { open: boolean; onOpenChange: (open: boolean) => void; next: string }) {
  const { t, to, me } = useStore();
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="overlay fixed inset-0 z-50 bg-wine/60 backdrop-blur-[2px]" />
        <D.Content aria-describedby={undefined} className="pop fixed left-1/2 top-1/2 z-50 grid max-h-[92dvh] w-[min(56rem,94vw)] -translate-x-1/2 -translate-y-1/2 overflow-hidden bg-ivory text-charcoal shadow-2xl md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <div className="relative hidden md:block">
            <Image src="/seed/hero-burgundy.jpg" alt="" fill sizes="(min-width: 768px) 420px, 0px" className="object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-wine/85 via-wine/20 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-8 text-ivory">
              <p className="font-display text-3xl leading-tight">{t("login.sideTitle")}</p>
              <p className="mt-2 text-ivory/85">{t("login.sideText")}</p>
            </div>
          </div>
          <div className="min-h-0 overflow-y-auto p-6 sm:p-9">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="flex items-center gap-2 text-sm uppercase tracking-[0.16em] text-gold-deep"><Lock className="size-4" aria-hidden />{t("login.secure")}</p>
                <D.Title className="display mt-2 text-3xl">{t("login.title")}</D.Title>
              </div>
              <D.Close className="-mr-3 -mt-2 grid size-11 shrink-0 place-items-center hover:bg-blush" aria-label={t("login.close")}><X className="size-5" /></D.Close>
            </div>
            <p className="mb-6 mt-2 text-muted">{t("login.text")}</p>
            <LoginForm google={me.google} next={next} compact />
            <p className="mt-5 border-t pt-5 text-center">{t("account.noAccount")} <Link className="link font-medium text-burgundy" href={`${to("/account/register")}?next=${encodeURIComponent(next)}`} onClick={() => onOpenChange(false)}>{t("account.register")}</Link></p>
          </div>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
