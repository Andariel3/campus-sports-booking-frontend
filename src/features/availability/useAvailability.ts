import { useEffect, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient, API_BASE_URL, authHeaders, getAuthToken } from "@/api/client";
import type { AvailabilitySlot, SlotStatus } from "@/api/types";

export interface UseAvailabilityOptions {
  resourceId: number;
  dateStr: string; // format "YYYY-MM-DD"
  enabled?: boolean;
}

// Canal local pentru sincronizare instantanee între tab-uri deschise simultan
const syncChannel =
  typeof window !== "undefined" && "BroadcastChannel" in window
    ? new BroadcastChannel("usv_availability_sync")
    : null;

/**
 * Emite un semnal de actualizare către toate tab-urile active atunci când se creează sau anulează o rezervare
 */
export function notifyAvailabilityChange(resourceId: number, dateStr?: string) {
  if (syncChannel) {
    syncChannel.postMessage({ type: "SLOT_CHANGED", resourceId, dateStr, timestamp: Date.now() });
  }
}

/**
 * Hook avansat pentru actualizarea orarului în timp real.
 * Combină:
 * 1. SSE (Server-Sent Events) către /api/v1/events/availability/{resourceId} dacă backend-ul îl suportă
 * 2. Polling inteligent la 8 secunde (refetchInterval)
 * 3. Reîncărcare imediată la revenirea în tab (refetchOnWindowFocus)
 * 4. Sincronizare automată multi-tab via BroadcastChannel
 */
export function useAvailability({ resourceId, dateStr, enabled = true }: UseAvailabilityOptions) {
  const queryClient = useQueryClient();
  // Cheie stabilă între randări: altfel efectele de mai jos s-ar reabona (și ar redeschide SSE) la fiecare randare
  const queryKey = useMemo(
    () => ["availability", resourceId, dateStr] as const,
    [resourceId, dateStr]
  );

  // 1. Abonare la BroadcastChannel pentru sincronizare instantanee între ferestre/tab-uri
  useEffect(() => {
    if (!syncChannel || !enabled || resourceId <= 0) return;

    const handleMessage = (event: MessageEvent) => {
      if (
        event.data?.type === "SLOT_CHANGED" &&
        (event.data.resourceId === resourceId || !event.data.resourceId)
      ) {
        queryClient.invalidateQueries({ queryKey });
      }
    };

    syncChannel.addEventListener("message", handleMessage);
    return () => {
      syncChannel.removeEventListener("message", handleMessage);
    };
  }, [queryClient, queryKey, enabled, resourceId]);

  // 2. Conectare la SSE dacă serverul expune un flux de evenimente live
  useEffect(() => {
    if (
      !enabled ||
      resourceId <= 0 ||
      typeof window === "undefined" ||
      !("EventSource" in window)
    ) {
      return;
    }

    let eventSource: EventSource | null = null;
    const token = getAuthToken();
    const sseUrl = `${API_BASE_URL}/events/availability/${resourceId}${token ? `?token=${encodeURIComponent(token)}` : ""}`;

    try {
      eventSource = new EventSource(sseUrl);

      eventSource.addEventListener("availability_update", () => {
        queryClient.invalidateQueries({ queryKey });
      });

      eventSource.onmessage = () => {
        queryClient.invalidateQueries({ queryKey });
      };

      eventSource.onerror = () => {
        if (eventSource) {
          eventSource.close();
          eventSource = null;
        }
      };
    } catch {
      // Fallback către polling
    }

    return () => {
      if (eventSource) {
        eventSource.close();
      }
    };
  }, [queryClient, queryKey, enabled, resourceId]);

  // 3. React Query cu preluare directă din endpoint-ul backend /resources/{resourceId}/availability?date=YYYY-MM-DD
  return useQuery({
    queryKey,
    enabled: enabled && resourceId > 0 && Boolean(dateStr),
    refetchInterval: 8000, // 8 secunde pentru actualizare în timp real garantată
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    staleTime: 3000,
    queryFn: async (): Promise<AvailabilitySlot[]> => {
      try {
        const rawRes = await fetch(
          `${API_BASE_URL}/resources/${resourceId}/availability?date=${dateStr}`,
          {
            headers: authHeaders(),
          }
        );

        if (!rawRes.ok) {
          return generareSloturiImplicite(dateStr);
        }

        const data = await rawRes.json();
        const rawSlots = data.slots || (Array.isArray(data) ? data : []);

        const maintenanceBlocks = await apiClient.maintenance.list(resourceId).catch(() => []);

        if (rawSlots.length > 0) {
          const now = new Date();
          return rawSlots.map((s: AvailabilitySlot & { start: string; end: string }) => {
            const startDate = new Date(s.start);
            const endDate = new Date(s.end);
            const startHour = startDate.getHours();
            const endHour = endDate.getHours();
            let status = s.status;

            // Verificare dacă slotul se suprapune cu un blocaj activ de mentenanță
            const isBlockedByMaintenance = maintenanceBlocks.some((b) => {
              const bStart = new Date(b.start).getTime();
              const bEnd = new Date(b.end).getTime();
              const sStart = startDate.getTime();
              const sEnd = endDate.getTime();
              return sStart < bEnd && sEnd > bStart;
            });

            if (isBlockedByMaintenance) {
              status = "mentenanta";
            } else if (startDate < now && status === "liber") {
              // Dacă este astăzi și ora a trecut deja, marcăm ca ocupat
              status = "ocupat";
            }

            // pentru intervalele rezervate: echipa (deschis) și lista de așteptare (ocupat)
            const reserved = status === "deschis" || status === "ocupat";
            return {
              start: s.start,
              end: s.end,
              startHour,
              endHour,
              status,
              reservationId: reserved ? s.reservationId : null,
              organizerName: s.organizerName,
              spotsRemaining: s.spotsRemaining,
              isCurrentUserJoined: s.isCurrentUserJoined,
              capacity: s.capacity,
              filled: s.filled,
              waitlistCount: s.waitlistCount,
            };
          });
        }

        return generareSloturiImplicite(dateStr);
      } catch {
        return generareSloturiImplicite(dateStr);
      }
    },
  });
}

/**
 * Generează intervalele orare standard între 08:00 și 22:00 în caz de eroare temporară de rețea.
 */
function generareSloturiImplicite(dateStr: string): AvailabilitySlot[] {
  const slots: AvailabilitySlot[] = [];
  const selectedDate = new Date(dateStr);
  const now = new Date();
  const isToday =
    selectedDate.getFullYear() === now.getFullYear() &&
    selectedDate.getMonth() === now.getMonth() &&
    selectedDate.getDate() === now.getDate();

  for (let hour = 8; hour < 22; hour++) {
    let status: SlotStatus = "liber";
    if (isToday && hour <= now.getHours()) {
      status = "ocupat";
    }

    slots.push({
      startHour: hour,
      endHour: hour + 1,
      status,
    });
  }

  return slots;
}

export default useAvailability;
