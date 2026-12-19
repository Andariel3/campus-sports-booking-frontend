import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { motion, useReducedMotion, useSpring } from "framer-motion";
import { RotateCcw, Waves } from "lucide-react";
import { useFinePointer } from "@/components/motion/useFinePointer";
import { cn } from "@/lib/utils";
import { getLaneZones } from "@/components/three/venues";
import { VenueExplorer } from "./VenueExplorer";

const EASE = [0.22, 1, 0.36, 1] as const;
const DURATION = 1.9;
// Momentele animației: straturile pornesc lipite, se separă, stau o clipă, apoi se așază
const TIMES = [0, 0.35, 0.55, 1];
const TILT_MAX = 5;
const SPRING = { stiffness: 200, damping: 22, mass: 0.6 };

const LAYERS = ["Bazin", "Apă", "Corzi", "Culoare"] as const;

// Zona interioară a bazinului (fără marginea de beton), comună tuturor straturilor
const BASIN_INSET = "absolute inset-x-[5%] inset-y-[9%]";

interface PoolLaneSelectorProps {
  laneCount: number;
  selectedLane: number | null;
  onSelectLane: (lane: number) => void;
  /** text pentru pinul de disponibilitate din vederea 3D */
  availability?: string;
  description?: string | null;
}

/**
 * Alegerea culoarului: vederea 3D explodată (WebGL, încărcată leneș), cu selectorul de culoare
 * dedesubt. Fără WebGL rămâne planul 2D de mai jos.
 */
export function PoolLaneSelector({ laneCount, selectedLane, onSelectLane, availability, description }: PoolLaneSelectorProps) {
  const zones = useMemo(() => getLaneZones(laneCount), [laneCount]);
  return (
    <div className="space-y-3">
      <VenueExplorer
        kind="pool"
        zones={zones}
        selectedZone={selectedLane ? String(selectedLane) : null}
        onSelectZone={(id) => onSelectLane(Number(id))}
        zonesLabel="Alege culoarul de înot"
        icon={<Waves className="h-3 w-3" aria-hidden="true" />}
        availability={availability}
        description={description}
        fallback={<PoolLaneSelector2D laneCount={laneCount} selectedLane={selectedLane} onSelectLane={onSelectLane} />}
      />
      <p className="text-xs text-muted-foreground" aria-live="polite">
        {selectedLane
          ? `Ai ales culoarul ${selectedLane} din ${laneCount}.`
          : `Atinge un culoar din bazin (1–${laneCount}) pentru a-l alege.`}
      </p>
    </div>
  );
}

/**
 * Bazinul în vedere „explodată”: straturile (cuvă, apă, corzi, culoare) se separă și se așază
 * într-o vedere de sus înclinată, iar fiecare culoar se poate alege direct.
 * Cu prefers-reduced-motion se afișează direct planul static, fără animație și fără înclinare.
 */
function PoolLaneSelector2D({ laneCount, selectedLane, onSelectLane }: Omit<PoolLaneSelectorProps, "availability" | "description">) {
  const reduce = useReducedMotion() ?? false;
  const finePointer = useFinePointer();
  const [playKey, setPlayKey] = useState(0);
  const laneRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const tiltX = useSpring(0, SPRING);
  const tiltY = useSpring(0, SPRING);
  const canTilt = finePointer && !reduce;

  const lanes = Array.from({ length: laneCount }, (_, i) => i + 1);

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (!canTilt) return;
    const r = e.currentTarget.getBoundingClientRect();
    tiltX.set(((e.clientY - r.top) / r.height - 0.5) * -2 * TILT_MAX);
    tiltY.set(((e.clientX - r.left) / r.width - 0.5) * 2 * TILT_MAX);
  }

  function onPointerLeave() {
    tiltX.set(0);
    tiltY.set(0);
  }

  function onLaneKeyDown(e: KeyboardEvent<HTMLButtonElement>, lane: number) {
    const step =
      e.key === "ArrowDown" || e.key === "ArrowRight"
        ? 1
        : e.key === "ArrowUp" || e.key === "ArrowLeft"
          ? -1
          : 0;
    if (!step) return;
    e.preventDefault();
    const next = ((lane - 1 + step + laneCount) % laneCount) + 1;
    onSelectLane(next);
    laneRefs.current[next - 1]?.focus();
  }

  // Animația fiecărui strat: z (adâncime) și opacitate, pe aceleași momente
  const layerMotion = (i: number) =>
    reduce
      ? { initial: false as const, animate: { z: 0, opacity: 1 } }
      : {
          initial: { z: 0, opacity: 0 },
          animate: { z: [0, i * 38, i * 38, i * 2], opacity: [0, 1, 1, 1] },
          transition: { duration: DURATION, times: TIMES, ease: EASE, delay: i * 0.06 },
        };

  return (
    <div className="space-y-3">
      <div
        className={cn(
          "relative overflow-hidden rounded-2xl bg-slate-100 px-2 py-6 sm:px-6 sm:py-10",
          !reduce && "[perspective:1200px]"
        )}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
      >
        {/* Înclinarea după cursor (doar mouse); separată de animația de intrare.
            pointer-events-none: în preserve-3d, planul ambalajelor ar acoperi culoarele
            înclinate spre spate; doar stratul de culoare primește click/tap. */}
        <motion.div
          className="pointer-events-none"
          style={
            canTilt ? { rotateX: tiltX, rotateY: tiltY, transformStyle: "preserve-3d" } : undefined
          }
        >
          <motion.div
            key={playKey}
            className="relative mx-auto aspect-[5/4] w-full max-w-3xl sm:aspect-[2/1]"
            style={{ transformStyle: reduce ? undefined : "preserve-3d" }}
            initial={reduce ? false : { rotateX: 58, rotateZ: -12, scale: 0.84 }}
            animate={reduce ? undefined : { rotateX: 24, rotateZ: 0, scale: 1 }}
            transition={{ duration: DURATION, ease: EASE }}
          >
            {/* Strat 0: cuva bazinului cu marginea de beton și marcajele de pe fund */}
            <motion.div
              {...layerMotion(0)}
              className="pointer-events-none absolute inset-0 rounded-2xl bg-stone-200 shadow-[0_24px_40px_-18px_rgba(15,23,42,0.45)] ring-1 ring-stone-300"
            >
              <div
                className={cn(
                  BASIN_INSET,
                  "overflow-hidden rounded-lg bg-sky-800 ring-2 ring-sky-950/40"
                )}
              >
                {lanes.map((lane) => (
                  <div
                    key={lane}
                    className="absolute left-[6%] right-[6%] h-[6%] -translate-y-1/2 rounded-full bg-sky-950/50"
                    style={{ top: `${((lane - 0.5) / laneCount) * 100}%` }}
                  />
                ))}
              </div>
              <LayerLabel index={0} hidden={reduce} />
            </motion.div>

            {/* Strat 1: suprafața apei, cu luciu care alunecă (doar transform) */}
            <motion.div
              {...layerMotion(1)}
              className={cn(BASIN_INSET, "pointer-events-none overflow-hidden rounded-lg")}
            >
              <div className="absolute inset-0 bg-gradient-to-br from-cyan-300/55 via-sky-400/45 to-sky-600/50" />
              <motion.div
                className="absolute inset-y-0 left-0 w-[200%] opacity-40 [background:repeating-linear-gradient(115deg,transparent_0_28px,rgba(255,255,255,0.55)_30px,transparent_36px_70px)]"
                animate={reduce ? undefined : { x: ["0%", "-50%"] }}
                transition={{ duration: 14, ease: "linear", repeat: Infinity }}
              />
              <LayerLabel index={1} hidden={reduce} />
            </motion.div>

            {/* Strat 2: corzile dintre culoare */}
            <motion.div {...layerMotion(2)} className={cn(BASIN_INSET, "pointer-events-none")}>
              {lanes.slice(1).map((lane) => (
                <div
                  key={lane}
                  className="absolute inset-x-0 h-1.5 -translate-y-1/2 rounded-full shadow-sm [background:repeating-linear-gradient(90deg,#dc2626_0_10px,#f8fafc_10px_20px,#1d4ed8_20px_30px)]"
                  style={{ top: `${((lane - 1) / laneCount) * 100}%` }}
                />
              ))}
              <LayerLabel index={2} hidden={reduce} />
            </motion.div>

            {/* Strat 3: culoarele selectabile */}
            <motion.div
              {...layerMotion(3)}
              role="radiogroup"
              aria-label="Alege culoarul de înot"
              className={cn(BASIN_INSET, "pointer-events-auto flex flex-col")}
            >
              {lanes.map((lane) => {
                const selected = lane === selectedLane;
                const focusable = selected || (selectedLane === null && lane === 1);
                return (
                  <button
                    key={lane}
                    ref={(el) => {
                      laneRefs.current[lane - 1] = el;
                    }}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-label={`Culoarul ${lane}`}
                    tabIndex={focusable ? 0 : -1}
                    onClick={() => onSelectLane(lane)}
                    onKeyDown={(e) => onLaneKeyDown(e, lane)}
                    className={cn(
                      "group relative flex flex-1 items-center gap-2 px-2 text-left outline-none transition-colors duration-150 [-webkit-tap-highlight-color:transparent] sm:gap-3 sm:px-3",
                      "focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white",
                      selected ? "bg-primary/45" : "hover:bg-white/15 active:bg-white/25"
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-black tabular-nums shadow-sm transition-colors duration-150 sm:h-7 sm:w-7 sm:text-sm",
                        selected
                          ? "bg-primary text-white ring-2 ring-white"
                          : "bg-white/90 text-sky-900"
                      )}
                    >
                      {lane}
                    </span>
                    {selected && (
                      <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-primary shadow-sm sm:text-xs">
                        <Waves className="h-3 w-3" aria-hidden="true" />
                        Culoarul tău
                      </span>
                    )}
                  </button>
                );
              })}
              <LayerLabel index={3} hidden={reduce} />
            </motion.div>
          </motion.div>
        </motion.div>

        {!reduce && (
          <button
            type="button"
            onClick={() => setPlayKey((k) => k + 1)}
            className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-slate-600 shadow-sm transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
            aria-label="Reia animația bazinului"
            title="Reia animația"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}

/** Eticheta stratului, vizibilă doar cât timp straturile sunt separate */
function LayerLabel({ index, hidden }: { index: number; hidden: boolean }) {
  if (hidden) return null;
  return (
    <motion.span
      aria-hidden="true"
      className="pointer-events-none absolute -right-1 top-1 rounded-full bg-ink/85 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white"
      initial={{ opacity: 0 }}
      animate={{ opacity: [0, 1, 1, 0] }}
      transition={{ duration: DURATION, times: [0, 0.3, 0.6, 0.8], delay: index * 0.06 }}
    >
      {LAYERS[index]}
    </motion.span>
  );
}

export default PoolLaneSelector;
