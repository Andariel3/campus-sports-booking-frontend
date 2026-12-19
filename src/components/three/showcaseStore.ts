import { createContext, useContext } from "react";
import type { VenueZone } from "./venues";

export type ShowcaseMode = "story" | "explore";

/**
 * Starea mutabilă a scenei, citită în useFrame (fără re-randări React la fiecare cadru).
 * HUD-ul o scrie; straturile și camera o citesc.
 */
export interface ShowcaseState {
  /** 0 = asamblat, 1 = complet explodat (ținta; straturile se apropie de ea amortizat) */
  explode: number;
  /** valoarea amortizată, aceeași pentru toate straturile */
  explodeSmooth: number;
  /** progresul derulării prin secțiune, 0..1 */
  progress: number;
  mode: ShowcaseMode;
  reduce: boolean;
  /** centrul zonei alese (x, z), spre care se apleacă ușor camera */
  focus: [number, number] | null;
  /** până când (performance.now) camera revine la poziția implicită */
  returnUntil: number;
  /** punctul spre care privește camera (preluat de OrbitControls la intrarea în modul explorare) */
  lookAt: [number, number, number];
}

export function createShowcaseState(reduce: boolean): ShowcaseState {
  return {
    explode: 0,
    explodeSmooth: 0,
    progress: 0.5,
    mode: "story",
    reduce,
    focus: null,
    returnUntil: 0,
    lookAt: [0, 0, 0],
  };
}

export interface SceneProps {
  zones: VenueZone[];
  selectedZone: string | null;
  onSelectZone: (id: string) => void;
  /** text scurt pentru pinul de disponibilitate („5 intervale libere”) */
  availability?: string;
  description?: string | null;
}

export const ShowcaseContext = createContext<ShowcaseState | null>(null);

export function useShowcase(): ShowcaseState {
  const s = useContext(ShowcaseContext);
  if (!s) throw new Error("useShowcase trebuie folosit în <Venue3DShowcase>");
  return s;
}

/** Culorile aplicației (index.css) */
export const BRAND = {
  primary: "#0f52ba",
  ink: "#0b1b36",
  highlight: "#38bdf8",
};
