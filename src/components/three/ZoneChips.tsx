import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { VenueZone } from "./venues";

interface ZoneChipsProps {
  zones: VenueZone[];
  selected: string | null;
  onSelect: (id: string) => void;
  label: string;
  icon?: ReactNode;
}

/**
 * Selectorul de zone sub vederea 3D (radiogroup, săgețile mută selecția). Merge și fără WebGL,
 * deci rezervarea nu depinde de scenă.
 */
export function ZoneChips({ zones, selected, onSelect, label, icon }: ZoneChipsProps) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const step = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (index + step + zones.length) % zones.length;
    onSelect(zones[next].id);
    refs.current[next]?.focus();
  }

  const selectedIndex = zones.findIndex((z) => z.id === selected);

  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {zones.map((z, i) => {
        const active = z.id === selected;
        const focusable = active || (selectedIndex === -1 && i === 0);
        return (
          <button
            key={z.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={focusable ? 0 : -1}
            onClick={() => onSelect(z.id)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition-colors duration-150 [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
              active
                ? "border-primary bg-primary text-white"
                : "border-border bg-card text-foreground hover:border-primary/40 hover:text-primary"
            )}
          >
            {active && icon}
            {z.label}
          </button>
        );
      })}
    </div>
  );
}
