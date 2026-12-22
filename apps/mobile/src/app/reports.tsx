import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useRouter, type Href } from "expo-router";
import { useCallback, useMemo } from "react";
import type { ReactNode } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  ArrowUpRightIcon,
  CheckIcon,
  PawIcon,
  ShieldIcon,
} from "@/components/icons";
import { Skeleton } from "@/components/skeleton";
import { Brand, FontFamily } from "@/constants/theme";
import type {
  RescuerAnalyticsData,
  RescuerAnalyticsRange,
  RescuerAnalyticsSlice,
} from "@/domain/rescuer-analytics";
import {
  capitalize,
  formatShortDate,
} from "@/features/rescuer/presentation";
import { RescuerScreenHeader } from "@/features/rescuer/RescuerScreenHeader";
import { useRescuerReportsViewModel } from "@/features/rescuer/useRescuerReportsViewModel";

const RANGE_OPTIONS: Array<{ value: RescuerAnalyticsRange; label: string }> = [
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
  { value: "12m", label: "12 months" },
  { value: "all", label: "All time" },
];

const RANGE_SUBTITLE: Record<RescuerAnalyticsRange, string> = {
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  "90d": "Last 90 days",
  "12m": "Last 12 months",
  all: "All-time performance",
};

const STATUS_COLORS: Record<string, string> = {
  "Pending offer": "#c99a4e",
  Accepted: "#3b7ea1",
  "En route": "#c4791b",
  "On site": "#1f7a4d",
  Completed: "#165b37",
  Failed: "#b4462f",
  Declined: "#5f7a6b",
};

const URGENCY_COLORS: Record<string, string> = {
  Critical: "#B4462F",
  High: "#C4791B",
  Medium: Brand.clay,
  Low: Brand.ink55,
};

const SPECIES_COLORS: Record<string, string> = {
  Dog: Brand.moss,
  Cat: "#7cc79a",
  Unknown: Brand.claySoft,
};

const STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  accepted: "Accepted",
  en_route: "En route",
  on_site: "On site",
  completed: "Completed",
  failed: "Failed",
  declined: "Declined",
};

export default function ReportsScreen() {
  const router = useRouter();
  const {
    analytics,
    range,
    setRange,
    loading,
    refreshing,
    refresh,
    error,
    reload,
  } = useRescuerReportsViewModel();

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
        <RescuerScreenHeader
          title="Reports"
          subtitle={RANGE_SUBTITLE[range]}
          onBack={() => router.back()}
        />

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
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.rangeRow}
          >
            {RANGE_OPTIONS.map((option) => {
              const active = range === option.value;
              return (
                <Pressable
                  key={option.value}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => setRange(option.value)}
                  style={[styles.rangeChip, active && styles.rangeChipActive]}
                >
                  <Text
                    style={[
                      styles.rangeChipText,
                      active && styles.rangeChipTextActive,
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {loading && !analytics ? (
            <ReportsSkeleton />
          ) : error && !analytics ? (
            <Text style={styles.error}>{error}</Text>
          ) : analytics ? (
            <AnalyticsContent
              analytics={analytics}
              onOpenAssignment={openAssignment}
            />
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

function AnalyticsContent({
  analytics,
  onOpenAssignment,
}: {
  analytics: RescuerAnalyticsData;
  onOpenAssignment: (id: string) => void;
}) {
  const { kpis, deltas } = analytics;

  const statusSegments = useMemo(
    () => withShares(analytics.statusMix),
    [analytics.statusMix],
  );
  const urgencySegments = useMemo(
    () => withShares(analytics.urgencyMix),
    [analytics.urgencyMix],
  );
  const speciesSegments = useMemo(
    () => withShares(analytics.speciesMix),
    [analytics.speciesMix],
  );
  const outcomeSegments = useMemo(
    () =>
      withShares([
        { label: "Completed", value: kpis.completed },
        { label: "Active", value: kpis.active },
        { label: "Failed", value: kpis.failed },
        { label: "Declined", value: kpis.declined },
      ]),
    [kpis.active, kpis.completed, kpis.declined, kpis.failed],
  );

  const activityMax = Math.max(
    1,
    ...analytics.activity.map((point) =>
      Math.max(point.assigned, point.completed),
    ),
  );
  const averageAreaResponse =
    analytics.barangayTable.length > 0
      ? analytics.barangayTable.reduce(
          (sum, row) => sum + row.avgResponseHours,
          0,
        ) / analytics.barangayTable.length
      : 0;

  return (
    <>
      <View style={styles.hero}>
        <LinearGradient
          colors={["#0B2E1C", "#165B37"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroInner}
        >
          <View style={styles.heroOrb} />
          <View style={styles.heroTop}>
            <View>
              <Text style={styles.heroEyebrow}>Assigned to you</Text>
              <Text style={styles.heroValue}>{kpis.assigned}</Text>
              <Text style={styles.heroCaption}>
                {deltaHint(deltas.assigned)} vs previous period
              </Text>
            </View>
            <View style={styles.heroBadge}>
              <ShieldIcon size={15} color={Brand.sage} />
              <Text style={styles.heroBadgeText}>
                {kpis.completionRate}% completion
              </Text>
            </View>
          </View>

          <View style={styles.heroRule} />

          <View style={styles.heroMeta}>
            <HeroFact label="Completed" value={`${kpis.completed}`} />
            <HeroFact
              label="Avg. response"
              value={formatHours(kpis.avgResponseHours)}
            />
            <HeroFact
              label="Avg. resolution"
              value={formatHours(kpis.avgCompletionHours)}
            />
          </View>
        </LinearGradient>
      </View>

      <View style={styles.metricGrid}>
        <Metric
          label="Completed"
          value={kpis.completed}
          hint={deltaHint(deltas.completed)}
          tone={Brand.moss}
        />
        <Metric
          label="Completion rate"
          value={`${kpis.completionRate}%`}
          hint={deltaHint(deltas.completionRate, "%")}
          tone="#165b37"
        />
        <Metric
          label="Active now"
          value={kpis.active}
          hint="Accepted, en route, on site"
          tone="#c4791b"
        />
        <Metric
          label="Animals rescued"
          value={kpis.animalsRescued}
          hint="On completed rescues"
          tone={Brand.moss}
        />
        <Metric
          label="Barangays covered"
          value={kpis.activeBarangays}
          hint="Distinct areas in range"
          tone={Brand.clay}
        />
        <Metric
          label="Failed / declined"
          value={`${kpis.failed} / ${kpis.declined}`}
          hint="Cases not completed"
          tone="#B4462F"
        />
      </View>

      <Section title="Assignment activity" meta="Assigned vs completed">
        <View style={styles.chartCard}>
          <View style={styles.legend}>
            <Legend color="#1f7a4d" label="Assigned" />
            <Legend color="#c99a4e" label="Completed" />
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chartScroll}
          >
            {analytics.activity.map((point, index) => (
              <View key={`${point.label}-${index}`} style={styles.chartColumn}>
                <View style={styles.chartBarTrack}>
                  <View
                    style={[
                      styles.chartBar,
                      {
                        height: Math.max(
                          2,
                          Math.round((point.assigned / activityMax) * 96),
                        ),
                        backgroundColor: "#1f7a4d",
                      },
                    ]}
                  />
                  <View
                    style={[
                      styles.chartBar,
                      {
                        height: Math.max(
                          2,
                          Math.round((point.completed / activityMax) * 96),
                        ),
                        backgroundColor: "#c99a4e",
                      },
                    ]}
                  />
                </View>
                <Text style={styles.chartLabel} numberOfLines={1}>
                  {point.label}
                </Text>
              </View>
            ))}
          </ScrollView>
        </View>
      </Section>

      <Section title="Status mix" meta="Assignments by status">
        {statusSegments.length > 0 ? (
          <BreakdownList
            segments={statusSegments}
            colorFor={(segment) =>
              STATUS_COLORS[segment.label] ?? Brand.ink55
            }
          />
        ) : (
          <EmptyState message="No assignments in this range." />
        )}
      </Section>

      <Section title="Urgency handled" meta="Reports by urgency">
        {urgencySegments.length > 0 ? (
          <BreakdownList
            segments={urgencySegments}
            colorFor={(segment) =>
              URGENCY_COLORS[segment.label] ?? Brand.clay
            }
          />
        ) : (
          <EmptyState message="No urgent cases in range." />
        )}
      </Section>

      <Section title="Species mix" meta="Cases in range">
        {speciesSegments.length > 0 ? (
          <BreakdownList
            segments={speciesSegments}
            colorFor={(segment) =>
              SPECIES_COLORS[segment.label] ?? Brand.claySoft
            }
          />
        ) : (
          <EmptyState message="No species recorded in range." />
        )}
      </Section>

      <Section title="Performance" meta="Response & resolution">
        <View style={styles.card}>
          <PerformanceRow
            label="Avg response time"
            value={formatHours(kpis.avgResponseHours)}
            hint={deltaHint(deltas.avgResponseHours, "h")}
          />
          <PerformanceRow
            label="Avg resolution time"
            value={formatHours(kpis.avgCompletionHours)}
            hint="From assignment to completion"
          />
          <PerformanceRow
            label="Failed / declined"
            value={`${kpis.failed} / ${kpis.declined}`}
            hint="Cases you could not complete"
          />
          <PerformanceRow
            label="Avg response by area"
            value={formatHours(averageAreaResponse)}
            hint={`${analytics.barangayTable.length} barangay${
              analytics.barangayTable.length === 1 ? "" : "s"
            } represented`}
            last
          />
        </View>
      </Section>

      <Section title="Case outcomes" meta="How assignments ended">
        <BreakdownList
          segments={outcomeSegments}
          colorFor={(segment) => {
            if (segment.label === "Completed") return "#165b37";
            if (segment.label === "Active") return "#c4791b";
            if (segment.label === "Failed") return "#b4462f";
            return "#5f7a6b";
          }}
        />
      </Section>

      <Section title="Coverage by barangay" meta="Where cases come from">
        {analytics.barangayTable.length > 0 ? (
          <View style={styles.card}>
            {analytics.barangayTable.map((row, index) => (
              <View
                key={row.barangay}
                style={[
                  styles.barangayRow,
                  index === analytics.barangayTable.length - 1 && styles.lastRow,
                ]}
              >
                <View style={styles.barangayHead}>
                  <Text style={styles.barangayName}>{row.barangay}</Text>
                  <Text style={styles.barangayRate}>
                    {row.completionRate}% completed
                  </Text>
                </View>
                <View style={styles.barangayStats}>
                  <MiniStat label="Assigned" value={`${row.assigned}`} />
                  <MiniStat label="Completed" value={`${row.completed}`} />
                  <MiniStat
                    label="Response"
                    value={formatHours(row.avgResponseHours)}
                  />
                </View>
              </View>
            ))}
          </View>
        ) : (
          <EmptyState message="No barangay activity in range." />
        )}
      </Section>

      <Section title="Recent assignments" meta="Latest in range">
        {analytics.recent.length > 0 ? (
          <View style={styles.recentList}>
            {analytics.recent.map((entry) => (
              <Pressable
                key={entry.id}
                accessibilityRole="button"
                onPress={() => onOpenAssignment(entry.id)}
                style={({ pressed }) => [
                  styles.recentRow,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.recentIcon}>
                  <CheckIcon size={13} color={Brand.moss} />
                </View>
                <View style={styles.recentBody}>
                  <View style={styles.recentTop}>
                    <Text style={styles.recentCode}>{entry.reportCode}</Text>
                    <Text style={styles.recentDate}>
                      {formatShortDate(entry.assignedAt)}
                    </Text>
                  </View>
                  <Text style={styles.recentMeta} numberOfLines={1}>
                    {STATUS_LABELS[entry.status] ?? entry.status} ·{" "}
                    {entry.urgency} · {capitalize(entry.species)}
                  </Text>
                  <Text style={styles.recentDescription} numberOfLines={1}>
                    {entry.barangay ?? "Location shared"}
                  </Text>
                </View>
                <ArrowUpRightIcon size={13} color={Brand.ink55} />
              </Pressable>
            ))}
          </View>
        ) : (
          <EmptyState message="No assignments in this range." />
        )}
      </Section>
    </>
  );
}

function ReportsSkeleton() {
  return (
    <View style={styles.skeleton}>
      <Skeleton height={196} borderRadius={26} />

      <View style={styles.skelGrid}>
        <Skeleton width="auto" height={92} borderRadius={18} style={styles.skelMetric} />
        <Skeleton width="auto" height={92} borderRadius={18} style={styles.skelMetric} />
      </View>
      <View style={styles.skelGrid}>
        <Skeleton width="auto" height={92} borderRadius={18} style={styles.skelMetric} />
        <Skeleton width="auto" height={92} borderRadius={18} style={styles.skelMetric} />
      </View>

      <View style={styles.skelSection}>
        <Skeleton width={128} height={14} borderRadius={7} />
        <Skeleton height={150} borderRadius={20} />
      </View>

      <View style={styles.skelSection}>
        <Skeleton width={128} height={14} borderRadius={7} />
        <Skeleton height={148} borderRadius={20} />
      </View>

      <View style={styles.skelSection}>
        <Skeleton width={128} height={14} borderRadius={7} />
        <Skeleton height={148} borderRadius={20} />
      </View>
    </View>
  );
}

function HeroFact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.heroFact}>
      <Text style={styles.heroFactValue}>{value}</Text>
      <Text style={styles.heroFactLabel}>{label}</Text>
    </View>
  );
}

function Metric({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: number | string;
  hint: string;
  tone: string;
}) {
  return (
    <View style={[styles.metric, styles.metricHalf]}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={[styles.metricValue, { color: tone }]}>{value}</Text>
      <Text style={styles.metricHint} numberOfLines={1}>
        {hint}
      </Text>
    </View>
  );
}

function Section({
  title,
  meta,
  children,
}: {
  title: string;
  meta?: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {meta ? <Text style={styles.sectionMeta}>{meta}</Text> : null}
      </View>
      {children}
    </View>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

interface SegmentWithShare extends RescuerAnalyticsSlice {
  share: number;
}

function withShares(slices: RescuerAnalyticsSlice[]): SegmentWithShare[] {
  const total = slices.reduce((sum, slice) => sum + slice.value, 0);
  return slices
    .filter((slice) => slice.value > 0)
    .map((slice) => ({
      ...slice,
      share: total > 0 ? Math.round((slice.value / total) * 100) : 0,
    }));
}

function BreakdownList({
  segments,
  colorFor,
}: {
  segments: SegmentWithShare[];
  colorFor: (segment: SegmentWithShare) => string;
}) {
  return (
    <View style={styles.breakdownCard}>
      {segments.map((segment, index) => (
        <View
          key={segment.label}
          style={[
            styles.breakdownRow,
            index === segments.length - 1 && styles.lastRow,
          ]}
        >
          <View style={styles.breakdownHead}>
            <Text style={styles.breakdownLabel}>{segment.label}</Text>
            <Text style={styles.breakdownValue}>
              {segment.value}
              <Text style={styles.breakdownShare}>, {segment.share}%</Text>
            </Text>
          </View>
          <View style={styles.track}>
            <View
              style={{
                flex: Math.max(0, Math.min(100, segment.share)),
                backgroundColor: colorFor(segment),
                borderRadius: 999,
              }}
            />
            <View style={{ flex: Math.max(0, 100 - segment.share) }} />
          </View>
        </View>
      ))}
    </View>
  );
}

function PerformanceRow({
  label,
  value,
  hint,
  last = false,
}: {
  label: string;
  value: string;
  hint: string;
  last?: boolean;
}) {
  return (
    <View style={[styles.perfRow, last && styles.lastRow]}>
      <View style={styles.perfBody}>
        <Text style={styles.perfLabel}>{label}</Text>
        <Text style={styles.perfHint}>{hint}</Text>
      </View>
      <Text style={styles.perfValue}>{value}</Text>
    </View>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.miniStat}>
      <Text style={styles.miniStatValue}>{value}</Text>
      <Text style={styles.miniStatLabel}>{label}</Text>
    </View>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <View style={styles.emptyCard}>
      <View style={styles.emptyIcon}>
        <PawIcon size={18} color={Brand.moss} />
      </View>
      <Text style={styles.emptyBody}>{message}</Text>
    </View>
  );
}

function formatHours(hours: number | null): string {
  if (hours == null || hours <= 0) return "—";
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))}m`;
  if (hours < 24) return `${hours.toFixed(1)}h`;
  return `${(hours / 24).toFixed(1)}d`;
}

function deltaHint(value: number, suffix = ""): string {
  if (value === 0) return "No change";
  return `${value > 0 ? "+" : ""}${value}${suffix}`;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Brand.paper2 },
  flex: { flex: 1 },
  content: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    paddingHorizontal: 22,
    paddingTop: 4,
    paddingBottom: 130,
  },
  rangeRow: { gap: 8, paddingVertical: 4, paddingBottom: 12 },
  rangeChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  rangeChipActive: {
    borderColor: Brand.clay,
    backgroundColor: Brand.clay,
  },
  rangeChipText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: Brand.ink55,
  },
  rangeChipTextActive: { color: Brand.paper },
  skeleton: { gap: 10 },
  skelGrid: { flexDirection: "row", gap: 10, marginTop: 10 },
  skelMetric: { flex: 1 },
  skelSection: { marginTop: 18, gap: 10 },
  error: {
    marginTop: 16,
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: "#B4462F",
  },
  hero: { borderRadius: 26, overflow: "hidden" },
  heroInner: { borderRadius: 26, padding: 20, overflow: "hidden" },
  heroOrb: {
    position: "absolute",
    width: 150,
    height: 150,
    borderRadius: 75,
    right: -50,
    top: -60,
    backgroundColor: "rgba(124,199,154,0.13)",
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 14,
  },
  heroEyebrow: {
    fontFamily: FontFamily.medium,
    fontSize: 9.5,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: Brand.sage,
  },
  heroValue: {
    marginTop: 4,
    fontFamily: FontFamily.display,
    fontSize: 52,
    lineHeight: 54,
    letterSpacing: -1.5,
    color: Brand.paper,
  },
  heroCaption: {
    fontFamily: FontFamily.sans,
    fontSize: 11.5,
    color: "rgba(255,255,255,0.62)",
  },
  heroBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(185,220,196,0.24)",
    backgroundColor: "rgba(185,220,196,0.10)",
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  heroBadgeText: {
    fontFamily: FontFamily.medium,
    fontSize: 9.5,
    letterSpacing: 0.5,
    color: Brand.sage,
  },
  heroRule: {
    height: 1,
    marginTop: 18,
    marginBottom: 14,
    backgroundColor: "rgba(255,255,255,0.10)",
  },
  heroMeta: { flexDirection: "row", gap: 10 },
  heroFact: { flex: 1 },
  heroFactValue: {
    fontFamily: FontFamily.medium,
    fontSize: 16,
    color: Brand.paper,
  },
  heroFactLabel: {
    marginTop: 2,
    fontFamily: FontFamily.medium,
    fontSize: 8.5,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    color: "rgba(255,255,255,0.45)",
  },
  metricGrid: {
    marginTop: 10,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  metric: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    paddingVertical: 13,
    paddingHorizontal: 12,
  },
  metricHalf: { width: "48%", flexGrow: 1 },
  metricLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 9,
    letterSpacing: 0.7,
    textTransform: "uppercase",
    color: Brand.ink55,
  },
  metricValue: {
    marginTop: 4,
    fontFamily: FontFamily.display,
    fontSize: 26,
    lineHeight: 28,
  },
  metricHint: {
    marginTop: 2,
    fontFamily: FontFamily.sans,
    fontSize: 9.5,
    color: Brand.ink55,
  },
  section: { marginTop: 24 },
  sectionHead: {
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
  },
  sectionTitle: {
    fontFamily: FontFamily.medium,
    fontSize: 14,
    color: Brand.ink,
  },
  sectionMeta: {
    fontFamily: FontFamily.medium,
    fontSize: 9.5,
    letterSpacing: 1,
    textTransform: "uppercase",
    color: Brand.ink55,
  },
  chartCard: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 12,
  },
  legend: { flexDirection: "row", gap: 14, marginBottom: 10 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: {
    fontFamily: FontFamily.medium,
    fontSize: 10,
    color: Brand.ink55,
  },
  chartScroll: { gap: 6, alignItems: "flex-end", paddingRight: 4 },
  chartColumn: { width: 26, alignItems: "center" },
  chartBarTrack: {
    height: 100,
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "center",
    gap: 2,
  },
  chartBar: { width: 8, borderRadius: 3 },
  chartLabel: {
    marginTop: 6,
    fontFamily: FontFamily.medium,
    fontSize: 8,
    color: Brand.ink55,
    textAlign: "center",
  },
  breakCard: {},
  card: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    paddingHorizontal: 14,
  },
  breakdownCard: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    paddingHorizontal: 14,
  },
  breakdownRow: {
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: Brand.line,
  },
  lastRow: { borderBottomWidth: 0 },
  breakdownHead: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    marginBottom: 7,
  },
  breakdownLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: Brand.ink,
  },
  breakdownValue: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: Brand.ink,
  },
  breakdownShare: {
    fontFamily: FontFamily.sans,
    fontSize: 10,
    color: Brand.ink55,
  },
  track: {
    height: 6,
    flexDirection: "row",
    borderRadius: 999,
    backgroundColor: "rgba(16,36,26,0.07)",
    overflow: "hidden",
  },
  perfRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Brand.line,
  },
  perfBody: { flex: 1 },
  perfLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: Brand.ink,
  },
  perfHint: {
    marginTop: 2,
    fontFamily: FontFamily.sans,
    fontSize: 10,
    color: Brand.ink55,
  },
  perfValue: {
    fontFamily: FontFamily.display,
    fontSize: 20,
    color: Brand.ink,
  },
  barangayRow: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Brand.line,
  },
  barangayHead: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  barangayName: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    color: Brand.ink,
  },
  barangayRate: {
    fontFamily: FontFamily.medium,
    fontSize: 10,
    color: Brand.moss,
  },
  barangayStats: { flexDirection: "row", gap: 8 },
  miniStat: {
    flex: 1,
    borderRadius: 12,
    backgroundColor: Brand.paper2,
    paddingHorizontal: 8,
    paddingVertical: 7,
  },
  miniStatValue: {
    fontFamily: FontFamily.display,
    fontSize: 16,
    color: Brand.ink,
  },
  miniStatLabel: {
    marginTop: 1,
    fontFamily: FontFamily.medium,
    fontSize: 8,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: Brand.ink55,
  },
  recentList: { gap: 8 },
  recentRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  pressed: { opacity: 0.72 },
  recentIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(31,122,77,0.10)",
  },
  recentBody: { flex: 1, minWidth: 0 },
  recentTop: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: 8,
  },
  recentCode: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: Brand.ink,
  },
  recentDate: {
    fontFamily: FontFamily.sans,
    fontSize: 10,
    color: Brand.ink55,
  },
  recentMeta: {
    marginTop: 2,
    fontFamily: FontFamily.medium,
    fontSize: 10.5,
    color: Brand.ink55,
  },
  recentDescription: {
    marginTop: 2,
    fontFamily: FontFamily.sans,
    fontSize: 10.5,
    color: Brand.ink55,
  },
  emptyCard: {
    alignItems: "center",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    paddingHorizontal: 20,
    paddingVertical: 24,
    gap: 8,
  },
  emptyIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(31,122,77,0.10)",
  },
  emptyBody: {
    fontFamily: FontFamily.sans,
    fontSize: 11.5,
    textAlign: "center",
    color: Brand.ink55,
  },
});
