import { useState, useMemo } from "react";
import { useParams, Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { format, startOfMonth, endOfMonth } from "date-fns";
import { ro } from "date-fns/locale";
import { apiClient } from "@/api/client";
import { useAuth } from "@/features/auth/useAuth";
import type { Resource, AvailabilitySlot, Reservation, OpenLobby } from "@/api/types";
import { SportImage } from "@/components/SportImage";
import { DateStrip } from "@/features/availability/DateStrip";
import { TimeSlotGrid } from "@/features/availability/TimeSlotGrid";
import { SlotDetailsDialog } from "@/features/availability/SlotDetailsDialog";
import { OpenLobbiesSection } from "@/features/availability/OpenLobbiesSection";
import { PoolLaneSelector } from "@/features/availability/PoolLaneSelector";
import { VenueExplorer } from "@/features/availability/VenueExplorer";
import { getVenueKind, getVenueZones, VENUE_LABEL } from "@/components/three/venues";
import { getSportKind } from "@/lib/sportImages";
import { useAvailability, notifyAvailabilityChange } from "@/features/availability/useAvailability";
import { BookingVerificationModal } from "@/features/reservations/BookingVerificationModal";
import { BookingConfirmationView } from "@/features/reservations/BookingConfirmationView";
import { MonthlyLimitCard } from "@/features/reservations/MonthlyLimitCard";
import { 
  ArrowLeft, 
  ShieldAlert, 
  CheckCircle2, 
  AlertCircle,
  RefreshCw,
  Minus,
  Plus,
  Users
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";

// Organizatorul + maxim 21 de coechipieri (aceeași limită ca în backend)
const MAX_PLAYERS_NEEDED = 21;

export function BookingPage() {
  const { resourceId } = useParams();
  const queryClient = useQueryClient();
  const { user, isStudent, isBlocked } = useAuth();

  // Data selectată (implicit azi)
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  // Slotul orar selectat de utilizator
  const [selectedSlot, setSelectedSlot] = useState<AvailabilitySlot | null>(null);
  // Interval rezervat deschis în detalii (echipă / listă de așteptare). Poate fi și din
  // lista „Meciuri deschise”, deci pe alt teren / altă zi decât cele selectate.
  const [details, setDetails] = useState<{
    slot: AvailabilitySlot;
    resourceId: number;
    date: Date;
  } | null>(null);
  // Filtrul de deasupra grilei: „Toate” / „Doar meciuri deschise”
  const [onlyOpenLobbies, setOnlyOpenLobbies] = useState(false);

  // „Deschis altor studenți (caut coechipieri)”: câți jucători mai lipsesc
  const [openLobby, setOpenLobby] = useState(false);
  const [playersNeeded, setPlayersNeeded] = useState(1);
  // Rezervare săptămânală (IP-71): numărul de săptămâni sau null pentru o singură rezervare
  const [repeatWeeks, setRepeatWeeks] = useState<number | null>(null);

  // Stare pentru modalul de verificare și rezervarea confirmată
  const [isVerificationOpen, setIsVerificationOpen] = useState(false);
  const [confirmedReservation, setConfirmedReservation] = useState<Reservation | null>(null);

  const dateStr = format(selectedDate, "yyyy-MM-dd");

  // Preluare resurse pentru găsirea facilității curente sau prima disponibilă
  const { data: resources = [], isLoading: isLoadingResources } = useQuery<Resource[]>({
    queryKey: ["resources"],
    queryFn: () => apiClient.resources.list(),
  });

  const parsedId = resourceId ? parseInt(resourceId, 10) : undefined;
  const facility = useMemo(() => {
    if (parsedId) {
      return resources.find((r) => r.id === parsedId) || null;
    }
    return resources[0] || null;
  }, [resources, parsedId]);

  const targetResourceId = facility?.id ?? parsedId ?? 1;

  // Bazin: studentul își alege culoarul (numărul de culoare din descriere, implicit 6)
  const isPool = facility ? getSportKind(facility.sport, facility.type) === "inot" : false;
  const laneCount = Number(facility?.description?.match(/(\d+)\s*culoar/i)?.[1]) || 6;
  const [lane, setLane] = useState<{ resourceId: number; number: number } | null>(null);
  const selectedLane = isPool && lane && lane.resourceId === facility?.id ? lane.number : null;
  const laneMissing = isPool && selectedLane === null;

  // Teren / sală: zona aleasă în vederea 3D (teren întreg, o jumătate, o zonă a sălii)
  const venueKind = facility ? getVenueKind(facility) : "football";
  const venueZones = useMemo(() => getVenueZones(venueKind), [venueKind]);
  const [zonePick, setZonePick] = useState<{ resourceId: number; id: string } | null>(null);
  const selectedZoneId =
    zonePick && zonePick.resourceId === facility?.id ? zonePick.id : (venueZones[0]?.id ?? null);
  const selectedZoneLabel =
    !isPool && venueZones.length > 1
      ? (venueZones.find((z) => z.id === selectedZoneId)?.label ?? null)
      : null;

  // Preluare disponibilitate orar prin hook-ul dedicat cu polling scurt și SSE/BroadcastChannel
  const {
    data: slots = [],
    isLoading: isLoadingSlots,
    isError: isSlotsError,
    isFetching: isFetchingSlots,
    refetch: refetchSlots,
  } = useAvailability({
    resourceId: targetResourceId,
    dateStr,
    enabled: Boolean(targetResourceId),
  });

  const freeSlots = slots.filter((s) => s.status === "liber").length;
  const availabilityText = isLoadingSlots
    ? "se încarcă…"
    : `${freeSlots} ${freeSlots === 1 ? "interval liber" : "intervale libere"} · ${format(selectedDate, "d MMM", { locale: ro })}`;

  // Calcul rezervări curente pentru student
  const { data: myReservations = [] } = useQuery({
    queryKey: ["myReservations"],
    queryFn: () => apiClient.reservations.list(),
    enabled: Boolean(user),
  });

  // Numărul de rezervări curente ale studentului în luna curentă
  const monthStart = startOfMonth(selectedDate);
  const monthEnd = endOfMonth(selectedDate);
  const studentReservationsCount = user
    ? myReservations.filter((r) => {
        const start = new Date(r.start);
        const inMonth = start >= monthStart && start <= monthEnd;
        const isActive = r.status === "ACTIVA" || r.status === "FINALIZATA";
        return inMonth && isActive;
      }).length
    : 0;
  const maxMonthlyLimit = 3;
  const isLimitReached = isStudent && studentReservationsCount >= maxMonthlyLimit;

  // Calcul total de plată
  const durationHours = selectedSlot ? selectedSlot.endHour - selectedSlot.startHour : 1;
  const totalPrice = facility ? (facility.pricePerHour || 40) * durationHours : 40;

  // Mutație pentru crearea rezervării
  const createReservationMutation = useMutation({
    mutationFn: async () => {
      if (!selectedSlot || !facility) throw new Error("Nu este selectat niciun interval.");

      const start = `${dateStr}T${String(selectedSlot.startHour).padStart(2, "0")}:00:00`;
      const end = `${dateStr}T${String(selectedSlot.endHour).padStart(2, "0")}:00:00`;

      if (repeatWeeks && !openLobby) {
        const series = await apiClient.reservations.createRecurring({
          resourceId: facility.id,
          start,
          end,
          weeks: repeatWeeks,
        });
        return { reservation: series.reservations[0], count: series.reservations.length };
      }

      const reservation = await apiClient.reservations.create({
        resourceId: facility.id,
        start,
        end,
        openLobby,
        playersNeeded: openLobby ? playersNeeded : null,
      });
      return { reservation, count: 1 };
    },
    onSuccess: ({ reservation: newReservation, count }) => {
      // Notificare multi-tab și invalidare query-uri
      notifyAvailabilityChange(facility!.id, dateStr);
      queryClient.invalidateQueries({ queryKey: ["availability", facility!.id, dateStr] });
      queryClient.invalidateQueries({ queryKey: ["myReservations"] });
      queryClient.invalidateQueries({ queryKey: ["adminReservations"] });

      setIsVerificationOpen(false);
      setConfirmedReservation(newReservation);
      toast.success(
        count > 1
          ? `Seria de ${count} rezervări săptămânale a fost confirmată!`
          : openLobby
            ? "Rezervarea a fost creată! Ceilalți studenți se pot alătura echipei tale."
            : "Rezervarea a fost confirmată cu succes!"
      );
    },
    onError: (error: Error) => {
      toast.error(error.message || "A apărut o eroare la salvarea rezervării.");
    },
  });

  const handleSelectSlot = (slot: AvailabilitySlot) => {
    if (
      selectedSlot &&
      selectedSlot.startHour === slot.startHour &&
      selectedSlot.endHour === slot.endHour
    ) {
      setSelectedSlot(null);
    } else {
      setSelectedSlot(slot);
    }
  };

  const openLobbyDetails = (lobby: OpenLobby) => {
    const start = new Date(lobby.start);
    const end = new Date(lobby.end);
    setDetails({
      slot: {
        startHour: start.getHours(),
        endHour: end.getHours(),
        status: "deschis",
        reservationId: lobby.reservationId,
        capacity: lobby.capacity,
        filled: lobby.filled,
      },
      resourceId: lobby.resourceId,
      date: start,
    });
  };

  const handleOpenVerification = () => {
    if (!selectedSlot || !facility || laneMissing) return;
    setIsVerificationOpen(true);
  };

  // Dacă rezervarea a fost confirmată, afișăm ecranul de confirmare conform Wireframe W4
  if (confirmedReservation && facility && selectedSlot) {
    return (
      <BookingConfirmationView
        reservation={confirmedReservation}
        facility={facility}
        selectedDate={selectedDate}
        slot={selectedSlot}
      />
    );
  }

  if (isLoadingResources) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
        <Skeleton className="h-10 w-48 rounded-xl" />
        <Skeleton className="h-48 w-full rounded-2xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (!facility) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <AlertCircle className="h-12 w-12 text-rose-500 mx-auto" />
        <h2 className="text-xl font-bold">Facilitatea nu a fost găsită</h2>
        <p className="text-sm text-muted-foreground">
          Nu am putut identifica terenul sau bazinul solicitat.
        </p>
        <Button asChild className="rounded-xl bg-primary">
          <Link to="/">Înapoi la facilități</Link>
        </Button>
      </div>
    );
  }


  return (
    <div className="w-full bg-background pb-12">
      {/* ───── Antet Navigare Înapoi conform Wireframe W3 ───── */}
      <div className="bg-card border-b border-border/80 sticky top-16 z-30">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-foreground hover:text-primary transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Înapoi</span>
          </Link>
          <span className="text-sm font-bold text-foreground">
            {facility.name}
          </span>
          <Badge variant="secondary" className="bg-primary/8 text-primary font-bold text-xs uppercase">
            {facility.sport}
          </Badge>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Banner Facilitate */}
        <Card className="rounded-2xl overflow-hidden border border-border/80 bg-card shadow-xs">
          <div className="relative h-44 sm:h-52 w-full overflow-hidden">
            <SportImage
              sport={facility.sport}
              type={facility.type}
              sizes="(min-width: 1024px) 1024px, 100vw"
              className="h-full w-full object-cover"
              priority
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
            <div className="absolute bottom-4 left-4 right-4 text-white flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-sky-200">
                  Baza Sportivă USV
                </span>
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight">{facility.name}</h1>
                <p className="text-xs sm:text-sm text-slate-200 mt-0.5">
                  {facility.openHour && facility.closeHour
                    ? `${facility.openHour} – ${facility.closeHour}`
                    : "Program nestabilit"}{" "}
                  · {facility.pricePerHour} lei / oră
                </p>
              </div>
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-emerald-700 text-white shadow-xs self-start sm:self-auto">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Disponibil
              </span>
            </div>
          </div>
        </Card>

        {/* ───── Bazin: alegerea culoarului în vedere 3D ───── */}
        {isPool && (
          <Card className="rounded-2xl border border-border/80 bg-card p-5 sm:p-6 shadow-xs space-y-4">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground block">
                Alege culoarul
              </span>
              <h2 className="text-lg sm:text-xl font-extrabold text-foreground mt-0.5">
                {selectedLane ? `Culoarul ${selectedLane}` : `${laneCount} culoare disponibile`}
              </h2>
            </div>
            <PoolLaneSelector
              laneCount={laneCount}
              selectedLane={selectedLane}
              onSelectLane={(n) => setLane({ resourceId: facility.id, number: n })}
              availability={availabilityText}
              description={facility.description}
            />
          </Card>
        )}

        {/* ───── Teren / sală: vederea 3D explodată și alegerea zonei ───── */}
        {!isPool && (
          <Card className="rounded-2xl border border-border/80 bg-card p-5 sm:p-6 shadow-xs space-y-4">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground block">
                Explorează {VENUE_LABEL[venueKind].toLowerCase()}
              </span>
              <h2 className="text-lg sm:text-xl font-extrabold text-foreground mt-0.5">
                {selectedZoneLabel ?? facility.name}
              </h2>
            </div>
            <VenueExplorer
              kind={venueKind}
              zones={venueZones}
              selectedZone={selectedZoneId}
              onSelectZone={(id) => setZonePick({ resourceId: facility.id, id })}
              zonesLabel="Alege zona terenului"
              availability={availabilityText}
              description={facility.description}
            />
          </Card>
        )}

        {/* Notificare cont blocat sau limită atinsă */}
        {isBlocked && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm flex items-start gap-3">
            <ShieldAlert className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Contul tău este restricționat</p>
              <p className="mt-0.5">
                Nu poți rezerva un nou interval deoarece ai acumulat neprezentări în această lună.
              </p>
            </div>
          </div>
        )}

        {isLimitReached && (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs sm:text-sm flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Limită lunară atinsă (3 / 3)</p>
              <p className="mt-0.5">
                Conform regulamentului USV, fiecare student are alocate maxim 3 rezervări pe lună calendaristică.
              </p>
            </div>
          </div>
        )}

        {/* ───── Secțiunea Alege Ziua conform Wireframe W3 ───── */}
        <Card className="rounded-2xl border border-border/80 bg-card p-5 sm:p-6 shadow-xs space-y-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground block">
              Alege ziua
            </span>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mt-0.5">
              <h2 className="text-lg sm:text-xl font-extrabold text-foreground capitalize">
                {format(selectedDate, "EEEE, d MMMM yyyy", { locale: ro })}
              </h2>
              <span className="text-xs text-muted-foreground font-medium">
                {facility.openHour && facility.closeHour
                  ? `${facility.openHour} – ${facility.closeHour}`
                  : "Program nestabilit"}{" "}
                · {facility.pricePerHour} lei / oră
              </span>
            </div>
          </div>

          <DateStrip
            selectedDate={selectedDate}
            onSelectDate={(newDate) => {
              setSelectedDate(newDate);
              setSelectedSlot(null);
            }}
          />
        </Card>

        {/* ───── Meciuri deschise pe toate terenurile (caut coechipieri) ───── */}
        {user && <OpenLobbiesSection onOpenLobby={openLobbyDetails} />}

        {/* ───── Secțiunea Grila de Intervale Orare ───── */}
        <Card className="rounded-2xl border border-border/80 bg-card p-5 sm:p-6 shadow-xs space-y-4">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-foreground">Intervale orare</h3>
              <div className="flex items-center gap-2">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                  </span>
                  <span className="text-[11px] text-emerald-700 font-bold">Live</span>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => refetchSlots()}
                  className="h-7 w-7 text-muted-foreground hover:text-foreground"
                  title="Actualizează acum orarul"
                  aria-label="Actualizează acum orarul"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isFetchingSlots ? "animate-spin text-primary" : ""}`} />
                </Button>
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Selectează un interval liber pentru a continua cu rezervarea. Orarul se actualizează automat fără refresh.
            </p>
            <div
              role="group"
              aria-label="Filtru intervale"
              className="mt-3 inline-flex rounded-xl border border-border bg-muted/40 p-0.5"
            >
              {[
                { value: false, label: "Toate" },
                { value: true, label: "Doar meciuri deschise" },
              ].map((option) => (
                <button
                  key={option.label}
                  type="button"
                  aria-pressed={onlyOpenLobbies === option.value}
                  onClick={() => setOnlyOpenLobbies(option.value)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    onlyOpenLobbies === option.value
                      ? "bg-card text-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <TimeSlotGrid
            slots={slots}
            selectedSlot={selectedSlot}
            onSelectSlot={handleSelectSlot}
            onOpenSlotDetails={
              user
                ? (slot) => setDetails({ slot, resourceId: facility.id, date: selectedDate })
                : undefined
            }
            onlyOpenLobbies={onlyOpenLobbies}
            isLoading={isLoadingSlots}
            isError={isSlotsError}
            onRetry={() => refetchSlots()}
          />
        </Card>

        {/* ───── Panoul Sumar Rezervare conform Wireframe W3 ───── */}
        <Card className="rounded-2xl border border-border/80 bg-card p-5 sm:p-6 shadow-xs">
          <CardContent className="p-0 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border/60">
              <div>
                <span className="text-xs text-muted-foreground block font-medium">Interval selectat</span>
                <p className="text-sm sm:text-base font-bold text-foreground mt-0.5">
                  {selectedSlot
                    ? `${format(selectedDate, "EEE d MMM", { locale: ro })} · ${String(selectedSlot.startHour).padStart(2, "0")}:00 – ${String(selectedSlot.endHour).padStart(2, "0")}:00`
                    : "Alege un interval orar liber din grila de mai sus"}
                </p>
                {isPool && (
                  <p className={`text-xs font-semibold mt-1 ${selectedLane ? "text-primary" : "text-amber-700"}`}>
                    {selectedLane ? `Culoarul ${selectedLane}` : "Alege un culoar din bazin"}
                  </p>
                )}
                {selectedZoneLabel && (
                  <p className="text-xs font-semibold mt-1 text-primary">{selectedZoneLabel}</p>
                )}
              </div>

              <div className="sm:text-right">
                <span className="text-xs text-muted-foreground block font-medium">Total (plata la recepție)</span>
                <span className="text-xl sm:text-2xl font-black text-primary">
                  {selectedSlot ? `${totalPrice} lei` : "—"}
                </span>
              </div>
            </div>

            {/* Rezervare deschisă: caut coechipieri */}
            <div className="rounded-xl border border-border/70 p-3 space-y-3">
              <div className="flex items-start gap-2.5">
                <Checkbox
                  id="open-lobby"
                  checked={openLobby}
                  onCheckedChange={(checked) => setOpenLobby(checked === true)}
                  className="mt-0.5"
                />
                <div className="space-y-0.5">
                  <Label htmlFor="open-lobby" className="text-sm font-semibold flex items-center gap-1.5 cursor-pointer">
                    <Users className="h-4 w-4 text-sky-700" aria-hidden="true" />
                    Deschis altor studenți (caut coechipieri)
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Intervalul apare în orar ca „caută coechipieri” până se completează echipa.
                  </p>
                </div>
              </div>

              {openLobby && (
                <div className="flex items-center justify-between gap-3 pl-7">
                  <span id="players-needed-label" className="text-xs font-medium text-foreground">
                    Jucători necesari
                  </span>
                  <div
                    role="group"
                    aria-labelledby="players-needed-label"
                    className="inline-flex items-center rounded-lg border border-border"
                  >
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      aria-label="Mai puțini jucători"
                      disabled={playersNeeded <= 1}
                      onClick={() => setPlayersNeeded((n) => Math.max(1, n - 1))}
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </Button>
                    <span className="w-8 text-center text-sm font-bold tabular-nums" aria-live="polite">
                      {playersNeeded}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      aria-label="Mai mulți jucători"
                      disabled={playersNeeded >= MAX_PLAYERS_NEEDED}
                      onClick={() => setPlayersNeeded((n) => Math.min(MAX_PLAYERS_NEEDED, n + 1))}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              )}
            </div>

            {/* Componenta vizuală Limita ta lunară conform task-ului IP-45 */}
            {isStudent && (
              <MonthlyLimitCard
                usedCount={studentReservationsCount}
                maxLimit={maxMonthlyLimit}
                variant="compact"
                showNextPreview={true}
              />
            )}

            {/* Buton confirmare */}
            <Button
              onClick={handleOpenVerification}
              disabled={!selectedSlot || laneMissing || isLimitReached || isBlocked}
              className="w-full h-12 rounded-xl bg-primary hover:bg-primary-hover text-white font-bold text-sm transition-all disabled:opacity-50"
            >
              Confirmă rezervarea
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* ───── Modalul Verifică Rezervarea conform Wireframe W3/W4 ───── */}
      {facility && selectedSlot && (
        <BookingVerificationModal
          isOpen={isVerificationOpen}
          onClose={() => {
            setIsVerificationOpen(false);
            createReservationMutation.reset();
          }}
          onConfirm={async () => {
            await createReservationMutation.mutateAsync();
          }}
          facility={facility}
          selectedDate={selectedDate}
          selectedSlot={selectedSlot}
          lane={selectedLane}
          zone={selectedZoneLabel}
          totalPrice={totalPrice}
          isSubmitting={createReservationMutation.isPending}
          errorMessage={createReservationMutation.error ? (createReservationMutation.error as Error).message : null}
          studentReservationsCount={studentReservationsCount}
          maxMonthlyLimit={maxMonthlyLimit}
          playersNeeded={openLobby ? playersNeeded : null}
          repeatWeeks={openLobby ? null : repeatWeeks}
          onRepeatWeeksChange={
            openLobby
              ? undefined
              : (weeks) => {
                  setRepeatWeeks(weeks);
                  createReservationMutation.reset();
                }
          }
        />
      )}

      {/* Detalii interval rezervat: alăturare la echipă / listă de așteptare */}
      <SlotDetailsDialog
        slot={details?.slot ?? null}
        resourceId={details?.resourceId ?? facility.id}
        dateStr={format(details?.date ?? selectedDate, "yyyy-MM-dd")}
        selectedDate={details?.date ?? selectedDate}
        onClose={() => setDetails(null)}
      />
    </div>
  );
}

export default BookingPage;
