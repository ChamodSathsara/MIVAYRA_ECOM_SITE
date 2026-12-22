"use client";
import { useEffect } from "react";
import { useStore } from "@/components/store/provider";
import { Button } from "@/components/ui/button";
export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  const { t } = useStore();
  useEffect(() => console.error(error), [error]);
  return <div className="wrap py-24 text-center"><h1 className="display text-4xl">{t("error.title")}</h1><p className="mt-4 text-muted">{t("error.text")}</p><Button className="mt-8" onClick={reset}>{t("error.retry")}</Button></div>;
}
