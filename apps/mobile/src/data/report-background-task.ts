import * as BackgroundTask from "expo-background-task";
import * as TaskManager from "expo-task-manager";
import { Platform } from "react-native";

import { reportSync } from "./index";

export const REPORT_SYNC_TASK = "furescue-report-sync";

if (Platform.OS !== "web" && !TaskManager.isTaskDefined(REPORT_SYNC_TASK)) {
  TaskManager.defineTask(REPORT_SYNC_TASK, async () => {
    try {
      await reportSync.syncNow();
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch {
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
}

/**
 * Registers the OS background job that sends saved reports while the app is
 * closed. The OS decides the exact timing (15 minutes minimum, often less
 * frequent on iOS), so this is best-effort rather than instant.
 */
export async function registerReportBackgroundTask(): Promise<void> {
  if (Platform.OS === "web") return;

  try {
    const status = await BackgroundTask.getStatusAsync();
    if (status !== BackgroundTask.BackgroundTaskStatus.Available) return;

    if (await TaskManager.isTaskRegisteredAsync(REPORT_SYNC_TASK)) return;

    await BackgroundTask.registerTaskAsync(REPORT_SYNC_TASK, {
      minimumInterval: 15,
    });
  } catch {
    // Background work is an enhancement; foreground retries still work.
  }
}
