import { useState } from "react";
import { Html } from "@react-three/drei";
import { cn } from "@/lib/utils";

export interface HotspotItem {
  label: string;
  value: string;
}

interface HotspotPinProps {
  position: [number, number, number];
  title: string;
  items: HotspotItem[];
  /** colțul în care se deschide fișa, ca să nu iasă din cadru */
  align?: "left" | "right";
}

/**
 * Adnotare editorială în scenă: un punct pulsând, care la hover / tap deschide o fișă
 * cu specificațiile zonei. Atașată de strat, deci urcă odată cu el în vederea explodată.
 */
export function HotspotPin({ position, title, items, align = "right" }: HotspotPinProps) {
  const [open, setOpen] = useState(false);
  return (
    <Html position={position} center zIndexRange={[20, 10]} style={{ pointerEvents: "none" }}>
      <div
        className="relative"
        onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(true)}
        onPointerLeave={(e) => e.pointerType === "mouse" && setOpen(false)}
      >
        <button
          type="button"
          aria-expanded={open}
          aria-label={title}
          onClick={() => setOpen((o) => !o)}
          className="pointer-events-auto relative flex h-6 w-6 items-center justify-center rounded-full outline-none [-webkit-tap-highlight-color:transparent] focus-visible:ring-2 focus-visible:ring-white"
        >
          <span className="absolute inset-0 animate-ping rounded-full bg-white/50 motion-reduce:animate-none" />
          <span className="relative h-3 w-3 rounded-full border-2 border-white bg-[#0f52ba] shadow-[0_0_0_3px_rgba(15,82,186,0.25)]" />
        </button>
        {open && (
          <div
            role="tooltip"
            className={cn(
              "pointer-events-auto absolute top-1/2 w-52 -translate-y-1/2 rounded-xl border border-white/60 bg-white/95 p-3 text-left shadow-[0_12px_32px_-12px_rgba(11,27,54,0.45)] backdrop-blur-md",
              align === "right" ? "left-8" : "right-8"
            )}
          >
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#0f52ba]">{title}</p>
            <dl className="mt-1.5 space-y-1">
              {items.map((it) => (
                <div key={it.label} className="flex items-baseline justify-between gap-3 text-xs">
                  <dt className="text-slate-500">{it.label}</dt>
                  <dd className="text-right font-semibold text-slate-900 tabular-nums">{it.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </div>
    </Html>
  );
}
