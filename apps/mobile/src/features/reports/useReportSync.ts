import { useEffect } from "react";

import { reportSync } from "@/data";
import { registerReportBackgroundTask } from "@/data/report-background-task";

/**
 * Keeps the offline report queue draining while the app is alive and registers
 * the OS background job for when it is closed. Mount once at the app root.
 */
export function useReportSync(): void {
  useEffect(() => {
    const stop = reportSync.start();
    void registerReportBackgroundTask();
    return stop;
  }, []);
}
