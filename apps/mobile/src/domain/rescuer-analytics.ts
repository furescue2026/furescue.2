import type {
  AssignmentStatus,
  ReportSpecies,
  UrgencyLevel,
} from "./rescuer";

export type RescuerAnalyticsRange = "7d" | "30d" | "90d" | "12m" | "all";

export interface RescuerAnalyticsSlice {
  label: string;
  value: number;
}

export interface RescuerAnalyticsActivityPoint {
  label: string;
  fullLabel: string;
  assigned: number;
  completed: number;
}

export interface RescuerAnalyticsBarangayRow {
  barangay: string;
  assigned: number;
  completed: number;
  completionRate: number;
  avgResponseHours: number;
}

export interface RescuerAnalyticsRecentRow {
  id: string;
  reportCode: string;
  status: AssignmentStatus;
  urgency: UrgencyLevel;
  species: ReportSpecies;
  barangay: string | null;
  assignedAt: string;
  completedAt: string | null;
}

/** Personal performance analytics returned by the rescuer analytics API. */
export interface RescuerAnalyticsData {
  filters: {
    range: RescuerAnalyticsRange;
    from: string;
    to: string;
    custom: boolean;
  };
  kpis: {
    assigned: number;
    completed: number;
    completionRate: number;
    active: number;
    failed: number;
    declined: number;
    animalsRescued: number;
    activeBarangays: number;
    avgResponseHours: number;
    avgCompletionHours: number;
  };
  deltas: {
    assigned: number;
    completed: number;
    completionRate: number;
    avgResponseHours: number;
  };
  activity: RescuerAnalyticsActivityPoint[];
  statusMix: RescuerAnalyticsSlice[];
  urgencyMix: RescuerAnalyticsSlice[];
  speciesMix: RescuerAnalyticsSlice[];
  barangayTable: RescuerAnalyticsBarangayRow[];
  recent: RescuerAnalyticsRecentRow[];
}
