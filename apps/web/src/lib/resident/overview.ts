import {
  adoptionsService,
  authService,
  messagingService,
  prisma,
  reportsService,
  type Actor,
} from "@furescue/core";

/** Shared resident overview: profile, activity counts, reports, applications. */
export async function getResidentOverview(userId: string) {
  const user = await authService.me(userId);
  const actor: Actor = {
    userId: user.id,
    role: user.role,
    barangayId: user.barangayId,
  };

  const [reportPage, adoptionPage, barangay, notificationCounts] =
    await Promise.all([
      reportsService.list({
        reporterUserId: user.id,
        includeDuplicates: true,
        page: 1,
        pageSize: 10,
      }),
      adoptionsService.list({ page: 1, pageSize: 10 }, actor),
      user.barangayId != null
        ? prisma.barangay.findUnique({
            where: { id: user.barangayId },
            select: { name: true },
          })
        : Promise.resolve(null),
      messagingService.getNotificationCounts(actor),
    ]);

  const statuses = adoptionPage.items.map((item) => item.status);
  const count = (...wanted: string[]) =>
    statuses.filter((status) => wanted.includes(status)).length;

  return {
    user,
    actor,
    barangayName: barangay?.name ?? null,
    unreadNotifications: notificationCounts.unread,
    stats: {
      reportsSubmitted: reportPage.meta.total,
      applications: adoptionPage.meta.total,
      approved: count("approved", "completed"),
      interviewsScheduled: count("interview_scheduled"),
    },
    reports: reportPage.items,
    applications: adoptionPage.items,
  };
}
