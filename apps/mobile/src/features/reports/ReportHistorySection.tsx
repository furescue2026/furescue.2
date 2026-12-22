import { useState } from "react";
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { Skeleton } from "@/components/skeleton";
import { ArrowUpRightIcon, PersonIcon } from "@/components/icons";
import { Brand, FontFamily } from "@/constants/theme";
import { REPORT_STATUS_META } from "@/domain/report-map";
import type {
  MyReport,
  UrgencyLevel,
} from "@/domain/report-submission";

import {
  formatReportDate,
  REPORT_TYPE_LABEL,
  SPECIES_LABEL,
  URGENCY_LABEL,
} from "./presentation";

const COLLAPSED_COUNT = 3;

/** Readable urgency colors on the light banner surface. */
const URGENCY_TONE: Record<
  UrgencyLevel,
  { background: string; ink: string }
> = {
  critical: { background: "rgba(194,69,48,0.11)", ink: "#C24530" },
  high: { background: "rgba(164,100,18,0.13)", ink: "#A46412" },
  medium: { background: "rgba(47,125,85,0.13)", ink: "#2F7D55" },
  low: { background: "rgba(76,95,199,0.11)", ink: "#4C5FC7" },
};

interface ReportHistorySectionProps {
  reports: MyReport[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  /** Opens the full case file for one report. */
  onOpen?: (id: string) => void;
  /** Hide the inline heading when the parent screen already has a title. */
  showHeading?: boolean;
  /** Start with every report visible instead of the three most recent. */
  defaultExpanded?: boolean;
  /** True when a search/status filter is narrowing the list. */
  isFiltered?: boolean;
}

/**
 * Read-only history of the resident's own reports with their live status.
 * Purely presentational: the view-model owns loading and refreshing.
 */
export function ReportHistorySection({
  reports,
  loading,
  error,
  onRetry,
  onOpen,
  showHeading = true,
  defaultExpanded = false,
  isFiltered = false,
}: ReportHistorySectionProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const visible = expanded ? reports : reports.slice(0, COLLAPSED_COUNT);

  return (
    <View style={showHeading ? styles.section : styles.sectionPlain}>
      {showHeading ? (
        <View style={styles.header}>
          <Text style={styles.heading}>Your reports</Text>
          {reports.length > 0 ? (
            <Text style={styles.count}>{reports.length}</Text>
          ) : null}
        </View>
      ) : null}

      {loading && reports.length === 0
        ? [0, 1, 2].map((index) => <ReportCardSkeleton key={index} />)
        : null}

      {error ? (
        <View style={styles.statusCard}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={onRetry}
            style={({ pressed }) => [
              styles.retry,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : null}

      {!loading && !error && reports.length === 0 ? (
        <View style={styles.statusCard}>
          <Text style={styles.emptyTitle}>
            {isFiltered ? "No matching reports" : "No reports yet"}
          </Text>
          <Text style={styles.statusText}>
            {isFiltered
              ? "Try a different status, report code, animal, or place."
              : "Reports you send will appear here with their status, from submission to rescue."}
          </Text>
        </View>
      ) : null}

      {visible.map((report) => (
        <ReportCard key={report.id} report={report} onOpen={onOpen} />
      ))}

      {reports.length > COLLAPSED_COUNT ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => setExpanded((current) => !current)}
          style={({ pressed }) => [styles.toggle, pressed && styles.pressed]}
        >
          <Text style={styles.toggleText}>
            {expanded
              ? "Show less"
              : `Show all ${reports.length} reports`}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function ReportCardSkeleton() {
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

function ReportCard({
  report,
  onOpen,
}: {
  report: MyReport;
  onOpen?: (id: string) => void;
}) {
  const status = REPORT_STATUS_META[report.status];
  const urgency = URGENCY_TONE[report.urgencyLevel];
  const place = report.barangay ?? report.locationLandmark;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open case ${report.reportCode}`}
      disabled={!onOpen}
      onPress={() => onOpen?.(report.id)}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      <View style={[styles.cardBanner, { backgroundColor: urgency.background }]}>
        <View style={styles.bannerRow}>
          <View style={styles.bannerPriority}>
            <View
              style={[styles.urgencyDot, { backgroundColor: urgency.ink }]}
            />
            <Text style={[styles.bannerPriorityText, { color: urgency.ink }]}>
              {URGENCY_LABEL[report.urgencyLevel]} priority
            </Text>
          </View>

          <View style={[styles.statusChip, styles.bannerStatusChip]}>
            <View style={[styles.statusDot, { backgroundColor: status.pin }]} />
            <Text style={[styles.chipText, { color: status.pin }]}>
              {status.label}
            </Text>
          </View>
        </View>

        <Text style={styles.bannerCode}>{report.reportCode}</Text>
      </View>

      <View style={styles.cardBody}>
        {report.media[0]?.fileUrl ? (
          <Image
            source={{ uri: report.media[0].fileUrl }}
            style={styles.reportPhoto}
            resizeMode="cover"
          />
        ) : null}
        <Text style={styles.description} numberOfLines={2}>
          {report.description}
        </Text>

        <View style={styles.tagRow}>
          <View style={styles.tag}>
            <Text style={styles.tagText}>{SPECIES_LABEL[report.species]}</Text>
          </View>
          <View style={styles.tag}>
            <Text style={styles.tagText} numberOfLines={1}>
              {place ?? "Unmapped"}
            </Text>
          </View>
          <View style={styles.tag}>
            <Text style={styles.tagText}>
              {REPORT_TYPE_LABEL[report.reportType]}
            </Text>
          </View>
        </View>

        <View style={styles.updateRow}>
          <View style={[styles.statusDot, { backgroundColor: status.pin }]} />
          <Text style={styles.updateText} numberOfLines={1}>
            {report.latestUpdate
              ? `Latest update: ${REPORT_STATUS_META[report.latestUpdate.status].label}, ${formatReportDate(report.latestUpdate.changedAt)}`
              : `Submitted ${formatReportDate(report.submittedAt)}`}
          </Text>
        </View>

        {report.assignment?.rescuer ? (
          <View style={styles.rescuerRow}>
            <PersonIcon size={12} color={Brand.ink55} />
            <Text style={styles.rescuerText} numberOfLines={1}>
              Rescuer: {report.assignment.rescuer.name}
              {report.assignment.rescuer.phoneNumber
                ? ` · ${report.assignment.rescuer.phoneNumber}`
                : ""}
            </Text>
          </View>
        ) : null}
      </View>

      <View style={styles.cardFooter}>
        <Text style={styles.time}>
          Submitted {formatReportDate(report.submittedAt)}
        </Text>

        {onOpen ? (
          <View style={styles.ctaButton}>
            <Text style={styles.ctaText}>View report</Text>
            <ArrowUpRightIcon size={13} color={Brand.paper} />
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 24 },
  sectionPlain: { marginTop: 12 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 9,
  },
  heading: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    letterSpacing: 1.1,
    textTransform: "uppercase",
    color: Brand.ink55,
  },
  count: {
    minWidth: 22,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    textAlign: "center",
    fontFamily: FontFamily.medium,
    fontSize: 10.5,
    color: Brand.forest,
    backgroundColor: "rgba(31,122,77,0.10)",
  },
  statusCard: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  statusText: {
    flexShrink: 1,
    fontFamily: FontFamily.sans,
    fontSize: 12,
    lineHeight: 17,
    color: Brand.ink55,
  },
  emptyTitle: {
    width: "100%",
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: Brand.ink,
  },
  errorText: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: "#B4462F",
  },
  retry: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "rgba(31,122,77,0.10)",
  },
  retryText: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
    color: Brand.forest,
  },
  card: {
    marginTop: 8,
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
  chipText: {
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
  reportPhoto: {
    width: "100%",
    height: 150,
    borderRadius: 14,
    marginBottom: 10,
    backgroundColor: Brand.sand,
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
  updateRow: {
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  updateText: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: Brand.ink55,
  },
  rescuerRow: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  rescuerText: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: Brand.ink70,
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
  toggle: {
    alignSelf: "flex-start",
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "rgba(31,122,77,0.10)",
  },
  toggleText: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
    color: Brand.forest,
  },
  pressed: { opacity: 0.7 },
});
