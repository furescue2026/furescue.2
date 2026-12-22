import type {
  RescuerAnalyticsData,
  RescuerAnalyticsRange,
} from "@/domain/rescuer-analytics";

export interface RescuerAnalyticsQuery {
  range?: RescuerAnalyticsRange;
}

/** Port for the rescuer's personal analytics (`GET /api/rescuer/analytics`). */
export interface RescuerAnalyticsDataSource {
  loadAnalytics(query?: RescuerAnalyticsQuery): Promise<RescuerAnalyticsData>;
}
