// Datele facilităților pentru vederile 3D. Fără three.js aici: modulul e importat și de
// componente care nu se încarcă leneș (BookingPage), ca să nu tragă WebGL în bundle-ul principal.

export type VenueKind =
  | "pool"
  | "football"
  | "basketball"
  | "tennis"
  | "volleyball"
  | "handball"
  | "fitness";

export type SurfaceKind = "turf" | "hardwood" | "acrylic" | "clay" | "sand" | "rubber" | "tiles";

export interface VenueZone {
  id: string;
  label: string;
}

export interface VenueSource {
  sport?: string | null;
  type?: string | null;
  name?: string | null;
  description?: string | null;
}

const has = (s: string, ...words: string[]) => words.some((w) => s.includes(w));

/** Tipul facilității, din sport / tip / nume (datele din seed variază: „Înot”, „inot”, „Bazin Olimpic”...) */
export function getVenueKind(v: VenueSource): VenueKind {
  const s = `${v.sport ?? ""} ${v.type ?? ""} ${v.name ?? ""}`.toLowerCase();
  if (has(s, "inot", "înot", "bazin", "pool", "swim")) return "pool";
  if (has(s, "tenis", "tennis")) return "tennis";
  if (has(s, "volei", "volley")) return "volleyball";
  if (has(s, "handbal", "handball")) return "handball";
  if (has(s, "baschet", "basket")) return "basketball";
  if (has(s, "fitness", "sala", "sală", "gym", "forta", "forță")) return "fitness";
  return "football";
}

/** Suprafața de joc: din descriere dacă o spune („Zgură”, „Sintetic”), altfel tipică sportului */
export function getSurface(kind: VenueKind, description?: string | null): SurfaceKind {
  const d = (description ?? "").toLowerCase();
  if (has(d, "zgură", "zgura", "clay")) return "clay";
  if (has(d, "nisip", "sand")) return "sand";
  if (has(d, "parchet", "lemn", "hardwood")) return "hardwood";
  if (has(d, "sintetic", "gazon", "iarbă", "iarba")) return kind === "tennis" ? "acrylic" : "turf";
  switch (kind) {
    case "pool":
      return "tiles";
    case "football":
      return "turf";
    case "tennis":
      return "acrylic";
    case "fitness":
      return "rubber";
    default:
      return "hardwood";
  }
}

export const SURFACE_LABEL: Record<SurfaceKind, string> = {
  turf: "Gazon sintetic",
  hardwood: "Parchet din arțar",
  acrylic: "Acril pe beton",
  clay: "Zgură",
  sand: "Nisip",
  rubber: "Cauciuc tehnic",
  tiles: "Faianță ceramică",
};

export const VENUE_LABEL: Record<VenueKind, string> = {
  pool: "Bazin",
  football: "Teren de fotbal",
  basketball: "Teren de baschet",
  tennis: "Teren de tenis",
  volleyball: "Teren de volei",
  handball: "Teren de handbal",
  fitness: "Sală de fitness",
};

/** Zonele care se pot alege la rezervare. Prima e cea implicită. */
export function getVenueZones(kind: VenueKind): VenueZone[] {
  switch (kind) {
    case "football":
    case "handball":
    case "basketball":
      return [
        { id: "full", label: "Teren întreg" },
        { id: "half-a", label: "Jumătatea A" },
        { id: "half-b", label: "Jumătatea B" },
      ];
    case "fitness":
      return [
        { id: "cardio", label: "Zona cardio" },
        { id: "weights", label: "Greutăți libere" },
        { id: "machines", label: "Aparate" },
      ];
    default:
      return [{ id: "full", label: "Teren întreg" }];
  }
}

export function getLaneZones(laneCount: number): VenueZone[] {
  return Array.from({ length: laneCount }, (_, i) => ({
    id: String(i + 1),
    label: `Culoarul ${i + 1}`,
  }));
}

/** Numele straturilor, de sus în jos, așa cum apar în legenda vederii explodate */
export const VENUE_LAYERS: Record<VenueKind, string[]> = {
  pool: ["Blocuri de start și corzi", "Apă și marcaje de adâncime", "Cuvă din faianță și iluminat"],
  football: ["Porți, reflectoare, bănci", "Marcaje și zone", "Gazon și strat elastic", "Drenaj și fundație"],
  basketball: ["Panouri și coșuri", "Marcaje și zone", "Suprafața de joc", "Pernă elastică și șapă"],
  tennis: ["Fileu și stâlpi", "Linii de joc", "Suprafața de joc", "Fundație"],
  volleyball: ["Fileu și stâlpi", "Linii de joc", "Suprafața de joc", "Pernă elastică și șapă"],
  handball: ["Porți și bănci", "Marcaje și zone", "Suprafața de joc", "Pernă elastică și șapă"],
  fitness: ["Aparate și greutăți", "Zone marcate", "Pardoseală din cauciuc", "Șapă de beton"],
};

export interface VenueDims {
  /** suprafața de joc (m), x = lungime, z = lățime */
  court: [number, number];
  /** placa totală, cu zona de siguranță din jur */
  plate: [number, number];
  /** distanța dintre straturi în vederea complet explodată */
  gap: number;
  /** cel mai înalt echipament (m), ca să încapă în cadru */
  height: number;
  /** rotirea de bază a camerei (rad): la fileu, din diagonală, ca plasa să nu se vadă din profil */
  az: number;
}

export function getVenueDims(kind: VenueKind, laneCount = 6): VenueDims {
  const make = (court: [number, number], plate: [number, number], height = 3.5, az = 0): VenueDims => ({
    court,
    plate,
    gap: Math.max(plate[0], plate[1]) * 0.09,
    height,
    az,
  });
  switch (kind) {
    case "pool":
      return make([25, laneCount * 2.5], [29, laneCount * 2.5 + 4], 2);
    case "football":
      return make([40, 20], [46, 26], 12);
    case "handball":
      return make([40, 20], [44, 24]);
    case "basketball":
      return make([28, 15], [32, 19]);
    case "volleyball":
      return make([18, 9], [24, 15], 3.5, 0.6);
    case "tennis":
      return make([23.77, 10.97], [34, 17], 3, 0.6);
    case "fitness":
      return make([20, 14], [20, 14], 4);
  }
}

/** Numărul de jucători din descriere („10 jucători”, „2 - 4 jucători”) */
export function playersFromDescription(description?: string | null): string | null {
  const m = description?.match(/(\d+(?:\s*-\s*\d+)?)\s*jucători/i);
  return m ? m[1].replace(/\s+/g, " ") : null;
}

export function hasWebGL(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    return false;
  }
}
