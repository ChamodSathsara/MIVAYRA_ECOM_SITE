"use client";
import { ArrowDown, ArrowUp } from "lucide-react";
import { moveResource, toggleResource } from "@/server/actions/admin";
import { useAct } from "./kit";

export function MoveButtons({ resourceKey, id, first, last }: { resourceKey: string; id: string; first: boolean; last: boolean }) {
  const { busy, act } = useAct();
  const b = "grid size-9 place-items-center hover:bg-blush disabled:opacity-25";
  return <span className="inline-flex"><button className={b} disabled={busy || first} aria-label="Move up" onClick={() => act(() => moveResource(resourceKey, id, -1))}><ArrowUp className="size-4" /></button><button className={b} disabled={busy || last} aria-label="Move down" onClick={() => act(() => moveResource(resourceKey, id, 1))}><ArrowDown className="size-4" /></button></span>;
}
export function Toggle({ resourceKey, id, name, value, label }: { resourceKey: string; id: string; name: string; value: boolean; label: string }) {
  const { busy, act } = useAct();
  return <button role="switch" aria-checked={value} aria-label={label} disabled={busy} onClick={() => act(() => toggleResource(resourceKey, id, name, !value))} className="relative h-6 w-11 rounded-full bg-[#cdb9af] transition-colors aria-checked:bg-burgundy"><span className={`absolute top-1 size-4 rounded-full bg-white transition-[left] ${value ? "left-6" : "left-1"}`} /></button>;
}
