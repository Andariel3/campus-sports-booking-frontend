import type { ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { ro } from "date-fns/locale";
import { toast } from "sonner";
import { Crown, Hourglass, Loader2, UserRound, Users } from "lucide-react";
import { apiClient } from "@/api/client";
import type { AvailabilitySlot } from "@/api/types";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { notifyAvailabilityChange } from "@/features/availability/useAvailability";

interface SlotDetailsDialogProps {
  slot: AvailabilitySlot | null;
  resourceId: number;
  dateStr: string;
  selectedDate: Date;
  onClose: () => void;
}

const formatOra = (hour: number) => `${String(hour).padStart(2, "0")}:00`;

/**
 * Detaliile unui interval rezervat: echipa (rezervare deschisă) sau lista de așteptare (ocupat).
 */
export function SlotDetailsDialog({
  slot,
  resourceId,
  dateStr,
  selectedDate,
  onClose,
}: SlotDetailsDialogProps) {
  const queryClient = useQueryClient();
  const reservationId = slot?.reservationId ?? 0;
  const enabled = reservationId > 0;

  const lobbyQuery = useQuery({
    queryKey: ["lobby", reservationId],
    queryFn: () => apiClient.reservations.lobby(reservationId),
    enabled,
  });
  const lobby = lobbyQuery.data;
  const isFull = lobby ? !lobby.isOpenLobby : slot?.status === "ocupat";

  const waitlistQuery = useQuery({
    queryKey: ["waitlist", reservationId],
    queryFn: () => apiClient.waitlist.get(reservationId),
    enabled: enabled && isFull,
  });
  const waitlist = waitlistQuery.data;

  const refresh = () => {
    notifyAvailabilityChange(resourceId, dateStr);
    queryClient.invalidateQueries({ queryKey: ["availability", resourceId, dateStr] });
    queryClient.invalidateQueries({ queryKey: ["lobby", reservationId] });
    queryClient.invalidateQueries({ queryKey: ["waitlist", reservationId] });
    queryClient.invalidateQueries({ queryKey: ["openLobbies"] });
  };

  const action = useMutation({
    mutationFn: async (kind: "joinLobby" | "leaveLobby" | "joinWaitlist" | "leaveWaitlist") => {
      switch (kind) {
        case "joinLobby":
          await apiClient.reservations.joinLobby(reservationId);
          return "Te-ai alăturat echipei!";
        case "leaveLobby":
          await apiClient.reservations.leaveLobby(reservationId);
          return "Ai părăsit echipa.";
        case "joinWaitlist": {
          const info = await apiClient.waitlist.join(reservationId);
          return `Ești pe lista de așteptare (locul ${info.myPosition}).`;
        }
        case "leaveWaitlist":
          await apiClient.waitlist.leave(reservationId);
          return "Ai ieșit de pe lista de așteptare.";
      }
    },
    onSuccess: (message) => {
      toast.success(message);
      refresh();
    },
    onError: (error: Error) => {
      toast.error(error.message);
      refresh();
    },
  });

  const capacity = lobby?.capacity ?? slot?.capacity ?? null;
  const filled = lobby?.filled ?? slot?.filled ?? 1;
  const isMember = Boolean(lobby?.isOrganizer || lobby?.isParticipant);
  const busy = action.isPending;

  return (
    <Dialog open={Boolean(slot)} onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="max-w-md w-full rounded-3xl p-6 border border-slate-200/90 bg-card shadow-2xl max-h-[92vh] overflow-y-auto">
        <DialogHeader className="space-y-1.5 text-left">
          <div className="flex items-center gap-2.5">
            <div
              className={
                isFull
                  ? "h-10 w-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0"
                  : "h-10 w-10 rounded-2xl bg-sky-50 text-sky-700 flex items-center justify-center shrink-0"
              }
            >
              {isFull ? <Hourglass className="h-5 w-5" /> : <Users className="h-5 w-5" />}
            </div>
            <div>
              <DialogTitle className="text-xl font-black tracking-tight text-slate-900">
                {isFull ? "Interval ocupat" : "Caută coechipieri"}
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500 font-medium capitalize">
                {format(selectedDate, "EEEE, d MMMM", { locale: ro })}
                {slot && ` · ${formatOra(slot.startHour)} – ${formatOra(slot.endHour)}`}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {lobbyQuery.isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-16 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
          </div>
        ) : lobbyQuery.isError || !lobby ? (
          <p className="text-sm text-rose-700">
            {(lobbyQuery.error as Error | null)?.message ?? "Detaliile nu sunt disponibile."}
          </p>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/90 bg-slate-50/50 p-3">
              <div className="min-w-0">
                <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                  {lobby.resourceName}
                </span>
                <span className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Crown className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                  Organizator: {lobby.organizer.name}
                  {lobby.isOrganizer && " (tu)"}
                </span>
              </div>
              {lobby.sport && (
                <Badge variant="secondary" className="uppercase text-[10px] font-bold shrink-0">
                  {lobby.sport}
                </Badge>
              )}
            </div>

            {capacity !== null && (
              <section aria-label="Echipa" className="space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-slate-700">Echipa</span>
                  <span className={isFull ? "text-rose-600" : "text-sky-700"}>
                    {filled}/{capacity} locuri
                    {capacity > filled &&
                      ` · ${capacity - filled} ${capacity - filled === 1 ? "liber" : "libere"}`}
                  </span>
                </div>
                <Progress value={(filled / capacity) * 100} className="h-2" />
                <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200/80">
                  {lobby.participants.map((p) => (
                    <li key={p.userId} className="flex items-center gap-2 px-3 py-2 text-sm">
                      <UserRound className="h-4 w-4 text-slate-400" aria-hidden="true" />
                      <span className="truncate">{p.name}</span>
                    </li>
                  ))}
                  {Array.from({ length: Math.max(0, capacity - filled) }).map((_, i) => (
                    <li key={`liber-${i}`} className="px-3 py-2 text-xs italic text-slate-400">
                      Loc liber
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {isFull && !isMember && (
              <p className="text-xs text-slate-600" aria-live="polite">
                {waitlist?.myPosition
                  ? `Ești al ${waitlist.myPosition}-lea pe lista de așteptare. Dacă intervalul se eliberează, primești automat rezervarea.`
                  : waitlist && waitlist.count > 0
                    ? `${waitlist.count} ${waitlist.count === 1 ? "persoană așteaptă" : "persoane așteaptă"} acest interval.`
                    : "Nimeni nu așteaptă încă acest interval."}
              </p>
            )}

            <div className="space-y-2 pt-1">
              {!isFull && !isMember && (
                <ActionButton busy={busy} onClick={() => action.mutate("joinLobby")}>
                  Alătură-te echipei
                </ActionButton>
              )}
              {lobby.isParticipant && (
                <ActionButton
                  busy={busy}
                  variant="outline"
                  onClick={() => action.mutate("leaveLobby")}
                >
                  Retrage-te
                </ActionButton>
              )}
              {isFull && !isMember && !waitlist?.myPosition && (
                <ActionButton
                  busy={busy || waitlistQuery.isLoading}
                  onClick={() => action.mutate("joinWaitlist")}
                >
                  Intră pe lista de așteptare
                </ActionButton>
              )}
              {isFull && waitlist?.myPosition && (
                <ActionButton
                  busy={busy}
                  variant="outline"
                  onClick={() => action.mutate("leaveWaitlist")}
                >
                  Părăsește lista de așteptare
                </ActionButton>
              )}
              {lobby.isOrganizer && !isFull && (
                <p className="text-[11px] text-center text-slate-500">
                  Rezervarea ta se confirmă automat când echipa se completează.
                </p>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function ActionButton({
  busy,
  variant,
  onClick,
  children,
}: {
  busy: boolean;
  variant?: "outline";
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      type="button"
      variant={variant}
      disabled={busy}
      onClick={onClick}
      className={
        variant === "outline"
          ? "w-full h-11 rounded-xl text-sm font-semibold"
          : "w-full h-11 rounded-xl bg-ink hover:bg-ink/88 text-white font-bold text-sm"
      }
    >
      {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
      {children}
    </Button>
  );
}

export default SlotDetailsDialog;
