import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { addDays, format } from "date-fns";
import { ArrowRight } from "lucide-react";
import { apiClient } from "@/api/client";
import type { Resource } from "@/api/types";
import { getSportPhoto } from "@/lib/sportImages";
import { cn } from "@/lib/utils";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

interface LivePreviewProps {
  resources: Resource[];
  isLoggedIn: boolean;
}

interface BoardSlot {
  startHour: number;
  status: string;
}

/** Normalizează răspunsul de disponibilitate ({ slots: [{ start, status }] } sau listă cu startHour) */
function toBoard(raw: unknown): BoardSlot[] {
  const list = Array.isArray(raw) ? raw : ((raw as { slots?: unknown[] })?.slots ?? []);
  return (list as Array<{ start?: string; startHour?: number; status?: string }>)
    .map((s) => ({
      startHour: typeof s.startHour === "number" ? s.startHour : new Date(s.start ?? "").getHours(),
      status: s.status ?? "ocupat",
    }))
    .filter((s) => Number.isFinite(s.startHour))
    .sort((a, b) => a.startHour - b.startHour);
}

/** Etichetă scurtă pentru filele de facilități (ex. „Fotbal”) */
function shortLabel(r: Resource) {
  const sport = (r.sport || r.name).trim().toLowerCase();
  const known: Record<string, string> = { inot: "Înot", înot: "Înot", fotbal: "Fotbal", tenis: "Tenis", baschet: "Baschet" };
  return known[sport] ?? sport.charAt(0).toUpperCase() + sport.slice(1);
}

/**
 * Previzualizare live a produsului: alegi baza și ziua, vezi orarul real
 * (același hook folosit de pagina de rezervare, cu actualizare la 8 s).
 */
export function LivePreview({ resources, isLoggedIn }: LivePreviewProps) {
  const items = resources.slice(0, 4);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [dayOffset, setDayOffset] = useState<0 | 1>(0);

  const active = items.find((r) => r.id === activeId) ?? items[0];
  const dateStr = useMemo(() => format(addDays(new Date(), dayOffset), "yyyy-MM-dd"), [dayOffset]);

  // Orarul real al bazei, reîmprospătat la 8 s (fără SSE: pagina de start doar previzualizează)
  const { data: slots = [], isLoading } = useQuery({
    queryKey: ["landing-availability", active?.id, dateStr],
    queryFn: async () => toBoard(await apiClient.resources.getAvailability(active!.id, dateStr)),
    enabled: Boolean(active),
    refetchInterval: 8000,
    placeholderData: (prev) => prev,
  });

  const nowHour = new Date().getHours();
  const board = slots.map((s) => ({
    ...s,
    free: s.status === "liber" && !(dayOffset === 0 && s.startHour <= nowHour),
  }));
  const freeCount = board.filter((s) => s.free).length;

  const photo = active ? getSportPhoto(active.sport, active.type) : getSportPhoto("fotbal");
  const bookHref = active ? (isLoggedIn ? `/rezerva/${active.id}` : "/login") : "/facilitati";

  return (
    <div className="relative isolate overflow-hidden rounded-[18px] bg-night text-paper">
      {/* Fotografia facilității active, cu trecere încrucișată */}
      <div className="relative aspect-[4/5] sm:aspect-[5/4] lg:aspect-[4/5] xl:aspect-[5/6]">
        <AnimatePresence initial={false}>
          <motion.img
            key={photo.src}
            src={photo.src}
            srcSet={photo.srcSet}
            sizes="(min-width: 1024px) 40vw, 100vw"
            width={photo.width}
            height={photo.height}
            alt={photo.alt}
            initial={{ opacity: 0, scale: 1.04, filter: "blur(6px)" }}
            animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, transition: { duration: 0.3 } }}
            transition={{ duration: 0.6, ease: EASE_OUT }}
            className="absolute inset-0 h-full w-full object-cover"
            fetchPriority="high"
          />
        </AnimatePresence>
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(180deg,rgb(8_26_56/0.55)_0%,rgb(8_26_56/0)_28%,rgb(8_26_56/0)_45%,rgb(8_26_56/0.82)_100%)]"
        />

        {/* File facilități */}
        {items.length > 1 && (
          <div
            role="tablist"
            aria-label="Alege facilitatea"
            className="absolute left-3 right-3 top-3 flex gap-1 overflow-x-auto rounded-full bg-night/55 p-1 backdrop-blur-md [scrollbar-width:none] sm:left-4 sm:right-auto sm:top-4"
          >
            {items.map((r) => {
              const selected = r.id === active?.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveId(r.id)}
                  className={cn(
                    "press relative h-9 shrink-0 rounded-full px-3.5 text-[13px] font-semibold transition-colors duration-200",
                    selected ? "text-ink" : "text-paper/75 hover:text-paper"
                  )}
                >
                  {selected && (
                    <motion.span
                      layoutId="preview-tab"
                      transition={{ type: "spring", duration: 0.45, bounce: 0.12 }}
                      className="absolute inset-0 rounded-full bg-paper"
                    />
                  )}
                  <span className="relative">{shortLabel(r)}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Panoul cu orarul live */}
        <div className="absolute inset-x-3 bottom-3 rounded-[14px] bg-paper p-4 text-ink shadow-[0_24px_60px_-24px_rgb(0_0_0/0.6)] sm:inset-x-4 sm:bottom-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground">
                <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden="true" />
                Disponibilitate în timp real
              </p>
              <p className="mt-1 truncate font-display text-lg font-bold tracking-[-0.02em] sm:text-xl">
                {active ? active.name : "Bazele sportive USV"}
              </p>
            </div>
            <div className="flex shrink-0 rounded-full border border-border p-0.5" role="group" aria-label="Alege ziua">
              {(["Azi", "Mâine"] as const).map((label, i) => (
                <button
                  key={label}
                  type="button"
                  aria-pressed={dayOffset === i}
                  onClick={() => setDayOffset(i as 0 | 1)}
                  className={cn(
                    "press h-8 rounded-full px-3 text-[12px] font-semibold transition-colors duration-200",
                    dayOffset === i ? "bg-ink text-paper" : "text-muted-foreground hover:text-ink"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3 grid grid-cols-7 gap-1" aria-live="polite">
            {isLoading || board.length === 0
              ? Array.from({ length: 14 }).map((_, i) => (
                  <div key={i} className="h-8 rounded-md bg-muted animate-pulse" />
                ))
              : board.slice(0, 14).map((s, i) => (
                  <motion.div
                    key={`${active?.id}-${dateStr}-${s.startHour}`}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: i * 0.018, ease: EASE_OUT }}
                    title={`${String(s.startHour).padStart(2, "0")}:00 · ${s.free ? "liber" : "indisponibil"}`}
                    className={cn(
                      "tabular flex h-8 items-center justify-center rounded-md text-[11.5px] font-semibold",
                      s.free
                        ? "bg-success/12 text-success ring-1 ring-inset ring-success/20"
                        : "bg-muted text-muted-foreground/60 line-through decoration-1"
                    )}
                  >
                    {String(s.startHour).padStart(2, "0")}
                  </motion.div>
                ))}
          </div>

          <div className="mt-4 flex items-center justify-between gap-3">
            <p className="tabular text-[13px] text-muted-foreground">
              <span className="font-semibold text-ink">{isLoading ? "–" : freeCount}</span> intervale libere{" "}
              {dayOffset === 0 ? "azi" : "mâine"}
            </p>
            <Link
              to={bookHref}
              className="press group inline-flex h-10 items-center gap-1.5 rounded-[var(--radius)] bg-primary px-4 text-[13px] font-semibold text-primary-foreground hover:bg-primary-hover"
            >
              Alege ora
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default LivePreview;
