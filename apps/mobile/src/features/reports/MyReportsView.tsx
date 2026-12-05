import { useFocusEffect, useRouter, type Href } from "expo-router";
import { useCallback } from "react";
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

import { BackButton } from "@/components/back-button";
import {
  CloseIcon,
  PlusCircleIcon,
  SearchIcon,
} from "@/components/icons";
import { Brand, FontFamily } from "@/constants/theme";
import { REPORT_STATUS_META } from "@/domain/report-map";
import type { ReportStatus } from "@/domain/rescuer";

import { ReportHistorySection } from "./ReportHistorySection";
import { QueuedReportsSection } from "./QueuedReportsSection";
import { useNetworkStatus } from "./useNetworkStatus";
import {
  useReportHistoryViewModel,
  type ReportStatusFilter,
} from "./useReportHistoryViewModel";

const STATUS_FILTERS: readonly { key: ReportStatusFilter; label: string }[] = [
  { key: "all", label: "All" },
  ...(Object.keys(REPORT_STATUS_META) as ReportStatus[]).map((status) => ({
    key: status,
    label: REPORT_STATUS_META[status].label,
  })),
];

/**
 * Dedicated screen for the resident's report history. Kept separate from the
 * new-report form so following up on cases never competes with reporting.
 */
export function MyReportsView({ showBack = true }: { showBack?: boolean }) {
  const router = useRouter();
  const { online } = useNetworkStatus();
  const {
    filteredReports,
    queuedReports,
    isFiltered,
    query,
    setQuery,
    statusFilter,
    setStatusFilter,
    statusCounts,
    loading,
    refreshing,
    error,
    reload,
    refresh,
  } = useReportHistoryViewModel();

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const openReportForm = () => router.push("/new-report" as Href);
  const openReport = (id: string) =>
    router.push(`/report-detail?id=${encodeURIComponent(id)}` as Href);

  return (
    <View style={styles.root}>
      <SafeAreaView style={styles.flex} edges={["top"]}>
        <View style={styles.header}>
          {showBack ? <BackButton onPress={() => router.back()} /> : null}
          <View style={styles.headerTitles}>
            <Text style={styles.title}>My reports</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Send a new report"
            onPress={openReportForm}
            style={({ pressed }) => [
              styles.newReport,
              pressed && styles.pressed,
            ]}
          >
            <PlusCircleIcon size={15} color={Brand.paper} />
            <Text style={styles.newReportText}>New</Text>
          </Pressable>
        </View>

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
          <Text style={styles.intro}>
            Follow every case you submitted, from verification to rescue.
          </Text>

          {!online ? (
            <View style={styles.offlineBanner}>
              <Text style={styles.offlineTitle}>You're offline</Text>
              <Text style={styles.offlineText}>
                Saved reports are kept on this device and sent automatically when
                your internet comes back.
              </Text>
            </View>
          ) : null}

          <QueuedReportsSection reports={queuedReports} />

          <View style={styles.searchBox}>
            <SearchIcon size={18} color={Brand.ink55} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search code, animal, place, rescuer"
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

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.filtersScroll}
            contentContainerStyle={styles.filters}
          >
            {STATUS_FILTERS.map((option) => {
              const active = option.key === statusFilter;
              return (
                <Pressable
                  key={option.key}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => setStatusFilter(option.key)}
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
                  <View
                    style={[
                      styles.filterCount,
                      active && styles.filterCountActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterCountText,
                        active && styles.filterCountTextActive,
                      ]}
                    >
                      {statusCounts[option.key] ?? 0}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>

          <ReportHistorySection
            reports={filteredReports}
            isFiltered={isFiltered}
            loading={loading}
            error={error}
            onRetry={() => void reload()}
            onOpen={openReport}
            showHeading={false}
            defaultExpanded
          />
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Brand.paper2 },
  flex: { flex: 1 },
  header: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  headerTitles: { flex: 1 },
  newReport: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: Brand.forest,
  },
  newReportText: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
    color: Brand.paper,
  },
  title: {
    marginTop: 2,
    fontFamily: FontFamily.display,
    fontSize: 32,
    lineHeight: 34,
    letterSpacing: -0.8,
    color: Brand.ink,
  },
  content: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    paddingHorizontal: 22,
    paddingTop: 8,
    paddingBottom: 140,
  },
  intro: {
    fontFamily: FontFamily.sans,
    fontSize: 14,
    lineHeight: 21,
    color: Brand.ink70,
  },
  offlineBanner: {
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(164, 100, 18, 0.28)",
    backgroundColor: "rgba(164, 100, 18, 0.08)",
  },
  offlineTitle: {
    fontFamily: FontFamily.semibold,
    fontSize: 13,
    color: "#8a5410",
  },
  offlineText: {
    marginTop: 3,
    fontFamily: FontFamily.sans,
    fontSize: 12,
    lineHeight: 17,
    color: "#8a5410",
  },
  searchBox: {
    marginTop: 16,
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
  filterCount: {
    minWidth: 18,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(16,36,26,0.06)",
  },
  filterCountActive: {
    backgroundColor: "rgba(255,255,255,0.22)",
  },
  filterCountText: {
    fontFamily: FontFamily.medium,
    fontSize: 10,
    color: Brand.ink70,
  },
  filterCountTextActive: {
    color: Brand.paper,
  },
  pressed: { opacity: 0.7 },
});
