import { useCallback, useEffect, useRef, useState } from "react";

import {
  authRepository,
  chatPreviewDataSource,
  messagingDataSource,
  residentContactsDataSource,
  rescuerAssignmentsDataSource,
} from "@/data";
import { selectRescuerContacts, type RescuerContact } from "@/domain/rescuer";
import type { ResidentContact } from "@/domain/messaging";
import { usePresenceHeartbeat } from "@/hooks/use-presence-heartbeat";
import { useLiveRefresh } from "@/hooks/use-live-refresh";

import type {
  ChatPreviewDataSource,
  MessagingDataSource,
  ResidentContactsDataSource,
} from "@/data/messaging-gateway";
import type { RescuerHomeDataSource } from "@/data/rescuer-home";
import type { AuthRepository } from "@/domain/ports";

export type ChatContactRole = "admin" | "rescuer" | "reporter";

export interface ChatContact {
  userId: string;
  fullName: string;
  role: ChatContactRole;
  profilePhotoUrl: string | null;
  reportCodes: string[];
  /** Latest message body exchanged with this contact, if any. */
  lastMessage: string | null;
  lastMessageAt: string | null;
  /** True when the signed-in person sent the latest message. */
  lastMessageMine: boolean;
  unreadCount: number;
  /** True while the contact sent a presence heartbeat recently. */
  isOnline: boolean;
  lastSeenAt: string | null;
}

type ViewerRole = "rescuer" | "community_user" | null;

/** True when a preview has more recent activity than another. */
function newerActivity(
  candidate: { lastMessageAt: string | null },
  current: { lastMessageAt: string | null },
): boolean {
  const candidateTime = candidate.lastMessageAt
    ? Date.parse(candidate.lastMessageAt)
    : 0;
  const currentTime = current.lastMessageAt
    ? Date.parse(current.lastMessageAt)
    : 0;
  return candidateTime > currentTime;
}

interface Options {
  auth?: AuthRepository;
  assignments?: RescuerHomeDataSource;
  residents?: ResidentContactsDataSource;
  previews?: ChatPreviewDataSource;
  presence?: MessagingDataSource;
}

/**
 * The people the signed-in person can open a direct chat with. Rescuers see
 * their dispatcher and the reporters they are assigned to; residents see the
 * City Vet team and the rescuers assigned to their reports.
 *
 * Contacts are ordered by the newest message sent or received, and carry the
 * latest message so the list can preview it.
 */
export function useChatContactsViewModel({
  auth = authRepository,
  assignments = rescuerAssignmentsDataSource,
  residents = residentContactsDataSource,
  previews = chatPreviewDataSource,
  presence = messagingDataSource,
}: Options = {}) {
  usePresenceHeartbeat(presence);
  const [contacts, setContacts] = useState<ChatContact[]>([]);
  const [viewerRole, setViewerRole] = useState<ViewerRole>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Like the web chat list, keep the last successful previews so a failed
  // background refresh never clears an unread badge that is already shown.
  const lastPreviews = useRef<Awaited<ReturnType<ChatPreviewDataSource["loadPreviews"]>> | null>(null);

  const load = useCallback(async () => {
    const user = await auth.getCachedUser();
    const role = (user?.role as ViewerRole) ?? null;
    setViewerRole(role);

    const apiContacts = await residents.loadContacts().catch(() => []);
    const presenceByUser = new Map(
      apiContacts.map((contact) => [contact.userId, contact]),
    );

    let base: (RescuerContact | ResidentContact)[];
    if (role === "rescuer") {
      const assigned = await assignments
        .loadHome()
        .then((snapshot) => selectRescuerContacts(snapshot.assignments));
      const seen = new Set(assigned.map((contact) => contact.userId));
      // Admins come from the API so a rescuer can always reach the City Vet
      // team, even when no assignment names a dispatcher. Reporters already
      // shown from assignments are skipped, but their API presence is kept.
      base = [
        ...assigned,
        ...apiContacts
          .filter((contact) => !seen.has(contact.userId))
          .map((contact) => ({ ...contact, reportCodes: [...contact.reportCodes] })),
      ];
    } else {
      base = apiContacts.map((contact) => ({ ...contact }));
    }

    // Previews are an enhancement: the list still renders without them, and a
    // transient failure reuses the last known previews (and unread badges)
    // instead of blanking them.
    let latest = lastPreviews.current;
    try {
      latest = await previews.loadPreviews();
      lastPreviews.current = latest;
    } catch {
      // Keep the last successful previews.
    }
    latest ??= [];

    // A person can own more than one direct thread (for example an older
    // duplicate created before the thread was reused). Keep only the newest
    // activity per contact so the card previews the latest message and sorts
    // by it, instead of letting an older thread overwrite it.
    const previewByContact = new Map<string, (typeof latest)[number]>();
    const unreadByContact = new Map<string, number>();
    for (const preview of latest) {
      // Unread can live on any of the person's threads, so total it per
      // contact the same way the web chat lists do.
      unreadByContact.set(
        preview.contactUserId,
        (unreadByContact.get(preview.contactUserId) ?? 0) + preview.unreadCount,
      );

      const existing = previewByContact.get(preview.contactUserId);
      if (!existing || newerActivity(preview, existing)) {
        previewByContact.set(preview.contactUserId, preview);
      }
    }

    const merged = base.map<ChatContact>((contact) => {
      const preview = previewByContact.get(contact.userId);
      const presence = presenceByUser.get(contact.userId);
      return {
        ...contact,
        isOnline: presence?.isOnline ?? preview?.contactOnline ?? false,
        lastSeenAt: presence?.lastSeenAt ?? preview?.contactLastSeenAt ?? null,
        lastMessage: preview?.lastMessage ?? null,
        lastMessageAt: preview?.lastMessageAt ?? null,
        lastMessageMine: preview?.lastMessageMine ?? false,
        unreadCount: unreadByContact.get(contact.userId) ?? 0,
      };
    });

    // A chat started from the feed must stay in the list even when the other
    // person is not part of this viewer's usual contacts.
    const known = new Set(merged.map((contact) => contact.userId));
    for (const preview of previewByContact.values()) {
      if (known.has(preview.contactUserId)) continue;
      known.add(preview.contactUserId);
      merged.push({
        userId: preview.contactUserId,
        fullName: preview.contactName,
        role: preview.contactRole,
        profilePhotoUrl: preview.contactPhotoUrl,
        reportCodes: [],
        isOnline: preview.contactOnline,
        lastSeenAt: preview.contactLastSeenAt,
        lastMessage: preview.lastMessage,
        lastMessageAt: preview.lastMessageAt,
        lastMessageMine: preview.lastMessageMine,
        unreadCount: unreadByContact.get(preview.contactUserId) ?? 0,
      });
    }

    merged.sort((a, b) => {
      const aTime = a.lastMessageAt ? Date.parse(a.lastMessageAt) : 0;
      const bTime = b.lastMessageAt ? Date.parse(b.lastMessageAt) : 0;
      if (aTime !== bTime) return bTime - aTime;
      return a.fullName.localeCompare(b.fullName);
    });

    setContacts(merged);
    setError(null);
  }, [assignments, auth, previews, residents]);

  useEffect(() => {
    let active = true;

    load()
      .catch(() => {
        if (active) setError("Couldn't load your contacts.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [load]);

  const reload = useCallback(async () => {
    try {
      await load();
    } catch {
      setError("Couldn't load your contacts.");
    }
  }, [load]);

  const { refreshing, refresh } = useLiveRefresh(load, {
    // New messages should surface as an unread badge about as quickly as the
    // tab-bar counters, instead of waiting the default 15 seconds.
    intervalMs: 5_000,
    onError: () => setError("Couldn't load your contacts."),
  });

  return { contacts, viewerRole, loading, refreshing, refresh, error, reload };
}
