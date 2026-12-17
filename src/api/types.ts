import type { components, paths } from "./schema";

export type Schemas = components["schemas"];

export type Resource = Schemas["ResourceRead"];
export type ResourceCreate = Schemas["ResourceCreate"];
export type ResourceUpdate = Schemas["ResourceUpdate"];

export type User = Schemas["UserResponse"] & {
  reservationsThisMonth?: number;
  firstName?: string;
  lastName?: string;
};
export type UserRole = "student" | "profesor" | "administrator";

export type Reservation = Schemas["ReservationRead"] & {
  resource?: Schemas["ResourceRead"];
  amount?: number;
  resourceName?: string;
  totalPrice?: number;
  /** Seria săptămânală din care face parte (IP-70); lipsește la rezervările simple */
  seriesId?: string | null;
};
export type ReservationCreate = Schemas["ReservationCreate"];
export type RecurringReservationCreate = {
  resourceId: number;
  start: string;
  end: string;
  /** Numărul total de săptămâni, inclusiv prima apariție (2–8) */
  weeks: number;
};
export type RecurringSeries = { seriesId: string; reservations: Reservation[] };
export type Lobby = Schemas["LobbyRead"];
export type WaitlistInfo = Schemas["WaitlistRead"];
export type OpenLobby = Schemas["OpenLobby"];
export type ReservationStatus = "ACTIVA" | "ANULATA" | "FINALIZATA" | "NEPREZENTARE";
export type PaymentStatus = "ACHITATA" | "NEACHITATA";

export type AvailabilitySlot = Schemas["AvailabilitySlot"];
export type SlotStatus = AvailabilitySlot["status"];

export type MaintenanceBlock = Schemas["MaintenanceBlockRead"];
export type MaintenanceBlockCreate = Schemas["MaintenanceBlockCreate"];

export type FinancialReport = Schemas["FinancialReport"];
export type OccupancyReport = Schemas["OccupancyReport"];

export type { paths };

