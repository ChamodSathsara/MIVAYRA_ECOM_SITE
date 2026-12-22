"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, LazyMotion, domAnimation, m, useReducedMotion } from "motion/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Img } from "@/components/image";
import { buttonVariants } from "@/components/ui/button";
import { Emblem } from "./emblem";
import { useStore } from "./provider";

type Slide = { id: string; title: string; text: string; cta: string; href: string; image: string };
export function HeroSlider({ slides }: { slides: Slide[] }) {
  const { t } = useStore();
  const [i, setI] = useState(0);
  const [touched, setTouched] = useState(false);
  const still = useReducedMotion();
  useEffect(() => {
    if (slides.length < 2 || touched || still) return;
    const id = setInterval(() => !document.hidden && setI((n) => (n + 1) % slides.length), 7000);
    return () => clearInterval(id);
  }, [slides.length, touched, still]);
  if (!slides.length) return null;
  const s = slides[i % slides.length];
  const go = (d: number) => { setTouched(true); setI((n) => (n + d + slides.length) % slides.length); };
  return (
    <section aria-roledescription={slides.length > 1 ? "carousel" : undefined} aria-label={t("home.shopCollection")} onPointerEnter={() => setTouched(true)} className="on-dark relative isolate overflow-hidden bg-burgundy text-ivory">
      <LazyMotion features={domAnimation}>
        <AnimatePresence initial={false}>
          <m.div key={s.id} className="absolute inset-0 -z-20" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 1 }}>
            <Img src={s.image} alt="" fill preload={i === 0} fetchPriority={i === 0 ? "high" : "auto"} sizes="100vw" className="object-cover" />
          </m.div>
        </AnimatePresence>
      </LazyMotion>
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-wine/95 via-wine/60 to-wine/25 md:bg-gradient-to-r md:from-wine/92 md:via-wine/60 md:to-wine/10" />
      <div className="wrap grid min-h-[min(44rem,82svh)] content-end gap-10 pb-14 pt-10 md:grid-cols-[1.15fr_1fr] md:content-center md:items-center md:py-16">
        <Emblem draw className="mx-auto w-[min(15rem,60vw)] text-gold md:order-2 md:w-full md:max-w-[30rem]" />
        <div aria-live={touched ? "polite" : "off"}>
          <h1 className="display max-w-[12ch] text-[clamp(2.75rem,7vw,5.75rem)] text-gold">{s.title}</h1>
          <p className="mt-5 max-w-md text-lg">{s.text}</p>
          <Link href={s.href} className={buttonVariants({ variant: "gold", size: "lg", className: "mt-8" })}>{s.cta}</Link>
        </div>
      </div>
      {slides.length > 1 && (
        <div className="absolute bottom-3 right-20 flex text-gold md:bottom-6 md:right-28">
          <button className="grid size-11 place-items-center hover:bg-gold hover:text-wine" aria-label={t("list.prev")} onClick={() => go(-1)}><ChevronLeft /></button>
          <button className="grid size-11 place-items-center hover:bg-gold hover:text-wine" aria-label={t("list.next")} onClick={() => go(1)}><ChevronRight /></button>
        </div>
      )}
    </section>
  );
}
