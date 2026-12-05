import type { CreatedReport } from "@/domain/report-submission";

import { loadNotifications } from "./notifications-module";
import { ensurePushChannel } from "./push-notifications";

/**
 * Local notification shown after a saved report finally reaches the server.
 * Works while the app is open and from the background sync task; the OS keeps
 * the notification even if the app was closed when the sync ran.
 */
export async function notifyReportSynced(report: CreatedReport): Promise<void> {
  const Notifications = await loadNotifications();
  if (!Notifications) return;

  try {
    await ensurePushChannel();
    await Notifications.scheduleNotificationAsync({
      content: {
        title: "Report sent",
        body: `${report.reportCode} is now with the City Vet team.`,
        data: {
          referenceType: "report",
          referenceId: report.id,
        },
      },
      trigger: null,
    });
  } catch {
    // Notifications are best-effort; the in-app banner still confirms the sync.
  }
}
