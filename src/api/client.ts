import createClient, { type Middleware } from "openapi-fetch";
import type { paths } from "./schema";
import type {
  Resource,
  ResourceCreate,
  ResourceUpdate,
  User,
  Reservation,
  ReservationCreate,
  RecurringReservationCreate,
  RecurringSeries,
  AvailabilitySlot,
  Lobby,
  OpenLobby,
  WaitlistInfo,
  MaintenanceBlock,
  MaintenanceBlockCreate,
  FinancialReport,
  OccupancyReport,
  PaymentStatus,
} from "./types";
import { mapeazaEroareApi } from "@/lib/erori";

export const API_BASE_URL =
  import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || "/api/v1";

const TOKEN_KEY = "usv_token";

/** Token-ul JWT salvat la autentificare (sesiune curentă sau „ține-mă minte”). */
export function getAuthToken(): string | null {
  return sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY);
}

/** Antete JSON standard, cu Authorization atunci când utilizatorul este autentificat. */
export function authHeaders(): Record<string, string> {
  const token = getAuthToken();
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

const AUTH_PAGES = ["/login", "/inregistrare", "/parola-uitata"];

/**
 * IP-84: un 401 la o cerere trimisă cu token înseamnă sesiune expirată sau invalidă.
 * Se șterge sesiunea și se merge la /login?expirat=1 („Sesiunea ta a expirat”).
 * Fără token (vizitator) sau pe paginile de autentificare nu se face nimic.
 */
export function handleUnauthorized(status: number): void {
  if (status !== 401 || !getAuthToken()) return;
  if (AUTH_PAGES.some((page) => window.location.pathname.startsWith(page))) return;
  expireSession();
}

/** Șterge sesiunea și redirecționează la login cu mesajul de sesiune expirată. */
export function expireSession(): void {
  for (const storage of [sessionStorage, localStorage]) {
    storage.removeItem(TOKEN_KEY);
    storage.removeItem("usv_user");
  }
  window.location.assign("/login?expirat=1");
}

/** fetch pentru cererile care nu trec prin openapi-fetch, cu aceeași tratare a lui 401. */
export async function apiFetch(input: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(input, init);
  handleUnauthorized(response.status);
  return response;
}

export class ApiError extends Error {
  public status: number;
  public detail?: string;

  constructor(status: number, message: string, detail?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

// Middleware pentru atașarea automată a token-ului JWT și tratarea răspunsurilor 401
const authMiddleware: Middleware = {
  async onRequest({ request }) {
    const token = getAuthToken();
    if (token) {
      request.headers.set("Authorization", `Bearer ${token}`);
    }
    return request;
  },
  async onResponse({ response }) {
    handleUnauthorized(response.status);
    return response;
  },
};

/**
 * Clientul HTTP OpenAPI tipizat generat din schema OpenAPI
 */
export const api = createClient<paths>({
  baseUrl: API_BASE_URL,
});

api.use(authMiddleware);

/**
 * Helper generic pentru parsare rezultate sau aruncare ApiError
 */
async function handleResult<T>(
  promise: Promise<{ data?: T; error?: unknown; response?: Response }>
): Promise<T> {
  const res = await promise;
  if (res.error) {
    const status = res.response?.status || 500;
    const friendlyMessage = mapeazaEroareApi(res.error);
    const detail =
      typeof res.error === "object" && res.error !== null && "detail" in res.error
        ? String((res.error as { detail: unknown }).detail)
        : undefined;
    throw new ApiError(status, friendlyMessage, detail);
  }
  return res.data as T;
}

/**
 * Cerere pentru echipe / lista de așteptare. Mesajul backend-ului e păstrat
 * („Echipa este deja completa”, „Esti deja pe lista de asteptare”), pentru că
 * maparea generică ar transforma orice 409 în „interval ocupat”.
 */
async function slotRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const rawRes = await apiFetch(`${API_BASE_URL}${path}`, { ...init, headers: authHeaders() });
  const data = await rawRes.json().catch(() => ({}));
  if (!rawRes.ok) {
    const detail = typeof data?.detail === "string" ? data.detail : undefined;
    throw new ApiError(
      rawRes.status,
      detail || mapeazaEroareApi({ status: rawRes.status }),
      detail
    );
  }
  return data as T;
}

/**
 * API Client cu metode complet tipizate pentru consum direct în componente / hook-uri
 */
export const apiClient = {
  auth: {
    login: async (email: string, password: string) => {
      // Backend-ul FastAPI folosește fluxul OAuth2 Password Request Form (application/x-www-form-urlencoded)
      const formBody = new URLSearchParams();
      formBody.append("username", email.trim());
      formBody.append("password", password);

      try {
        const rawRes = await apiFetch(`${API_BASE_URL}/auth/login`, {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: formBody.toString(),
        });

        const rawData = await rawRes.json().catch(() => ({}));
        if (!rawRes.ok) {
          const detail = rawData?.detail || rawData?.message;
          const status = rawRes.status;
          throw new ApiError(
            status,
            mapeazaEroareApi({ status, detail }),
            typeof detail === "string" ? detail : undefined
          );
        }

        const accessToken = (rawData.access_token || rawData.accessToken) as string;
        const tokenType = (rawData.token_type || rawData.tokenType || "bearer") as string;

        if (!accessToken) {
          throw new ApiError(401, "Nu s-a primit un token valid de la server.");
        }

        return { accessToken, tokenType };
      } catch (err: unknown) {
        if (err instanceof ApiError) {
          throw err;
        }
        throw new ApiError(401, mapeazaEroareApi(err));
      }
    },

    register: async (data: {
      email: string;
      password: string;
      fullName: string;
      phone?: string;
    }) => {
      const parts = data.fullName.trim().split(" ");
      const firstName = parts[0] || data.fullName.trim();
      const lastName = parts.slice(1).join(" ") || "Student";

      const rawRes = await apiFetch(`${API_BASE_URL}/auth/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: data.email.trim(),
          password: data.password,
          firstName,
          lastName,
          first_name: firstName,
          last_name: lastName,
          fullName: data.fullName.trim(),
          phone: data.phone?.trim() || undefined,
        }),
      });

      const rawData = await rawRes.json().catch(() => ({}));
      if (!rawRes.ok) {
        const detail = rawData?.detail || rawData?.message;
        const status = rawRes.status;
        throw new ApiError(
          status,
          mapeazaEroareApi({ status, detail }),
          typeof detail === "string" ? detail : undefined
        );
      }

      return rawData as User;
    },

    me: async (): Promise<User> => {
      const rawRes = await apiFetch(`${API_BASE_URL}/users/me`, {
        headers: authHeaders(),
      });

      if (!rawRes.ok) {
        const rawData = await rawRes.json().catch(() => ({}));
        throw new ApiError(rawRes.status, "Sesiunea a expirat sau este invalidă.", rawData?.detail);
      }

      const data = await rawRes.json();
      return {
        ...data,
        fullName:
          data.fullName ||
          `${data.firstName || data.first_name || ""} ${data.lastName || data.last_name || ""}`.trim() ||
          data.email,
        firstName: data.firstName || data.first_name || "",
        lastName: data.lastName || data.last_name || "",
        isBlocked: Boolean(data.isBlocked ?? data.blocked ?? false),
        role: (data.role || "student").toLowerCase(),
      } as User;
    },
  },

  resources: {
    list: async (params?: { sport?: string; type?: "teren" | "bazin" }): Promise<Resource[]> => {
      return handleResult(
        api.GET("/resources", {
          params: { query: params },
        })
      );
    },

    get: async (id: number): Promise<Resource> => {
      return handleResult(
        api.GET("/resources/{resourceId}", {
          params: { path: { resourceId: id } },
        })
      );
    },

    getAvailability: async (id: number, dateStr: string): Promise<AvailabilitySlot[]> => {
      return handleResult(
        api.GET("/resources/{resourceId}/availability", {
          params: {
            path: { resourceId: id },
            query: { date: dateStr },
          },
        })
      );
    },

    create: async (data: ResourceCreate): Promise<Resource> => {
      return handleResult(
        api.POST("/resources", {
          body: data,
        })
      );
    },

    update: async (id: number, data: ResourceUpdate): Promise<Resource> => {
      return handleResult(
        api.PATCH("/resources/{resourceId}", {
          params: { path: { resourceId: id } },
          body: data,
        })
      );
    },

    delete: async (id: number): Promise<void> => {
      const res = await api.DELETE("/resources/{resourceId}", {
        params: { path: { resourceId: id } },
      });
      if (res.error) {
        throw new ApiError(res.response?.status || 500, mapeazaEroareApi(res.error));
      }
    },
  },

  reservations: {
    list: async (params?: {
      status?: "ACTIVA" | "ANULATA" | "FINALIZATA" | "NEPREZENTARE";
      resourceId?: number;
      from?: string;
      to?: string;
    }): Promise<Reservation[]> => {
      const url = new URL(`${API_BASE_URL}/reservations`, window.location.origin);
      if (params?.status) url.searchParams.append("status", params.status);
      if (params?.resourceId) url.searchParams.append("resourceId", String(params.resourceId));
      if (params?.from) url.searchParams.append("from", params.from);
      if (params?.to) url.searchParams.append("to", params.to);

      const rawRes = await apiFetch(url.toString(), {
        headers: authHeaders(),
      });

      if (!rawRes.ok) {
        const errorData = await rawRes.json().catch(() => ({}));
        throw new ApiError(rawRes.status, mapeazaEroareApi(errorData), errorData?.detail);
      }
      const listData = (await rawRes.json()) as Reservation[];
      return listData.map((r) => ({
        ...r,
        resourceId: r.resourceId || r.resource?.id || 0,
        resourceName: r.resourceName || r.resource?.name || "Facilitate USV",
        amount: r.amount ?? r.totalPrice ?? 0,
        totalPrice: r.totalPrice ?? r.amount ?? 0,
      }));
    },

    get: async (id: number): Promise<Reservation> => {
      const rawRes = await apiFetch(`${API_BASE_URL}/reservations/${id}`, {
        headers: authHeaders(),
      });

      if (!rawRes.ok) {
        const errorData = await rawRes.json().catch(() => ({}));
        throw new ApiError(rawRes.status, mapeazaEroareApi(errorData), errorData?.detail);
      }
      const r = (await rawRes.json()) as Reservation;
      return {
        ...r,
        resourceId: r.resourceId || r.resource?.id || 0,
        resourceName: r.resourceName || r.resource?.name || "Facilitate USV",
        amount: r.amount ?? r.totalPrice ?? 0,
        totalPrice: r.totalPrice ?? r.amount ?? 0,
      };
    },

    create: async (data: ReservationCreate): Promise<Reservation> => {
      const rawRes = await apiFetch(`${API_BASE_URL}/reservations`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          resourceId: data.resourceId,
          start: data.start,
          end: data.end,
          ...(data.openLobby ? { openLobby: true, playersNeeded: data.playersNeeded } : {}),
        }),
      });

      const rawData = await rawRes.json().catch(() => ({}));
      if (!rawRes.ok) {
        const detail = rawData?.detail || rawData?.message;
        throw new ApiError(
          rawRes.status,
          mapeazaEroareApi({ status: rawRes.status, detail }),
          typeof detail === "string" ? detail : undefined
        );
      }
      return rawData as Reservation;
    },

    cancel: async (id: number): Promise<Reservation> => {
      const rawRes = await apiFetch(`${API_BASE_URL}/reservations/${id}`, {
        method: "DELETE",
        headers: authHeaders(),
      });

      const rawData = await rawRes.json().catch(() => ({}));
      if (!rawRes.ok) {
        const detail = rawData?.detail || rawData?.message;
        throw new ApiError(
          rawRes.status,
          mapeazaEroareApi({ status: rawRes.status, detail }),
          typeof detail === "string" ? detail : undefined
        );
      }
      return rawData as Reservation;
    },

    setPayment: async (id: number, paymentStatus: PaymentStatus): Promise<Reservation> => {
      const rawRes = await apiFetch(`${API_BASE_URL}/reservations/${id}/payment`, {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify({ paymentStatus }),
      });

      const rawData = await rawRes.json().catch(() => ({}));
      if (!rawRes.ok) {
        const detail = rawData?.detail || rawData?.message;
        throw new ApiError(
          rawRes.status,
          mapeazaEroareApi({ status: rawRes.status, detail }),
          typeof detail === "string" ? detail : undefined
        );
      }
      return rawData as Reservation;
    },

    markNoShow: async (id: number): Promise<Reservation> => {
      const rawRes = await apiFetch(`${API_BASE_URL}/reservations/${id}/no-show`, {
        method: "POST",
        headers: authHeaders(),
      });
      const data = await rawRes.json();
      if (!rawRes.ok) {
        throw new ApiError(rawRes.status, mapeazaEroareApi(data), data.detail);
      }
      return data as Reservation;
    },

    /** Organizatorul, sportul și echipa unui interval rezervat. */
    /** Rezervare săptămânală (IP-70): seria se creează doar dacă toate aparițiile sunt valide */
    createRecurring: (data: RecurringReservationCreate) =>
      slotRequest<RecurringSeries>("/reservations/recurring", {
        method: "POST",
        body: JSON.stringify(data),
      }),

    /** Anulează aparițiile viitoare ale seriei care se mai pot anula (≥ 2 ore înainte) */
    cancelSeries: (seriesId: string) =>
      slotRequest<Reservation[]>(`/reservations/series/${encodeURIComponent(seriesId)}`, {
        method: "DELETE",
      }),

    lobby: (id: number) => slotRequest<Lobby>(`/reservations/${id}/lobby`),

    joinLobby: (id: number) =>
      slotRequest<Lobby>(`/reservations/${id}/participants`, { method: "POST" }),

    leaveLobby: (id: number) =>
      slotRequest<Lobby>(`/reservations/${id}/participants`, { method: "DELETE" }),
  },

  lobbies: {
    /** Meciurile viitoare care caută coechipieri (toate terenurile sau unul). */
    listOpen: (resourceId?: number) =>
      slotRequest<OpenLobby[]>(resourceId ? `/lobbies?resourceId=${resourceId}` : "/lobbies"),
  },

  waitlist: {
    /** Câți așteaptă pentru intervalul ocupat de rezervarea dată și poziția ta. */
    get: (reservationId: number) => slotRequest<WaitlistInfo>(`/waitlist/${reservationId}`),

    join: (reservationId: number) =>
      slotRequest<WaitlistInfo>("/waitlist/join", {
        method: "POST",
        body: JSON.stringify({ reservationId }),
      }),

    leave: (reservationId: number) =>
      slotRequest<WaitlistInfo>(`/waitlist/leave?reservationId=${reservationId}`, {
        method: "DELETE",
      }),
  },

  users: {
    list: async (params?: {
      role?: "student" | "profesor" | "administrator";
      blocked?: boolean;
    }): Promise<User[]> => {
      const url = new URL(`${API_BASE_URL}/users`, window.location.origin);
      if (params?.role) url.searchParams.append("role", params.role);
      if (params?.blocked !== undefined) url.searchParams.append("blocked", String(params.blocked));

      const rawRes = await apiFetch(url.toString(), {
        headers: authHeaders(),
      });

      if (!rawRes.ok) {
        const errorData = await rawRes.json().catch(() => ({}));
        throw new ApiError(rawRes.status, mapeazaEroareApi(errorData), errorData?.detail);
      }

      const listData = await rawRes.json();
      return (listData as Record<string, unknown>[]).map((u) => ({
        ...u,
        fullName:
          (u.fullName as string) ||
          `${(u.firstName as string) || ""} ${(u.lastName as string) || ""}`.trim() ||
          (u.email as string),
        isBlocked: Boolean(u.isBlocked ?? u.blocked ?? false),
        role: String(u.role || "student").toLowerCase() as "student" | "profesor" | "administrator",
      })) as User[];
    },

    unblock: async (userId: number): Promise<User> => {
      const rawRes = await apiFetch(`${API_BASE_URL}/users/${userId}/unblock`, {
        method: "POST",
        headers: authHeaders(),
      });

      if (!rawRes.ok) {
        const errorData = await rawRes.json().catch(() => ({}));
        throw new ApiError(rawRes.status, mapeazaEroareApi(errorData), errorData?.detail);
      }

      const u = (await rawRes.json()) as Record<string, unknown>;
      return {
        ...u,
        fullName:
          (u.fullName as string) ||
          `${(u.firstName as string) || ""} ${(u.lastName as string) || ""}`.trim() ||
          (u.email as string),
        isBlocked: Boolean(u.isBlocked ?? u.blocked ?? false),
        role: String(u.role || "student").toLowerCase() as "student" | "profesor" | "administrator",
      } as User;
    },
  },

  maintenance: {
    list: async (resourceId?: number): Promise<MaintenanceBlock[]> => {
      try {
        const rawRes = await fetch(`${API_BASE_URL}/maintenance-blocks`, {
          headers: authHeaders(),
        });
        if (rawRes.ok) {
          const blocks = (await rawRes.json()) as MaintenanceBlock[];
          return resourceId ? blocks.filter((b) => b.resourceId === resourceId) : blocks;
        }
      } catch {
        // Fallback către stocare locală
      }

      const stored = localStorage.getItem("usv_maintenance_blocks");
      const localBlocks: MaintenanceBlock[] = stored ? JSON.parse(stored) : [];
      return resourceId ? localBlocks.filter((b) => b.resourceId === resourceId) : localBlocks;
    },

    create: async (data: MaintenanceBlockCreate): Promise<MaintenanceBlock> => {
      try {
        const rawRes = await fetch(`${API_BASE_URL}/maintenance-blocks`, {
          method: "POST",
          headers: authHeaders(),
          body: JSON.stringify(data),
        });
        if (rawRes.ok) {
          return (await rawRes.json()) as MaintenanceBlock;
        }
      } catch {
        // Fallback către stocare locală
      }

      const stored = localStorage.getItem("usv_maintenance_blocks");
      const localBlocks: MaintenanceBlock[] = stored ? JSON.parse(stored) : [];
      const newBlock: MaintenanceBlock = {
        id: Date.now(),
        resourceId: data.resourceId,
        start: data.start,
        end: data.end,
        reason: data.reason || "Mentenanță tehnică",
      };
      localBlocks.push(newBlock);
      localStorage.setItem("usv_maintenance_blocks", JSON.stringify(localBlocks));
      return newBlock;
    },

    delete: async (blockId: number): Promise<void> => {
      try {
        await fetch(`${API_BASE_URL}/maintenance-blocks/${blockId}`, {
          method: "DELETE",
          headers: authHeaders(),
        });
      } catch {
        // Fallback
      }

      const stored = localStorage.getItem("usv_maintenance_blocks");
      if (stored) {
        const localBlocks: MaintenanceBlock[] = JSON.parse(stored);
        const filtered = localBlocks.filter((b) => b.id !== blockId);
        localStorage.setItem("usv_maintenance_blocks", JSON.stringify(filtered));
      }
    },
  },

  reports: {
    financial: async (params?: {
      month?: string;
      format?: "json" | "csv" | "xlsx" | "pdf";
    }): Promise<FinancialReport> => {
      const res = (await api.GET("/reports/financial", {
        params: { query: params },
      })) as { data?: FinancialReport; error?: unknown; response?: Response };
      if (res.error) {
        throw new ApiError(res.response?.status || 500, mapeazaEroareApi(res.error));
      }
      return res.data as FinancialReport;
    },

    occupancy: async (params?: {
      month?: string;
      format?: "json" | "csv" | "xlsx" | "pdf";
    }): Promise<OccupancyReport> => {
      const res = (await api.GET("/reports/occupancy", {
        params: { query: params },
      })) as { data?: OccupancyReport; error?: unknown; response?: Response };
      if (res.error) {
        throw new ApiError(res.response?.status || 500, mapeazaEroareApi(res.error));
      }
      return res.data as OccupancyReport;
    },
  },
};

export default api;
