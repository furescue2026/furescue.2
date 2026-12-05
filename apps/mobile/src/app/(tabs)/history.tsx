import { useFocusEffect, useRouter, type Href } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  ArrowUpRightIcon,
  CloseIcon,
  PersonIcon,
  SearchIcon,
} from "@/components/icons";
import { Skeleton } from "@/components/skeleton";
import { Brand, FontFamily } from "@/constants/theme";
import {
  withinRescuerRange,
  type AssignmentStatus,
  type RescuerAssignment,
  type RescuerRange,
} from "@/domain/rescuer";
import {
  formatShortDate,
  speciesLabel,
  STATUS_LABEL,
  URGENCY_LABEL,
} from "@/features/rescuer/presentation";
import { useRescuerHistoryViewModel } from "@/features/rescuer/useRescuerHistoryViewModel";

const STATUS_TONE: Record<AssignmentStatus, { background: string; ink: string }> =
  {
    pending: { background: "rgba(242,178,100,0.18)", ink: "#A46412" },
    accepted: { background: "rgba(96,124,255,0.18)", ink: "#3E50B4" },
    declined: { background: "rgba(16,36,26,0.07)", ink: Brand.ink55 },
    en_route: { background: "rgba(31,122,77,0.16)", ink: Brand.forest },
    on_site: { background: "rgba(122,79,201,0.16)", ink: "#5B3AA6" },
    completed: { background: "rgba(22,96,59,0.16)", ink: Brand.moss },
    failed: { background: "rgba(180,70,47,0.14)", ink: "#B4462F" },
  };

const RANGE_OPTIONS: readonly { id: RescuerRange; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
];

const URGENCY_TONE: Record<
  RescuerAssignment["urgency"],
  { background: string; ink: string }
> = {
  critical: { background: "rgba(194,69,48,0.11)", ink: "#C24530" },
  high: { background: "rgba(164,100,18,0.13)", ink: "#A46412" },
  medium: { background: "rgba(47,125,85,0.13)", ink: "#2F7D55" },
  low: { background: "rgba(76,95,199,0.11)", ink: "#4C5FC7" },
};

export default function HistoryScreen() {
  const router = useRouter();
  const { history, loading, refreshing, refresh, error, reload } =
    useRescuerHistoryViewModel();
  const [range, setRange] = useState<RescuerRange>("today");
  const [query, setQuery] = useState("");

  const normalizedQuery = query.trim().toLowerCase();

  const entries = useMemo(() => {
    if (!history) return [];

    return history.groups
      .flatMap((group) => group.entries)
      .filter((entry) =>
        withinRescuerRange(entry.completedAt ?? entry.assignedAt, range),
      )
      .filter(
        (entry) =>
          !normalizedQuery ||
          [
            entry.reportCode,
            entry.description,
            entry.barangay ?? "",
            entry.landmark ?? "",
            entry.species,
            entry.reporter ?? "",
            entry.assignedBy ?? "",
            STATUS_LABEL[entry.status],
          ]
            .join(" ")
            .toLowerCase()
            .includes(normalizedQuery),
      );
  }, [history, normalizedQuery, range]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const openAssignment = (id: string) => {
    router.push(`/assignments/${id}` as Href);
  };

  return (
    <View style={styles.root}>
      <SafeAreaView style={styles.flex} edges={["top"]}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refresh}
              tintColor={Brand.clay}
              colors={[Brand.clay]}
            />
          }
        >
          <View style={styles.header}>
            <Text style={styles.headerTitle}>History</Text>
          </View>

          <RangeTabs range={range} onChange={setRange} />

          <View style={styles.searchBox}>
            <SearchIcon size={18} color={Brand.ink55} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search code, animal, barangay, landmark"
              placeholderTextColor={Brand.ink55}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              style={styles.searchInput}
            />
            {query.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                hitSlop={10}
                onPress={() => setQuery("")}
                style={({ pressed }) => pressed && styles.pressed}
              >
                <CloseIcon size={14} color={Brand.ink55} />
              </Pressable>
            ) : null}
          </View>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          {loading ? (
            <View style={styles.skeletonList}>
              <View style={styles.skeletonGroup}>
                <Skeleton width={94} height={13} borderRadius={6} />
                <Skeleton width={56} height={9} borderRadius={4} />
              </View>
              {[0, 1, 2].map((index) => (
                <HistoryCardSkeleton key={index} />
              ))}
            </View>
          ) : entries.length > 0 ? (
            <View style={styles.list}>
              {entries.map((entry) => (
                <HistoryCard
                  key={entry.id}
                  entry={entry}
                  onOpen={openAssignment}
                />
              ))}
            </View>
          ) : (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>
                {history && history.total > 0
                  ? "No matching reports"
                  : "No history yet"}
              </Text>
              <Text style={styles.emptyBody}>
                {history && history.total > 0
                  ? `Nothing in your history matches "${query.trim()}". Try a code, animal, barangay, or landmark.`
                  : "Accepted, in-progress, completed, failed, and declined rescues will appear here as report records."}
              </Text>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

function RangeTabs({
  range,
  onChange,
}: {
  range: RescuerRange;
  onChange: (range: RescuerRange) => void;
}) {
  return (
    <View style={styles.rangeTabs}>
      {RANGE_OPTIONS.map((option) => {
        const active = option.id === range;
        return (
          <Pressable
            key={option.id}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(option.id)}
            style={({ pressed }) => [
              styles.rangeTab,
              active && styles.rangeTabActive,
              pressed && styles.pressed,
            ]}
          >
            <Text
              style={[styles.rangeTabText, active && styles.rangeTabTextActive]}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function HistoryCardSkeleton() {
  return (
    <View style={styles.card}>
      <View style={styles.skeletonBanner}>
        <View style={styles.skeletonBannerRow}>
          <Skeleton width={92} height={10} borderRadius={4} />
          <Skeleton width={68} height={22} borderRadius={999} />
        </View>
        <Skeleton width={104} height={12} borderRadius={5} />
      </View>
      <View style={styles.cardBody}>
        <Skeleton width="94%" height={13} borderRadius={6} />
        <Skeleton
          width="62%"
          height={11}
          borderRadius={5}
          style={styles.skeletonMeta}
        />
      </View>
      <View style={styles.cardFooter}>
        <Skeleton width={78} height={9} borderRadius={4} />
        <Skeleton width={92} height={28} borderRadius={999} />
      </View>
    </View>
  );
}

function HistoryCard({
  entry,
  onOpen,
}: {
  entry: RescuerAssignment;
  onOpen: (id: string) => void;
}) {
  const tone = STATUS_TONE[entry.status];
  const urgency = URGENCY_TONE[entry.urgency];
  const closedAt = entry.completedAt ?? entry.assignedAt;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${entry.reportCode}, ${STATUS_LABEL[entry.status]}, ${entry.description}`}
      onPress={() => onOpen(entry.id)}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      <View style={[styles.cardBanner, { backgroundColor: urgency.background }]}>
        <View style={styles.bannerRow}>
          <View style={styles.bannerPriority}>
            <View
              style={[styles.urgencyDot, { backgroundColor: urgency.ink }]}
            />
            <Text style={[styles.bannerPriorityText, { color: urgency.ink }]}>
              {URGENCY_LABEL[entry.urgency]} priority
            </Text>
          </View>

          <View style={[styles.statusChip, styles.bannerStatusChip]}>
            <View style={[styles.statusDot, { backgroundColor: tone.ink }]} />
            <Text style={[styles.statusText, { color: tone.ink }]}>
              {STATUS_LABEL[entry.status]}
            </Text>
          </View>
        </View>

        <Text style={styles.bannerCode}>{entry.reportCode}</Text>
      </View>

      <View style={styles.cardBody}>
        <Text style={styles.description} numberOfLines={2}>
          {entry.description}
        </Text>

        <View style={styles.tagRow}>
          <View style={styles.tag}>
            <Text style={styles.tagText}>{speciesLabel(entry)}</Text>
          </View>
          <View style={styles.tag}>
            <Text style={styles.tagText} numberOfLines={1}>
              {entry.barangay ?? "Unmapped"}
            </Text>
          </View>
          <View style={styles.tag}>
            <Text style={styles.tagText}>{formatShortDate(closedAt)}</Text>
          </View>
        </View>

        <View style={styles.reporterRow}>
          <PersonIcon size={12} color={Brand.ink55} />
          <Text style={styles.reporter} numberOfLines={1}>
            Reported by {entry.reporter || "Anonymous"}
            {entry.assignedBy
              ? ` · Assigned by ${entry.assignedBy}`
              : ""}
          </Text>
        </View>
      </View>

      <View style={styles.cardFooter}>
        <Text style={styles.time}>
          {entry.completedAt ? "Closed" : "Assigned"}{" "}
          {formatShortDate(closedAt)}
        </Text>

        <View style={styles.ctaButton}>
          <Text style={styles.ctaText}>View report</Text>
          <ArrowUpRightIcon size={13} color={Brand.paper} />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Brand.paper2,
  },
  flex: {
    flex: 1,
  },
  content: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    paddingHorizontal: 22,
    paddingTop: 18,
    paddingBottom: 140,
  },
  header: {
    alignItems: "flex-start",
  },
  headerTitle: {
    fontFamily: FontFamily.display,
    fontSize: 38,
    lineHeight: 40,
    letterSpacing: -1,
    color: Brand.ink,
  },
  searchBox: {
    marginTop: 18,
    height: 52,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 0,
    fontFamily: FontFamily.sans,
    fontSize: 14,
    color: Brand.ink,
  },
  pressed: {
    opacity: 0.7,
  },
  error: {
    marginTop: 14,
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: "#B4462F",
  },
  rangeTabs: {
    marginTop: 16,
    flexDirection: "row",
    gap: 4,
    padding: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
  },
  rangeTab: {
    flex: 1,
    height: 34,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  rangeTabActive: {
    backgroundColor: Brand.forest,
  },
  rangeTabText: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
    color: Brand.ink70,
  },
  rangeTabTextActive: {
    color: Brand.paper,
  },
  list: {
    marginTop: 16,
    gap: 10,
  },
  card: {
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    overflow: "hidden",
    shadowColor: "#10231A",
    shadowOpacity: 0.07,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 3,
  },
  cardPressed: {
    transform: [{ scale: 0.995 }],
  },
  cardBanner: {
    paddingHorizontal: 16,
    paddingTop: 13,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(16,36,26,0.06)",
  },
  bannerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  bannerPriority: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  bannerPriorityText: {
    fontFamily: FontFamily.medium,
    fontSize: 9.5,
    letterSpacing: 0.9,
    textTransform: "uppercase",
  },
  bannerStatusChip: {
    backgroundColor: "rgba(255,255,255,0.82)",
  },
  bannerCode: {
    marginTop: 8,
    fontFamily: FontFamily.medium,
    fontSize: 12,
    letterSpacing: 1,
    color: Brand.ink70,
  },
  statusChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 24,
    paddingHorizontal: 10,
    borderRadius: 999,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontFamily: FontFamily.medium,
    fontSize: 9.5,
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  cardBody: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 14,
  },
  description: {
    fontFamily: FontFamily.semibold,
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: -0.2,
    color: Brand.ink,
  },
  tagRow: {
    marginTop: 10,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  tag: {
    borderRadius: 999,
    backgroundColor: "rgba(16,36,26,0.05)",
    paddingVertical: 4,
    paddingHorizontal: 9,
  },
  tagText: {
    fontFamily: FontFamily.medium,
    fontSize: 10.5,
    color: Brand.ink70,
  },
  reporterRow: {
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  reporter: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: Brand.ink55,
  },
  urgencyDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  cardFooter: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: Brand.line,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  time: {
    fontFamily: FontFamily.medium,
    fontSize: 10,
    color: Brand.ink55,
  },
  ctaButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    height: 32,
    borderRadius: 999,
    backgroundColor: Brand.forest,
    paddingHorizontal: 13,
  },
  ctaText: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
    color: Brand.paper,
  },
  emptyCard: {
    marginTop: 18,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    padding: 24,
  },
  emptyTitle: {
    fontFamily: FontFamily.medium,
    fontSize: 15,
    color: Brand.ink,
  },
  emptyBody: {
    marginTop: 6,
    fontFamily: FontFamily.sans,
    fontSize: 13,
    lineHeight: 20,
    color: Brand.ink55,
  },
  skeletonList: {
    marginTop: 16,
    gap: 10,
  },
  skeletonGroup: {
    marginTop: 26,
    marginBottom: 2,
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
  },
  skeletonBanner: {
    paddingHorizontal: 16,
    paddingTop: 13,
    paddingBottom: 14,
    gap: 10,
  },
  skeletonBannerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  skeletonMeta: {
    marginTop: 10,
  },
});
