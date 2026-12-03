/** One row from `GET /api/notifications` for the signed-in account. */
export interface AppNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  isRead: boolean;
  sentAt: string;
  referenceType: string | null;
  referenceId: string | null;
}

/**
 * Maps a notification's reference to the screen that shows its subject. Kept
 * as data so the bell and the list share one navigation rule.
 */
export function notificationTargetPath(
  notification: Pick<AppNotification, "referenceType" | "referenceId">,
): string | null {
  const id = notification.referenceId;
  if (!notification.referenceType) return null;

  switch (notification.referenceType) {
    case "report":
      return id ? `/report-detail?id=${encodeURIComponent(id)}` : "/report";
    case "adoption_request":
      return "/adoption-applications";
    case "conversation":
      return "/messages";
    case "animal":
    case "vaccination":
    case "heart_rate_log":
      return "/animals";
    case "user":
      return "/profile";
    default:
      return null;
  }
}
