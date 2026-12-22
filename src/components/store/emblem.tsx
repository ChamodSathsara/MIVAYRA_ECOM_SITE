import { EMBLEM_PATH, EMBLEM_VIEWBOX, LOOP_LEFT, LOOP_RIGHT } from "./emblem-paths";
import { cn } from "@/lib/utils";

export function Emblem({ className, draw }: { className?: string; draw?: boolean }) {
  return (
    <svg viewBox={EMBLEM_VIEWBOX} className={cn(draw && "ribbon-draw overflow-visible", className)} aria-hidden="true" focusable="false">
      <path d={EMBLEM_PATH} fill="currentColor" fillRule="evenodd" pathLength={1} {...(draw ? { stroke: "currentColor", strokeWidth: 5 } : {})} />
    </svg>
  );
}
/** Clip paths in the shape of the emblem's two ribbon loops. Rendered once per page. */
export const LoopShapes = () => (
  <svg width="0" height="0" className="absolute" aria-hidden="true">
    <defs>
      <clipPath id="loop-l" clipPathUnits="objectBoundingBox"><path d={LOOP_LEFT} /></clipPath>
      <clipPath id="loop-r" clipPathUnits="objectBoundingBox"><path d={LOOP_RIGHT} /></clipPath>
    </defs>
  </svg>
);
