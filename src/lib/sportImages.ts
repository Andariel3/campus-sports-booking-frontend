import bazin640 from "@/assets/photos/bazin-inot-640.webp";
import bazin1280 from "@/assets/photos/bazin-inot-1280.webp";
import tenis640 from "@/assets/photos/teren-tenis-640.webp";
import tenis1280 from "@/assets/photos/teren-tenis-1280.webp";
import fotbal640 from "@/assets/photos/teren-fotbal-640.webp";
import fotbal1280 from "@/assets/photos/teren-fotbal-1280.webp";
import baschet640 from "@/assets/photos/teren-baschet-640.webp";
import baschet1280 from "@/assets/photos/teren-baschet-1280.webp";

export type SportKind = "fotbal" | "tenis" | "inot" | "baschet";

export interface SportPhoto {
  kind: SportKind;
  /** Varianta mare (1280 px), folosită și ca src implicit */
  src: string;
  srcSet: string;
  /** Dimensiunile intrinseci: rezervă spațiul înainte de încărcare (fără layout shift) */
  width: number;
  height: number;
  alt: string;
}

/** Fotografii reale de pe Wikimedia Commons (CC BY-SA), decupate 3:2; autorii în CREDITS.md */
const PHOTOS: Record<SportKind, SportPhoto> = {
  fotbal: {
    kind: "fotbal",
    src: fotbal1280,
    srcSet: `${fotbal640} 640w, ${fotbal1280} 1280w`,
    width: 1280,
    height: 854,
    alt: "Colțul unui teren de fotbal cu gazon sintetic, cu poarta în fundal",
  },
  tenis: {
    kind: "tenis",
    src: tenis1280,
    srcSet: `${tenis640} 640w, ${tenis1280} 1280w`,
    width: 1280,
    height: 854,
    alt: "Teren de tenis acoperit, cu suprafață dură albastră și fileu",
  },
  inot: {
    kind: "inot",
    src: bazin1280,
    srcSet: `${bazin640} 640w, ${bazin1280} 1280w`,
    width: 1280,
    height: 854,
    alt: "Bazin de înot acoperit, cu culoare de înot și luminatoare circulare",
  },
  baschet: {
    kind: "baschet",
    src: baschet1280,
    srcSet: `${baschet640} 640w, ${baschet1280} 1280w`,
    width: 1280,
    height: 852,
    alt: "Sală de sport cu parchet, panou de baschet și scaune la margine",
  },
};

export function getSportKind(sport?: string, type?: string): SportKind {
  const s = (sport || "").toLowerCase();
  const t = (type || "").toLowerCase();

  if (s.includes("fotbal")) return "fotbal";
  if (s.includes("tenis")) return "tenis";
  if (s.includes("inot") || s.includes("înot") || s.includes("bazin") || t.includes("bazin")) return "inot";
  if (s.includes("baschet") || s.includes("volei")) return "baschet";
  return "fotbal";
}

export function getSportPhoto(sport?: string, type?: string): SportPhoto {
  return PHOTOS[getSportKind(sport, type)];
}
