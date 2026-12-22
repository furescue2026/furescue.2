import { Image, StyleSheet, Text, View } from "react-native";

import { Brand, FontFamily } from "@/constants/theme";
import type { QueuedReport } from "@/domain/report-offline";
import type { UrgencyLevel } from "@/domain/report-submission";

import {
  formatReportDate,
  REPORT_TYPE_LABEL,
  SPECIES_LABEL,
  URGENCY_LABEL,
} from "./presentation";

const URGENCY_TONE: Record<UrgencyLevel, { background: string; ink: string }> = {
  critical: { background: "rgba(194,69,48,0.11)", ink: "#C24530" },
  high: { background: "rgba(164,100,18,0.13)", ink: "#A46412" },
  medium: { background: "rgba(47,125,85,0.13)", ink: "#2F7D55" },
  low: { background: "rgba(76,95,199,0.11)", ink: "#4C5FC7" },
};

/** Reports saved on the device that are waiting for an internet connection. */
export function QueuedReportsSection({ reports }: { reports: QueuedReport[] }) {
  if (reports.length === 0) return null;

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <Text style={styles.heading}>Saved offline</Text>
        <Text style={styles.count}>{reports.length}</Text>
      </View>
      <Text style={styles.note}>
        These will send automatically when your internet comes back.
      </Text>

      {reports.map((report) => {
        const tone = URGENCY_TONE[report.draft.urgencyLevel];
        const place =
          report.draft.locationLandmark ?? "Location saved with the report";

        return (
          <View key={report.id} style={styles.card}>
            <View style={[styles.banner, { backgroundColor: tone.background }]}>
              <View style={styles.bannerRow}>
                <View style={styles.priority}>
                  <View style={[styles.dot, { backgroundColor: tone.ink }]} />
                  <Text style={[styles.priorityText, { color: tone.ink }]}>
                    {URGENCY_LABEL[report.draft.urgencyLevel]} priority
                  </Text>
                </View>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>
                    {report.attemptCount > 0 ? "Retrying" : "Waiting to sync"}
                  </Text>
                </View>
              </View>
              <Text style={styles.savedAt}>
                Saved {formatReportDate(report.createdAt)}
              </Text>
            </View>

            <View style={styles.body}>
              {report.photos[0]?.uri ? (
                <Image
                  source={{ uri: report.photos[0].uri }}
                  style={styles.reportPhoto}
                  resizeMode="cover"
                />
              ) : null}
              <Text style={styles.description} numberOfLines={2}>
                {report.draft.description}
              </Text>
              <View style={styles.tags}>
                <View style={styles.tag}>
                  <Text style={styles.tagText}>
                    {SPECIES_LABEL[report.draft.species]}
                  </Text>
                </View>
                <View style={styles.tag}>
                  <Text style={styles.tagText} numberOfLines={1}>
                    {place}
                  </Text>
                </View>
                <View style={styles.tag}>
                  <Text style={styles.tagText}>
                    {REPORT_TYPE_LABEL[report.draft.reportType]}
                  </Text>
                </View>
              </View>
              {report.photos.length > 0 ? (
                <Text style={styles.meta}>
                  {report.photos.length} attachment
                  {report.photos.length === 1 ? "" : "s"} saved
                </Text>
              ) : null}
              {report.lastError ? (
                <Text style={styles.errorText} numberOfLines={2}>
                  {report.lastError}
                </Text>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 20 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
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
    color: "#8a5410",
    backgroundColor: "rgba(164,100,18,0.13)",
  },
  note: {
    marginBottom: 8,
    fontFamily: FontFamily.sans,
    fontSize: 11.5,
    lineHeight: 16,
    color: Brand.ink55,
  },
  card: {
    marginTop: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    overflow: "hidden",
  },
  banner: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
  },
  bannerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  priority: { flex: 1, flexDirection: "row", alignItems: "center", gap: 6 },
  priorityText: {
    fontFamily: FontFamily.medium,
    fontSize: 9.5,
    letterSpacing: 0.9,
    textTransform: "uppercase",
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.82)",
  },
  badgeText: {
    fontFamily: FontFamily.medium,
    fontSize: 9.5,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: Brand.ink70,
  },
  savedAt: {
    marginTop: 8,
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: Brand.ink55,
  },
  body: {
    paddingHorizontal: 16,
    paddingTop: 13,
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
    fontSize: 15,
    lineHeight: 21,
    letterSpacing: -0.2,
    color: Brand.ink,
  },
  tags: {
    marginTop: 9,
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
  meta: {
    marginTop: 8,
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: Brand.ink55,
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  errorText: {
    marginTop: 6,
    fontFamily: FontFamily.sans,
    fontSize: 11.5,
    lineHeight: 16,
    color: "#B4462F",
  },
});
