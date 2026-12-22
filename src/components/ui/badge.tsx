import { cn } from "@/lib/utils";
const tones = { neutral: "bg-blush text-charcoal", ok: "bg-[#dcebe2] text-[#1f5136]", warn: "bg-[#f7e6bd] text-[#6a4a0c]", bad: "bg-[#f6d9dc] text-[#86152a]", brand: "bg-burgundy text-gold" };
export type Tone = keyof typeof tones;
export const Badge = ({ tone = "neutral", className, children }: { tone?: Tone; className?: string; children: React.ReactNode }) => (
  <span className={cn("inline-block whitespace-nowrap rounded-[2px] px-2 py-0.5 text-sm font-medium", tones[tone], className)}>{children}</span>
);
