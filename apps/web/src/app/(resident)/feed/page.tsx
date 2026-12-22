import type { Metadata } from "next";
import { CalendarDays, MapPin, MessageCircle, PawPrint } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { prisma } from "@furescue/core";

import { AdoptAnimals } from "@/components/adoptions/adopt-animals";
import { ChatDockProvider, MessageButton } from "@/components/messages/chat-dock";
import { MyReports } from "@/components/reports/my-reports";
import { FeedPostComposer } from "@/components/resident/feed-post-composer";
import { ResidentFeedTabs } from "@/components/resident/feed-tabs";
import { ResidentRightRail } from "@/components/resident-right-rail";
import { Badge } from "@/components/ui/badge";
import { ToastProvider } from "@/components/ui/toast";
import { UserAvatar } from "@/components/ui/user-avatar";
import { getResidentAdoptableAnimals } from "@/lib/resident/adoptables";
import { readSession } from "@/lib/auth/session";
import { getResidentOverview } from "@/lib/resident/overview";
import { getAdoptablePets, getRecentChats } from "@/lib/resident/right-rail";

export const metadata: Metadata = {
  title: "Your feed — FuRescue",
  description:
    "The latest animals posted by the Mati City community, in one feed.",
};

export const dynamic = "force-dynamic";

const BREED_LABELS: Record<string, string> = {
  aspin: "Aspin",
  puspin: "Puspin",
  mixed: "Mixed breed",
  other: "Other",
};

const SIZE_LABELS: Record<string, string> = {
  small: "Small",
  medium: "Medium",
  large: "Large",
};

function ageLabel(months: number | null) {
  if (months === null || months < 0) return "Age unknown";
  if (months < 1) return "Newborn";
  if (months < 12) return `${months} mo old`;
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return rest === 0
    ? `${years} ${years === 1 ? "year" : "years"} old`
    : `${years} yr ${rest} mo old`;
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "Asia/Manila",
  }).format(date);
}

async function getFeedPosts(userId: string) {
  return prisma.animal.findMany({
    where: {
      deletedAt: null,
      originType: "community_post",
      OR: [
        { listingStatus: "published" },
        { listingStatus: "pending_review", postedByUserId: userId },
      ],
    },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: {
      id: true,
      animalCode: true,
      name: true,
      species: true,
      breedType: true,
      listingStatus: true,
      sex: true,
      estimatedAgeMonths: true,
      size: true,
      colorMarkings: true,
      temperament: true,
      description: true,
      primaryPhotoUrl: true,
      model3dUrl: true,
      isNeutered: true,
      createdAt: true,
      media: {
        where: { mediaType: "photo" },
        orderBy: { sortOrder: "asc" },
        take: 1,
        select: { fileUrl: true },
      },
      vaccinations: { take: 1, select: { id: true } },
      postedBy: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          profilePhotoUrl: true,
          role: { select: { roleName: true } },
          barangay: { select: { name: true } },
        },
      },
    },
  });
}

export default async function FeedPage() {
  const session = await readSession();
  if (!session) redirect("/login");
  if (session.role === "admin") redirect("/admin");

  const overview = await getResidentOverview(session.sub).catch(() => null);
  if (!overview) redirect("/login");

  const { user, stats } = overview;

  const [posts, adoptablePets, chats, adoptable] = await Promise.all([
    getFeedPosts(user.id),
    getAdoptablePets(),
    getRecentChats(overview.actor, user.id),
    getResidentAdoptableAnimals(overview.actor),
  ]);

  return (
    <ToastProvider>
      <ChatDockProvider currentUserId={user.id}>
      <div className="lg:pl-[284px] xl:pr-[312px]">
        <div className="mx-auto flex w-full max-w-[1120px] justify-center gap-5 px-3 pb-20 pt-4 sm:px-4 lg:pt-5">
          <main className="w-full min-w-0 max-w-[640px]">
          <ResidentFeedTabs
            counts={{
              feed: posts.length,
              report: stats.reportsSubmitted,
              adoption: adoptable.animals.length,
            }}
            feed={
              <>
          <FeedPostComposer
            userName={`${user.firstName} ${user.lastName}`.trim()}
            userPhotoUrl={user.profilePhotoUrl}
          />
          {posts.length === 0 ? (
            <div className="rounded-2xl border border-ink/[0.07] bg-white px-6 py-14 text-center">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-clay/10 text-clay">
                <PawPrint className="h-6 w-6" strokeWidth={1.7} />
              </span>
              <h2 className="mt-4 font-display text-xl tracking-[-0.02em] text-ink">
                Your feed is quiet
              </h2>
              <p className="mx-auto mt-2 max-w-[38ch] text-[0.875rem] leading-relaxed text-ink/50">
                Community posts appear here as soon as they are reviewed and
                approved by our team.
              </p>
              <Link
                href="/community"
                className="mt-5 inline-flex h-10 items-center rounded-full bg-ink px-5 text-[0.8125rem] font-medium text-paper transition-colors hover:bg-moss"
              >
                Browse the community
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {posts.map((post) => {
                const image = post.primaryPhotoUrl ?? post.media[0]?.fileUrl ?? null;
                const posterName = post.postedBy
                  ? `${post.postedBy.firstName} ${post.postedBy.lastName}`.trim()
                  : "Community member";
                const posterRole =
                  post.postedBy?.role.roleName === "community_user"
                    ? "Resident"
                    : post.postedBy?.role.roleName === "rescuer"
                      ? "Rescuer"
                      : "FuRescue team";
                const title = post.name ?? post.animalCode;

                return (
                  <article
                    key={post.id}
                    className="overflow-hidden rounded-2xl border border-ink/[0.07] bg-white shadow-[0_1px_2px_rgba(20,30,25,0.04),0_8px_24px_-16px_rgba(20,30,25,0.18)]"
                  >
                    <header className="flex items-start gap-3 px-4 pt-4">
                      <UserAvatar
                        src={post.postedBy?.profilePhotoUrl}
                        className="h-10 w-10"
                        fallbackClassName="bg-clay/15 text-clay"
                        iconClassName="h-4 w-4"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[0.875rem] leading-tight text-ink">
                          <span className="font-semibold">{posterName}</span>{" "}
                          <span className="text-ink/45">
                            shared an animal for adoption
                          </span>
                        </p>
                        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[0.75rem] text-ink/45">
                          <span>{posterRole}</span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3" strokeWidth={1.9} />
                            {post.postedBy?.barangay?.name ?? "Mati City"}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <CalendarDays className="h-3 w-3" strokeWidth={1.9} />
                            {formatDate(post.createdAt)}
                          </span>
                        </p>
                      </div>
                      {post.listingStatus === "pending_review" ? (
                        <Badge tone="pending" surface="light" className="shrink-0">
                          Pending review
                        </Badge>
                      ) : (
                        <Badge tone="info" surface="light" className="shrink-0">
                          For adoption
                        </Badge>
                      )}
                    </header>

                    {post.description && (
                      <p className="whitespace-pre-line px-4 pb-3 pt-3 text-[0.9375rem] leading-[1.6] text-ink/75">
                        {post.description}
                      </p>
                    )}

                    {image ? (
                      <div className="relative border-y border-ink/[0.06] bg-ink/[0.03]">
                        <img
                          src={image}
                          alt={`${title}, ${post.species === "dog" ? "dog" : "cat"} posted for adoption`}
                          className="max-h-[520px] w-full object-cover"
                          loading="lazy"
                        />
                      </div>
                    ) : null}

                    <div className="px-4 py-3.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h2 className="truncate font-display text-xl leading-tight tracking-[-0.02em] text-ink">
                            {title}
                          </h2>
                          <p className="mt-1 text-[0.8125rem] text-ink/50">
                            {post.animalCode}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        <FeedChip>
                          {post.species === "dog" ? "Dog" : "Cat"}
                        </FeedChip>
                        <FeedChip>
                          {BREED_LABELS[post.breedType] ?? post.breedType}
                        </FeedChip>
                        <FeedChip>{ageLabel(post.estimatedAgeMonths)}</FeedChip>
                        {post.sex !== "unknown" && (
                          <FeedChip>
                            {post.sex === "male" ? "Male" : "Female"}
                          </FeedChip>
                        )}
                        {post.size && (
                          <FeedChip>
                            {SIZE_LABELS[post.size] ?? post.size}
                          </FeedChip>
                        )}
                        {post.isNeutered && <FeedChip>Neutered</FeedChip>}
                        {post.vaccinations.length > 0 && (
                          <FeedChip>Vaccinated</FeedChip>
                        )}
                      </div>

                      {(post.temperament || post.colorMarkings) && (
                        <p className="mt-3 text-[0.8125rem] leading-relaxed text-ink/50">
                          {[post.temperament, post.colorMarkings]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      )}
                    </div>

                    <footer className="flex items-center justify-between gap-3 border-t border-ink/[0.06] px-4 py-2.5">
                      <span className="text-[0.75rem] text-ink/40">
                        {post.listingStatus === "pending_review"
                          ? "Only you can see this until FuRescue approves it."
                          : "Posted by the community and reviewed by FuRescue"}
                      </span>
                      {post.postedBy && post.postedBy.id !== user.id && (
                        <MessageButton
                          contact={{
                            id: post.postedBy.id,
                            name: posterName,
                            photo: post.postedBy.profilePhotoUrl,
                          }}
                          className="inline-flex items-center gap-1.5 text-[0.8125rem] font-medium text-clay transition-colors hover:text-moss"
                        >
                          <MessageCircle className="h-4 w-4" strokeWidth={1.9} />
                          Message
                        </MessageButton>
                      )}
                    </footer>
                  </article>
                );
              })}
            </div>
          )}
              </>
            }
            report={<MyReports />}
            adoption={
              <AdoptAnimals
                animals={adoptable.animals}
                initialApplications={adoptable.initialApplications}
                variant="feed"
              />
            }
          />
        </main>

        <ResidentRightRail
          currentUserId={user.id}
          stats={{
            reports: stats.reportsSubmitted,
            applications: stats.applications,
          }}
          pets={adoptablePets}
          chats={chats}
        />
        </div>
      </div>
      </ChatDockProvider>
    </ToastProvider>
  );
}

function FeedChip({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full bg-ink/[0.05] px-2.5 py-1 text-[0.75rem] font-medium text-ink/65">
      {children}
    </span>
  );
}
