import type { AvailabilitySlot } from "@/api/types";
import { cn } from "@/lib/utils";
import {
  AlertTriangle,
  Check,
  Wrench,
  Ban,
  Clock,
  Sunrise,
  Sun,
  Moon,
  Users,
  Hourglass,
  type LucideIcon,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

interface TimeSlotGridProps {
  slots: AvailabilitySlot[];
  selectedSlot: AvailabilitySlot | null;
  onSelectSlot: (slot: AvailabilitySlot) => void;
  /** Interval rezervat (echipă deschisă sau ocupat): detalii, alăturare, listă de așteptare */
  onOpenSlotDetails?: (slot: AvailabilitySlot) => void;
  /** Filtrul „Doar meciuri deschise”: se afișează doar echipele care caută coechipieri */
  onlyOpenLobbies?: boolean;
  isLoading?: boolean;
  /** Orarul nu s-a putut încărca (rețea / server) */
  isError?: boolean;
  onRetry?: () => void;
}

// Intervalele zilei sunt grupate pe momente, ca orarul să se citească mai ușor pe mobil
const PERIOADE: { id: string; label: string; icon: LucideIcon; from: number; to: number }[] = [
  { id: "dimineata", label: "Dimineață", icon: Sunrise, from: 0, to: 12 },
  { id: "dupa-amiaza", label: "După-amiază", icon: Sun, from: 12, to: 17 },
  { id: "seara", label: "Seară", icon: Moon, from: 17, to: 24 },
];

const formatOra = (hour: number) => `${String(hour).padStart(2, "0")}:00`;

function esteSelectat(slot: AvailabilitySlot, selectedSlot: AvailabilitySlot | null) {
  return Boolean(
    selectedSlot &&
    selectedSlot.startHour === slot.startHour &&
    selectedSlot.endHour === slot.endHour
  );
}

interface SlotButtonProps {
  slot: AvailabilitySlot;
  isSelected: boolean;
  onSelectSlot: (slot: AvailabilitySlot) => void;
  onOpenSlotDetails?: (slot: AvailabilitySlot) => void;
}

function SlotButton({ slot, isSelected, onSelectSlot, onOpenSlotDetails }: SlotButtonProps) {
  const isAvailable = slot.status === "liber";
  const isOpenLobby = slot.status === "deschis";
  const isOccupied = slot.status === "ocupat";
  const isMaintenance = slot.status === "mentenanta";
  // intervalele rezervate se deschid în detalii doar dacă știm rezervarea (nu și orele trecute)
  const hasDetails = Boolean(onOpenSlotDetails && slot.reservationId);
  const waiting = slot.waitlistCount ?? 0;
  const spots = `${slot.filled ?? 1}/${slot.capacity ?? "?"}`;

  const interval = `${formatOra(slot.startHour)} – ${formatOra(slot.endHour)}`;
  const stare = isSelected
    ? "selectat"
    : isAvailable
      ? "liber"
      : isOpenLobby
        ? `caută coechipieri, ${spots} locuri${slot.organizerName ? `, organizator ${slot.organizerName}` : ""}${slot.isCurrentUserJoined ? ", ești în echipă" : ""}`
        : isOccupied
          ? waiting > 0
            ? `ocupat, ${waiting} în așteptare`
            : "ocupat"
          : "blocat pentru mentenanță";

  const handleClick = () => {
    if ((isOpenLobby || isOccupied) && hasDetails) onOpenSlotDetails?.(slot);
    else onSelectSlot(slot);
  };

  return (
    <button
      type="button"
      disabled={!isAvailable && !isSelected && !hasDetails}
      onClick={handleClick}
      aria-pressed={isSelected}
      aria-label={`${interval}, ${stare}`}
      className={cn(
        "relative flex min-h-[64px] select-none flex-col items-center justify-center rounded-2xl border p-3 transition-all duration-150 touch-manipulation",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2",
        isSelected
          ? "border-primary bg-primary font-bold text-primary-foreground motion-safe:scale-[1.02]"
          : isAvailable
            ? "cursor-pointer border-emerald-300 bg-emerald-50/70 font-semibold text-emerald-800 shadow-2xs hover:border-emerald-500 hover:bg-emerald-100"
            : isOpenLobby
              ? "cursor-pointer border-sky-300 bg-sky-50 font-semibold text-sky-800 shadow-2xs hover:border-sky-500 hover:bg-sky-100"
              : isOccupied
                ? hasDetails
                  ? "cursor-pointer border-rose-200 bg-rose-50 text-rose-700 hover:border-rose-400"
                  : "cursor-not-allowed border-rose-200 bg-rose-50 text-rose-700 opacity-75"
                : "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-500 opacity-75"
      )}
      title={
        isOpenLobby
          ? "Caută coechipieri – vezi echipa și alătură-te"
          : isOccupied
            ? hasDetails
              ? "Interval ocupat – intră pe lista de așteptare"
              : "Interval ocupat"
            : isMaintenance
              ? "Interval blocat pentru mentenanță"
              : isSelected
                ? "Interval selectat"
                : "Interval liber pentru rezervare"
      }
    >
      <span className="text-xs font-bold tracking-tight sm:text-sm">{interval}</span>

      <span
        className={cn(
          "mt-0.5 flex flex-wrap items-center justify-center gap-1 text-center text-[10px] font-semibold uppercase leading-tight tracking-wider",
          isSelected
            ? "text-primary-foreground/80"
            : isAvailable
              ? "text-emerald-700"
              : isOpenLobby
                ? "text-sky-700"
                : isOccupied
                  ? "text-rose-600"
                  : "text-slate-500"
        )}
      >
        {isSelected ? (
          <>
            <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />
            Selectat
          </>
        ) : isAvailable ? (
          "Liber"
        ) : isOpenLobby ? (
          <>
            <Users className="h-3 w-3" aria-hidden="true" />
            Caută coechipieri ({spots} locuri)
          </>
        ) : isOccupied ? (
          <>
            <Ban className="h-3 w-3" aria-hidden="true" />
            Ocupat
          </>
        ) : (
          <>
            <Wrench className="h-3 w-3" aria-hidden="true" />
            Mentenanță
          </>
        )}
      </span>

      {isOpenLobby && (
        <span className="mt-0.5 max-w-full truncate text-[10px] font-medium text-sky-700/90">
          {slot.isCurrentUserJoined ? "✓ Ești în echipă" : (slot.organizerName ?? "Alătură-te")}
        </span>
      )}

      {isOccupied && hasDetails && (
        <span className="mt-0.5 flex items-center gap-1 text-[10px] font-medium text-rose-600/90">
          <Hourglass className="h-2.5 w-2.5" aria-hidden="true" />
          {waiting > 0 ? `${waiting} în așteptare` : "Listă de așteptare"}
        </span>
      )}
    </button>
  );
}

export function TimeSlotGrid({
  slots,
  selectedSlot,
  onSelectSlot,
  onOpenSlotDetails,
  onlyOpenLobbies = false,
  isLoading = false,
  isError = false,
  onRetry,
}: TimeSlotGridProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-16 rounded-2xl" />
        ))}
      </div>
    );
  }

  // IP-80: la eroare nu se mai afișează intervale inventate, ci un mesaj și reîncercare
  if (isError) {
    return (
      <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
        <AlertTriangle className="mx-auto mb-2 h-8 w-8 text-red-600" aria-hidden="true" />
        <p className="text-xs font-semibold text-red-800 sm:text-sm">
          Nu am putut încărca orarul pentru această zi.
        </p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
          >
            Reîncearcă
          </button>
        )}
      </div>
    );
  }

  if (slots.length === 0) {
    return (
      <div className="rounded-2xl border border-border bg-slate-50 p-8 text-center">
        <Clock
          className="mx-auto mb-2 h-8 w-8 text-muted-foreground opacity-50"
          aria-hidden="true"
        />
        <p className="text-xs font-semibold text-foreground sm:text-sm">
          Facilitatea nu are program de rezervări în această zi.
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Te rugăm să alegi o altă zi din calendar.
        </p>
      </div>
    );
  }

  const totalLibere = slots.filter((s) => s.status === "liber").length;
  const totalDeschise = slots.filter((s) => s.status === "deschis").length;

  return (
    <div className="space-y-5">
      <p className="text-xs font-medium text-muted-foreground" aria-live="polite">
        {totalLibere === 0 ? (
          "Toate intervalele din această zi sunt ocupate."
        ) : (
          <>
            <span className="font-bold text-emerald-700">{totalLibere}</span>
            {totalLibere === 1 ? " interval liber" : " intervale libere"} din {slots.length}
          </>
        )}
        {totalDeschise > 0 && (
          <>
            {" · "}
            <span className="font-bold text-sky-700">{totalDeschise}</span>
            {totalDeschise === 1 ? " echipă caută coechipieri" : " echipe caută coechipieri"}
          </>
        )}
      </p>

      {onlyOpenLobbies && totalDeschise === 0 && (
        <div className="rounded-2xl border border-sky-200 bg-sky-50/60 p-6 text-center">
          <Users className="mx-auto mb-2 h-7 w-7 text-sky-600 opacity-70" aria-hidden="true" />
          <p className="text-xs font-semibold text-foreground sm:text-sm">
            Nicio echipă nu caută coechipieri în această zi.
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Vezi lista „Meciuri deschise” pentru celelalte zile și terenuri.
          </p>
        </div>
      )}

      {PERIOADE.map((perioada) => {
        const sloturi = slots.filter(
          (s) =>
            s.startHour >= perioada.from &&
            s.startHour < perioada.to &&
            (!onlyOpenLobbies || s.status === "deschis")
        );
        if (sloturi.length === 0) return null;

        const libere = sloturi.filter((s) => s.status === "liber").length;
        const Icon = perioada.icon;
        const headingId = `perioada-${perioada.id}`;

        return (
          <section key={perioada.id} aria-labelledby={headingId} className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3
                id={headingId}
                className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-foreground"
              >
                <Icon className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                {perioada.label}
              </h3>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                  libere > 0 ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"
                )}
              >
                {libere > 0 ? `${libere} libere` : "complet"}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {sloturi.map((slot) => (
                <SlotButton
                  key={`${slot.startHour}-${slot.endHour}`}
                  slot={slot}
                  isSelected={esteSelectat(slot, selectedSlot)}
                  onSelectSlot={onSelectSlot}
                  onOpenSlotDetails={onOpenSlotDetails}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

export default TimeSlotGrid;
