"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { findGifts, type GiftAnswer } from "@/lib/gift-finder";
import { ProductGrid } from "./bits";
import { useStore } from "./provider";
import type { CatalogItem } from "@/server/data";

export function GiftFinder({ questions, products }: { questions: { id: string; textEn: string; textSi: string | null; options: GiftAnswer[] }[]; products: CatalogItem[] }) {
  const { t, tx, to } = useStore();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<(GiftAnswer | null)[]>([]);
  const done = step >= questions.length;
  const results = useMemo(() => (done ? findGifts(products, answers.filter((a) => !!a)) : []), [done, products, answers]);
  const next = (a: GiftAnswer | null) => { setAnswers([...answers.slice(0, step), a]); setStep(step + 1); };
  if (done)
    return (
      <div className="mt-10">
        <h2 className="display text-3xl sm:text-4xl" tabIndex={-1}>{results.length ? t("finder.results") : t("finder.none")}</h2>
        <div className="mt-8"><ProductGrid items={results} /></div>
        <div className="mt-10 flex flex-wrap gap-3"><Button variant="outline" onClick={() => { setStep(0); setAnswers([]); }}>{t("finder.again")}</Button><Link href={to("/gift-box")} className={buttonVariants()}>{t("home.buildBox")}</Link></div>
      </div>
    );
  const q = questions[step];
  return (
    <div className="mt-10 max-w-3xl">
      <p className="text-muted" aria-live="polite">{t("finder.step", { n: step + 1, m: questions.length })}</p>
      <progress className="mt-2 h-1 w-full appearance-none [&::-moz-progress-bar]:bg-burgundy [&::-webkit-progress-bar]:bg-blush [&::-webkit-progress-value]:bg-burgundy" value={step} max={questions.length} aria-hidden />
      <h2 className="display mt-6 text-4xl">{tx(q.textEn, q.textSi)}</h2>
      <div className="mt-7 grid gap-3 sm:grid-cols-2">{q.options.map((o) => <button key={o.labelEn} onClick={() => next(o)} className="min-h-16 border border-[#cdb9af] bg-white px-5 text-left text-lg hover:border-burgundy hover:bg-burgundy hover:text-gold">{tx(o.labelEn, o.labelSi)}</button>)}</div>
      <div className="mt-6 flex gap-6">{step > 0 && <button className="link min-h-11" onClick={() => setStep(step - 1)}>{t("finder.back")}</button>}<button className="link min-h-11" onClick={() => next(null)}>{t("finder.skip")}</button></div>
    </div>
  );
}
