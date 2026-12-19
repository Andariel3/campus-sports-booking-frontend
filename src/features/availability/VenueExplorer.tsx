import { lazy, Suspense, useMemo, type ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { ZoneChips } from "@/components/three/ZoneChips";
import { hasWebGL, type VenueKind, type VenueZone } from "@/components/three/venues";

// three.js + R3F intră într-un chunk separat, încărcat doar când pagina afișează vederea 3D
const Venue3DShowcase = lazy(() => import("@/components/three/Venue3DShowcase"));

interface VenueExplorerProps {
  kind: VenueKind;
  zones: VenueZone[];
  selectedZone: string | null;
  onSelectZone: (id: string) => void;
  zonesLabel: string;
  availability?: string;
  description?: string | null;
  icon?: ReactNode;
  /** afișat în loc de scenă când WebGL lipsește (ex. planul 2D al bazinului) */
  fallback?: ReactNode;
}

/** Vederea 3D a facilității + selectorul de zone, legate de aceeași stare de rezervare */
export function VenueExplorer({ kind, zones, selectedZone, onSelectZone, zonesLabel, availability, description, icon, fallback }: VenueExplorerProps) {
  const webgl = useMemo(hasWebGL, []);

  if (!webgl && fallback) return <>{fallback}</>;

  return (
    <div className="space-y-3">
      {webgl && (
        <Suspense fallback={<Skeleton className="h-[340px] w-full rounded-2xl sm:h-[440px] lg:h-[480px]" />}>
          <Venue3DShowcase
            kind={kind}
            zones={zones}
            selectedZone={selectedZone}
            onSelectZone={onSelectZone}
            availability={availability}
            description={description}
          />
        </Suspense>
      )}
      {zones.length > 1 && <ZoneChips zones={zones} selected={selectedZone} onSelect={onSelectZone} label={zonesLabel} icon={icon} />}
    </div>
  );
}
