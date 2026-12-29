"use client";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Img } from "@/components/image";
import { useStore } from "./provider";
import type { GiftOpt } from "./gift-builder";

/** Box colour: the option's own colour, else a guess from its picture or name. */
function boxColour(o: GiftOpt, i: number) {
  if (o.colorHex) return o.colorHex;
  const s = `${o.image ?? ""} ${o.name}`.toLowerCase();
  if (/burgundy|wine|red/.test(s)) return "#6B1433";
  if (/ivory|cream|white|classic/.test(s)) return "#EFE6DA";
  if (/noir|black|grand/.test(s)) return "#1F1B1C";
  return ["#6B1433", "#EFE6DA", "#1F1B1C"][i % 3];
}

type Face = "front" | "back" | "left" | "right" | "top" | "bottom";
/** One face of a w × h × d block centred on its parent. */
function face(f: Face, w: number, h: number, d: number): CSSProperties {
  const size = { front: [w, h], back: [w, h], left: [d, h], right: [d, h], top: [w, d], bottom: [w, d] }[f];
  const turn = { front: `translateZ(${d / 2}px)`, back: `rotateY(180deg) translateZ(${d / 2}px)`, right: `rotateY(90deg) translateZ(${w / 2}px)`, left: `rotateY(-90deg) translateZ(${w / 2}px)`, top: `rotateX(90deg) translateZ(${h / 2}px)`, bottom: `rotateX(-90deg) translateZ(${h / 2}px)` }[f];
  return { position: "absolute", left: "50%", top: "50%", width: size[0], height: size[1], marginLeft: -size[0] / 2, marginTop: -size[1] / 2, transform: turn, backfaceVisibility: "hidden" };
}
const shade: Record<Face, number> = { front: 1, back: 0.8, left: 0.78, right: 0.88, top: 1.08, bottom: 0.6 };

/** A ribbon band running down the middle of a face. */
const Band = ({ colour, across }: { colour: string; across?: boolean }) => (
  <span aria-hidden className="absolute" style={{ background: `linear-gradient(${across ? "180deg" : "90deg"}, ${colour}, color-mix(in srgb, ${colour} 70%, white) 50%, ${colour})`, ...(across ? { left: 0, right: 0, top: "50%", height: "16%", transform: "translateY(-50%)" } : { top: 0, bottom: 0, left: "50%", width: "16%", transform: "translateX(-50%)" }), boxShadow: "0 0 3px rgb(0 0 0 / 0.25)" }} />
);

function Block({ w, h, d, colour, ribbon, faces, children }: { w: number; h: number; d: number; colour: string; ribbon: string | null; faces: Face[]; children?: Partial<Record<Face, ReactNode>> }) {
  return (
    <>
      {faces.map((f) => (
        <div key={f} style={{ ...face(f, w, h, d), background: colour, filter: `brightness(${shade[f]})`, boxShadow: "inset 0 0 0 1px rgb(0 0 0 / 0.12)", overflow: "hidden" }}>
          <span aria-hidden className="absolute inset-0 opacity-[0.07]" style={{ backgroundImage: "radial-gradient(rgb(0 0 0) 0.5px, transparent 0.6px)", backgroundSize: "4px 4px" }} />
          {ribbon && f !== "bottom" && <Band colour={ribbon} />}
          {ribbon && f === "top" && <Band colour={ribbon} across />}
          {children?.[f]}
        </div>
      ))}
    </>
  );
}

const Bow = ({ colour }: { colour: string }) => (
  <svg viewBox="0 0 120 80" aria-hidden className="absolute left-1/2 top-1/2 w-[62%] -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_2px_2px_rgb(0_0_0/0.35)]">
    <defs><linearGradient id="bow-g" x1="0" x2="1"><stop offset="0" stopColor={colour} /><stop offset="0.5" stopColor={`color-mix(in srgb, ${colour} 60%, white)`} /><stop offset="1" stopColor={colour} /></linearGradient></defs>
    <path d="M60 40 C40 8 6 10 10 32 C14 52 44 46 60 40Z M60 40 C80 8 114 10 110 32 C106 52 76 46 60 40Z" fill="url(#bow-g)" stroke="rgb(0 0 0 / 0.2)" />
    <path d="M56 44 L38 76 L48 72 L52 79 L60 46Z M64 44 L82 76 L72 72 L68 79 L60 46Z" fill="url(#bow-g)" stroke="rgb(0 0 0 / 0.2)" />
    <ellipse cx="60" cy="40" rx="9" ry="8" fill={colour} stroke="rgb(0 0 0 / 0.25)" />
  </svg>
);

export function GiftPreview({ box, boxIndex, wrap, card, toName, message, images }: { box: GiftOpt; boxIndex: number; wrap: GiftOpt | null; card: GiftOpt | null; toName: string; message: string; images: string[] }) {
  const { t } = useStore();
  const [open, setOpen] = useState(false);
  const [rot, setRot] = useState({ x: -24, y: -34 });
  const drag = useRef<{ x: number; y: number; rx: number; ry: number } | null>(null);
  // Lift the lid shortly after the preview first appears.
  useEffect(() => { const id = setTimeout(() => setOpen(true), 700); return () => clearTimeout(id); }, []);

  const colour = boxColour(box, boxIndex), ribbon = wrap?.colorHex ?? null;
  const w = Math.min(130 + box.maxItems * 9, 195), h = Math.round(w * 0.42), d = Math.round(w * 0.72), lid = Math.round(h * 0.34);
  const gold = !!card && /gold/i.test(card.name);

  return (
    <div className="grid items-center gap-8 overflow-hidden bg-blush/60 p-6 sm:p-8 md:grid-cols-[1.3fr_1fr]">
      <div>
        <div
          role="img"
          aria-label={t("gift.previewLabel")}
          className="relative mx-auto h-80 w-full max-w-md cursor-grab touch-none select-none active:cursor-grabbing"
          style={{ perspective: 1100 }}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, rx: rot.x, ry: rot.y }; }}
          onPointerMove={(e) => { const s = drag.current; if (s) setRot({ x: Math.max(-60, Math.min(5, s.rx - (e.clientY - s.y) * 0.4)), y: s.ry + (e.clientX - s.x) * 0.5 }); }}
          onPointerUp={() => { drag.current = null; }}
          onPointerCancel={() => { drag.current = null; }}
        >
          {/* soft floor shadow */}
          <span aria-hidden className="absolute left-1/2 top-[70%] h-10 w-[70%] -translate-x-1/2 rounded-[50%] bg-black/25 blur-xl" />
          <div className="absolute left-1/2 top-[60%]" style={{ transformStyle: "preserve-3d", transform: `rotateX(${rot.x}deg) rotateY(${rot.y}deg)` }}>
            {/* the box, open at the top */}
            <div style={{ position: "absolute", transformStyle: "preserve-3d" }}>
              <Block w={w} h={h} d={d} colour={colour} ribbon={ribbon} faces={["front", "back", "left", "right", "bottom"]} />
              {/* tissue and the pieces, seen through the open top */}
              <div style={{ ...face("top", w - 6, h, d - 6), transform: `rotateX(90deg) translateZ(${h / 2 - 8}px)`, background: "linear-gradient(135deg,#fbefe9,#f2d9d2)" }} className="grid grid-cols-3 place-content-center gap-1.5 p-3">
                {images.slice(0, 6).map((src, i) => <span key={i} className="relative block aspect-[4/5] overflow-hidden shadow-md" style={{ transform: `rotate(${(i % 2 ? 1 : -1) * (4 + i)}deg)` }}><Img src={src} alt="" fill sizes="60px" className="object-cover" /></span>)}
              </div>
            </div>
            {/* the lid */}
            <div style={{ position: "absolute", transformStyle: "preserve-3d", transition: "transform 900ms cubic-bezier(.3,1.4,.5,1)", transform: open ? `translate3d(0,${-h / 2 - lid / 2 - h * 0.7}px,${-d * 0.3}px) rotateX(-24deg)` : `translateY(${-h / 2 - lid / 2 + 4}px)` }}>
              <Block w={w + 8} h={lid} d={d + 8} colour={colour} ribbon={ribbon} faces={["front", "back", "left", "right", "top", "bottom"]}>{{ top: ribbon ? <Bow colour={ribbon} /> : null }}</Block>
            </div>
          </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-4 text-[0.95rem] text-muted">
          <span>{t("gift.previewHint")}</span>
          <button type="button" className="link text-burgundy" onClick={() => setOpen(!open)}>{open ? t("gift.closeLid") : t("gift.openLid")}</button>
        </div>
      </div>

      {card && (
        <div className="relative mx-auto w-full max-w-xs [perspective:900px]">
          {/* envelope behind the gold-edged card */}
          {gold && <span aria-hidden className="absolute inset-x-3 -bottom-4 top-10 -rotate-3 bg-[#e9dccb] shadow-md" />}
          <div className="relative min-h-60 rotate-2 p-6 shadow-[0_18px_30px_-12px_rgb(0_0_0/0.4)] transition-transform duration-500 [transform:rotateY(-8deg)] hover:[transform:rotateY(0deg)]" style={{ background: card.colorHex && !gold ? card.colorHex : "#FFF9F5", outline: gold ? "3px solid #C9A45C" : undefined, outlineOffset: gold ? -10 : undefined }}>
            <p className="font-display text-xl italic text-burgundy">{toName.trim() ? t("gift.cardFor", { name: toName.trim() }) : "\u00A0"}</p>
            <p className={`mt-4 whitespace-pre-line break-words font-display text-lg italic leading-relaxed ${message.trim() ? "text-charcoal" : "text-muted"}`}>{message.trim() || t("gift.cardBlank")}</p>
            <p aria-hidden className="mt-6 text-right font-display text-sm tracking-[0.3em] text-gold-deep">MIVAYRA</p>
          </div>
        </div>
      )}
    </div>
  );
}
