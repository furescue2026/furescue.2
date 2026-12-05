import { useFocusEffect, useRouter, type Href } from "expo-router";
import { useCallback, useState } from "react";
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
  SearchIcon,
} from "@/components/icons";
import { Skeleton } from "@/components/skeleton";
import { UserAvatar } from "@/components/user-avatar";
import { Brand, FontFamily } from "@/constants/theme";
import {
  withinRescuerRange,
  type AssignmentBoardFilter,
  type AssignmentStatus,
  type RescuerAssignment,
  type RescuerRange,
} from "@/domain/rescuer";
import {
  ACTION_LABEL,
  formatElapsed,
  speciesLabel,
  STATUS_LABEL,
  URGENCY_LABEL,
} from "@/features/rescuer/presentation";
import { useRescuerAssignmentsViewModel } from "@/features/rescuer/useRescuerAssignmentsViewModel";

const FILTERS: { key: AssignmentBoardFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "pending", label: "Offers" },
  { key: "active", label: "Active" },
  { key: "completed", label: "Completed" },
  { key: "declined", label: "Declined" },
];

const RANGE_OPTIONS: readonly { id: RescuerRange; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
];

const STATUS_TONE: Record<AssignmentStatus, { background: string; ink: string }> =
  {
    pending: { background: "rgba(242,178,100,0.18)", ink: "#A46412" },
    accepted: { background: "rgba(96,124,255,0.14)", ink: "#3E50B4" },
    declined: { background: "rgba(16,36,26,0.07)", ink: Brand.ink55 },
    en_route: { background: "rgba(31,122,77,0.14)", ink: Brand.forest },
    on_site: { background: "rgba(122,79,201,0.14)", ink: "#5B3AA6" },
    completed: { background: "rgba(22,96,59,0.16)", ink: Brand.moss },
    failed: { background: "rgba(180,70,47,0.14)", ink: "#B4462F" },
  };

/** Readable urgency colors on the light banner surface. */
const URGENCY_TONE: Record<
  RescuerAssignment["urgency"],
  { background: string; ink: string }
> = {
  critical: { background: "rgba(194,69,48,0.11)", ink: "#C24530" },
  high: { background: "rgba(164,100,18,0.13)", ink: "#A46412" },
  medium: { background: "rgba(47,125,85,0.13)", ink: "#2F7D55" },
  low: { background: "rgba(76,95,199,0.11)", ink: "#4C5FC7" },
};

export default function AssignmentsScreen() {
  const router = useRouter();
  const {
    assignments,
    visible,
    search,
    setSearch,
    filter,
    setFilter,
    resetFilters,
    loading,
    refreshing,
    error,
    reload,
    refresh,
  } = useRescuerAssignmentsViewModel();
  const [range, setRange] = useState<RescuerRange>("today");

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const openAssignment = (id: string) => {
    router.push(`/assignments/${id}` as Href);
  };

  const ranged = visible.filter((assignment) =>
    withinRescuerRange(assignment.assignedAt, range),
  );

  return (
    <View style={styles.root}>
      <SafeAreaView style={styles.flex} edges={["top"]}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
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
            <Text style={styles.headerTitle}>Assign</Text>
          </View>

          <RangeTabs range={range} onChange={setRange} />

          <View style={styles.searchBox}>
            <SearchIcon size={18} color={Brand.ink55} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search code, animal, barangay, landmark"
              placeholderTextColor={Brand.ink55}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              style={styles.searchInput}
            />
            {search.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                hitSlop={10}
                onPress={() => setSearch("")}
                style={({ pressed }) => pressed && styles.pressed}
              >
                <CloseIcon size={14} color={Brand.ink55} />
              </Pressable>
            ) : null}
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filters}
            style={styles.filtersScroll}
          >
            {FILTERS.map((option) => {
              const active = option.key === filter;
              return (
                <Pressable
                  key={option.key}
                  accessibilityRole="button"
                  accessibilityState={active ? { selected: true } : {}}
                  onPress={() => setFilter(option.key)}
                  style={({ pressed }) => [
                    styles.filterChip,
                    active && styles.filterChipActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.filterLabel,
                      active && styles.filterLabelActive,
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {error ? (
            <Pressable onPress={reload} style={styles.errorBanner}>
              <Text style={styles.errorText}>{error} Tap to retry.</Text>
            </Pressable>
          ) : null}

          {loading ? (
            <View style={styles.skeletonList}>
              <AssignmentSkeleton />
              <AssignmentSkeleton />
              <AssignmentSkeleton />
            </View>
          ) : ranged.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>
                {assignments.length === 0
                  ? "No assignments yet"
                  : "No matching assignments"}
              </Text>
              <Text style={styles.emptyBody}>
                {assignments.length === 0
                  ? "Dispatch will send reports here. Accepted, declined, and completed work stays on this board."
                  : "Try a different search term, filter, or time range."}
              </Text>
              {assignments.length > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={resetFilters}
                  style={({ pressed }) => [
                    styles.resetButton,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.resetText}>Clear search & filters</Text>
                </Pressable>
              ) : null}
            </View>
          ) : (
            <View style={styles.list}>
              {ranged.map((assignment) => (
                <AssignmentCard
                  key={assignment.id}
                  assignment={assignment}
                  onOpen={openAssignment}
                />
              ))}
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

function AssignmentSkeleton() {
  return (
    <View style={styles.skeletonCard}>
      <View style={styles.skeletonTop}>
        <Skeleton width={92} height={10} borderRadius={4} />
        <Skeleton width={72} height={22} borderRadius={999} />
      </View>
      <Skeleton width="82%" height={14} borderRadius={6} />
      <Skeleton width="58%" height={10} borderRadius={4} />
      <View style={styles.skeletonReporter}>
        <Skeleton width={16} height={16} borderRadius={8} />
        <Skeleton width="52%" height={9} borderRadius={4} />
      </View>
      <View style={styles.skeletonFoot}>
        <Skeleton width={132} height={9} borderRadius={4} />
        <Skeleton width={78} height={9} borderRadius={4} />
      </View>
    </View>
  );
}

function AssignmentCard({
  assignment,
  onOpen,
}: {
  assignment: RescuerAssignment;
  onOpen: (id: string) => void;
}) {
  const tone = STATUS_TONE[assignment.status];
  const urgency = URGENCY_TONE[assignment.urgency];
  const action = assignment.nextAction
    ? ACTION_LABEL[assignment.nextAction]
    : "View details";

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${assignment.reportCode}, ${STATUS_LABEL[assignment.status]}, ${assignment.description}`}
      onPress={() => onOpen(assignment.id)}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      <View style={[styles.cardBanner, { backgroundColor: urgency.background }]}>
        <View style={styles.bannerRow}>
          <View style={styles.bannerPriority}>
            <View
              style={[styles.urgencyDot, { backgroundColor: urgency.ink }]}
            />
            <Text style={[styles.bannerPriorityText, { color: urgency.ink }]}>
              {URGENCY_LABEL[assignment.urgency]} priority
            </Text>
          </View>

          <View style={[styles.statusChip, styles.bannerStatusChip]}>
            <View style={[styles.statusDot, { backgroundColor: tone.ink }]} />
            <Text style={[styles.statusText, { color: tone.ink }]}>
              {STATUS_LABEL[assignment.status]}
            </Text>
          </View>
        </View>

        <Text style={styles.bannerCode}>{assignment.reportCode}</Text>
      </View>

      <View style={styles.cardBody}>
        <Text style={styles.description} numberOfLines={2}>
          {assignment.description}
        </Text>

        <View style={styles.tagRow}>
          <View style={styles.tag}>
            <Text style={styles.tagText}>{speciesLabel(assignment)}</Text>
          </View>
          <View style={styles.tag}>
            <Text style={styles.tagText} numberOfLines={1}>
              {assignment.barangay ?? "Unmapped"}
            </Text>
          </View>
          {assignment.distanceKm !== null ? (
            <View style={styles.tag}>
              <Text style={styles.tagText}>{assignment.distanceKm} km</Text>
            </View>
          ) : null}
        </View>

        {assignment.landmark ? (
          <Text style={styles.landmark} numberOfLines={1}>
            {assignment.landmark}
          </Text>
        ) : null}

        <View style={styles.reporterRow}>
          <UserAvatar uri={assignment.reporterProfilePhotoUrl} size={18} />
          <Text style={styles.reporter} numberOfLines={1}>
            Reported by {assignment.reporter || "Anonymous"}
            {assignment.assignedBy
              ? ` · Assigned by ${assignment.assignedBy}`
              : ""}
          </Text>
        </View>
      </View>

      <View style={styles.cardFooter}>
        <Text style={styles.time}>
          {formatElapsed(assignment.assignedAt)}
        </Text>

        <View style={styles.ctaButton}>
          <Text style={styles.ctaText}>{action}</Text>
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
  filtersScroll: {
    marginTop: 16,
    marginHorizontal: -22,
  },
  filters: {
    paddingHorizontal: 22,
    gap: 8,
  },
  filterChip: {
    height: 34,
    flexDirection: "row",
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    alignItems: "center",
    justifyContent: "center",
  },
  filterChipActive: {
    borderColor: Brand.forest,
    backgroundColor: Brand.forest,
  },
  filterLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: Brand.ink70,
  },
  filterLabelActive: {
    color: Brand.paper,
  },
  errorBanner: {
    marginTop: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(180,70,47,0.25)",
    backgroundColor: "rgba(180,70,47,0.08)",
    padding: 12,
  },
  errorText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: "#B4462F",
  },
  list: {
    marginTop: 18,
    gap: 12,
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
  landmark: {
    marginTop: 9,
    fontFamily: FontFamily.sans,
    fontSize: 11.5,
    color: Brand.ink55,
  },
  reporterRow: {
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  urgencyDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  reporter: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: Brand.ink55,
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
  resetButton: {
    alignSelf: "flex-start",
    marginTop: 14,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: "rgba(31,122,77,0.10)",
    alignItems: "center",
    justifyContent: "center",
  },
  resetText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: Brand.clay,
  },
  skeletonList: {
    marginTop: 18,
    gap: 12,
  },
  skeletonCard: {
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    padding: 17,
    paddingLeft: 19,
    gap: 9,
  },
  skeletonTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 2,
  },
  skeletonReporter: {
    marginTop: 2,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  skeletonFoot: {
    marginTop: 3,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  pressed: {
    opacity: 0.7,
  },
});
