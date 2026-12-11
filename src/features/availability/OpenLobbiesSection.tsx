import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { ro } from "date-fns/locale";
import { ChevronRight, Users } from "lucide-react";
import { apiClient } from "@/api/client";
import type { OpenLobby } from "@/api/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

interface OpenLobbiesSectionProps {
  onOpenLobby: (lobby: OpenLobby) => void;
}

const VIZIBILE = 4;

/**
 * „Meciuri deschise”: echipele care caută coechipieri pe toate terenurile, ca studenții
 * să le găsească fără să caute zi cu zi în orar.
 */
export function OpenLobbiesSection({ onOpenLobby }: OpenLobbiesSectionProps) {
  const [showAll, setShowAll] = useState(false);
  const { data: lobbies = [] } = useQuery({
    queryKey: ["openLobbies"],
    queryFn: () => apiClient.lobbies.listOpen(),
    refetchInterval: 15000,
  });

  if (lobbies.length === 0) return null;
  const visible = showAll ? lobbies : lobbies.slice(0, VIZIBILE);

  return (
    <Card className="rounded-2xl border border-sky-200/80 bg-sky-50/40 p-5 sm:p-6 shadow-xs space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-base font-bold text-foreground">
          <Users className="h-4 w-4 text-sky-700" aria-hidden="true" />
          Meciuri deschise · caut coechipieri
        </h3>
        <Badge variant="secondary" className="bg-sky-100 text-sky-800 font-bold">
          {lobbies.length}
        </Badge>
      </div>

      <ul className="grid gap-2 sm:grid-cols-2">
        {visible.map((lobby) => {
          const start = new Date(lobby.start);
          const end = new Date(lobby.end);
          return (
            <li key={lobby.reservationId}>
              <button
                type="button"
                onClick={() => onOpenLobby(lobby)}
                className="flex w-full items-center gap-3 rounded-xl border border-sky-200 bg-card p-3 text-left transition-colors hover:border-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-foreground">
                    {lobby.resourceName}
                    {lobby.sport && (
                      <span className="ml-1.5 text-[10px] font-semibold uppercase text-sky-700">
                        {lobby.sport}
                      </span>
                    )}
                  </p>
                  <p className="text-xs capitalize text-muted-foreground">
                    {format(start, "EEE d MMM · HH:mm", { locale: ro })} – {format(end, "HH:mm")}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    Organizator: {lobby.organizerName ?? "—"}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <span className="block text-xs font-bold text-sky-800">
                    {lobby.filled}/{lobby.capacity ?? "?"} locuri
                  </span>
                  {lobby.isCurrentUserJoined ? (
                    <span className="text-[10px] font-semibold text-emerald-700">✓ În echipă</span>
                  ) : (
                    <span className="inline-flex items-center text-[10px] font-semibold text-sky-700">
                      Alătură-te <ChevronRight className="h-3 w-3" aria-hidden="true" />
                    </span>
                  )}
                </div>
              </button>
            </li>
          );
        })}
      </ul>

      {lobbies.length > VIZIBILE && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="w-full text-xs font-semibold text-sky-800"
          onClick={() => setShowAll((v) => !v)}
        >
          {showAll ? "Arată mai puține" : `Arată toate (${lobbies.length})`}
        </Button>
      )}
    </Card>
  );
}

export default OpenLobbiesSection;
