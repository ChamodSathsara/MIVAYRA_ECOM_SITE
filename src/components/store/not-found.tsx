"use client";
import Link from "next/link";
import { Emblem } from "./emblem";
import { useStore } from "./provider";
import { buttonVariants } from "@/components/ui/button";

export function NotFoundView() {
  const { t, to } = useStore();
  return <div className="wrap py-24 text-center"><Emblem className="mx-auto h-20 w-auto text-burgundy" /><h1 className="display mt-8 text-4xl sm:text-5xl">{t("404.title")}</h1><p className="mt-4 text-muted">{t("404.text")}</p><Link href={to("/shop")} className={buttonVariants({ className: "mt-8" })}>{t("nav.shop")}</Link></div>;
}
