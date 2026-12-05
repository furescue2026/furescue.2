import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback } from "react";
import {
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { BackButton } from "@/components/back-button";
import { CheckIcon, PawIcon } from "@/components/icons";
import { Skeleton } from "@/components/skeleton";
import { Brand, FontFamily } from "@/constants/theme";
import type { AdoptionRequest, AdoptionStatus } from "@/domain/adoptions";

import {
  ADOPTION_PROGRESS_STEPS,
  ADOPTION_STATUS_LABEL,
  ADOPTION_STATUS_TONE,
  animalName,
  animalPhoto,
  FOLLOWUP_METHOD_LABEL,
  formatDate,
  formatDateTime,
  HOUSING_LABEL,
  INTERVIEW_VENUE,
  yesNo,
} from "./presentation";
import { useMyAdoptionsViewModel } from "./useMyAdoptionsViewModel";

/**
 * Dedicated record for one of the resident's adoption applications. Read-only;
 * the City Vet team drives every status change from the admin console.
 */
export function ApplicationDetailView({ id }: { id: string }) {
  const router = useRouter();
  const { adoptions, loading, refreshing, refresh, error, reload } =
    useMyAdoptionsViewModel();

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const request = adoptions.find((item) => item.id === id) ?? null;
  const tone = request ? ADOPTION_STATUS_TONE[request.status] : null;
  const photo = request ? animalPhoto(request.animal) : null;

  return (
    <View style={styles.root}>
      <SafeAreaView style={styles.flex} edges={["top"]}>
        <View style={styles.headerWrap}>
          <View style={styles.header}>
            <BackButton onPress={() => router.back()} />
            <View style={styles.headerText}>
              <Text style={styles.headerTitle}>Application</Text>
            </View>
          </View>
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
          {!request && loading ? (
            <Skeleton width="100%" height={220} borderRadius={22} />
          ) : null}

          {!request && !loading && error ? (
            <View style={styles.errorCard}>
              <Text style={styles.errorText}>{error}</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => void reload()}
                style={({ pressed }) => [styles.retry, pressed && styles.pressed]}
              >
                <Text style={styles.retryText}>Try again</Text>
              </Pressable>
            </View>
          ) : null}

          {!request && !loading && !error ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>Application not found</Text>
              <Text style={styles.emptyBody}>
                This application may have been removed, or the link is out of date.
              </Text>
            </View>
          ) : null}

          {request ? (
            <>
              <View style={styles.hero}>
                {photo ? (
                  <Image
                    source={{ uri: photo }}
                    style={StyleSheet.absoluteFill}
                    resizeMode="cover"
                  />
                ) : (
                  <LinearGradient
                    colors={["#244A35", "#0F3A24"]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={StyleSheet.absoluteFill}
                  />
                )}

                <LinearGradient
                  colors={[
                    "rgba(8,20,14,0.10)",
                    "rgba(8,20,14,0.20)",
                    "rgba(8,20,14,0.88)",
                  ]}
                  locations={[0, 0.4, 1]}
                  style={StyleSheet.absoluteFill}
                />

                <View style={styles.heroBottom}>
                  <View style={styles.statusChip}>
                    <View
                      style={[
                        styles.statusDot,
                        { backgroundColor: tone?.ink ?? Brand.moss },
                      ]}
                    />
                    <Text style={styles.statusText}>
                      {ADOPTION_STATUS_LABEL[request.status]}
                    </Text>
                  </View>

                  <Text style={styles.heroName} numberOfLines={2}>
                    {animalName(request.animal)}
                  </Text>
                  <Text style={styles.heroMeta}>
                    {request.requestCode} · {HOUSING_LABEL[request.housingType]}{" "}
                    home
                  </Text>
                </View>
              </View>

              <View style={styles.body}>
                <View style={styles.section}>
                  <SectionHeader label="Progress" meta="Live status" />
                  <StatusTrack status={request.status} />
                </View>

                <View style={styles.section}>
                  <SectionHeader label="Review" meta="City Vet" />
                  <View style={styles.factGrid}>
                    <Fact
                      label="Submitted"
                      value={formatDate(request.createdAt)}
                    />
                    <Fact
                      label="Interview"
                      value={
                        request.interviewSchedule
                          ? formatDateTime(request.interviewSchedule)
                          : "Not scheduled"
                      }
                    />
                    <Fact label="Venue" value={INTERVIEW_VENUE} />
                    <Fact
                      label="Reviewed"
                      value={formatDate(request.reviewedAt)}
                    />
                    <Fact
                      label="Release date"
                      value={
                        request.releaseDate
                          ? formatDate(request.releaseDate)
                          : "Not set"
                      }
                    />
                  </View>
                </View>

                <View style={styles.section}>
                  <SectionHeader label="Household" meta="Your answers" />
                  <View style={styles.factGrid}>
                    <Fact
                      label="Housing"
                      value={HOUSING_LABEL[request.housingType]}
                    />
                    <Fact
                      label="Owned property"
                      value={yesNo(request.isOwnedProperty)}
                    />
                    <Fact
                      label="Fenced area"
                      value={yesNo(request.hasFencedArea)}
                    />
                    <Fact
                      label="Household members"
                      value={
                        request.householdMembers
                          ? String(request.householdMembers)
                          : "Not answered"
                      }
                    />
                    <Fact
                      label="Other pets"
                      value={yesNo(request.hasOtherPets)}
                    />
                  </View>
                </View>

                {request.otherPetsDetails ? (
                  <View style={styles.section}>
                    <SectionHeader label="Other pets" meta="Details" />
                    <Text style={styles.bodyText}>
                      {request.otherPetsDetails}
                    </Text>
                  </View>
                ) : null}

                {request.priorPetExperience ? (
                  <View style={styles.section}>
                    <SectionHeader label="Experience" meta="Your note" />
                    <Text style={styles.bodyText}>
                      {request.priorPetExperience}
                    </Text>
                  </View>
                ) : null}

                <View style={styles.section}>
                  <SectionHeader label="Why adopt" meta="Your note" />
                  <Text style={styles.bodyText}>{request.reasonForAdopting}</Text>
                </View>

                {request.decisionRemarks ? (
                  <View style={styles.section}>
                    <SectionHeader label="Notes from the team" meta="Update" />
                    <Text style={styles.bodyText}>
                      {request.decisionRemarks}
                    </Text>
                  </View>
                ) : null}

                <View style={styles.section}>
                  <SectionHeader
                    label="Follow-ups"
                    meta={`${request.followups.length} recorded`}
                  />
                  {request.followups.length === 0 ? (
                    <Text style={styles.emptyNote}>
                      No follow-ups recorded yet.
                    </Text>
                  ) : (
                    <View style={styles.followups}>
                      {request.followups.map((followup) => (
                        <View key={followup.id} style={styles.followup}>
                          <View style={styles.followupTop}>
                            <Text style={styles.followupDate}>
                              {formatDate(followup.followupDate)}
                            </Text>
                            {followup.method ? (
                              <Text style={styles.followupMethod}>
                                {FOLLOWUP_METHOD_LABEL[followup.method]}
                              </Text>
                            ) : null}
                          </View>
                          {followup.animalCondition ? (
                            <Text style={styles.followupCondition}>
                              Condition: {followup.animalCondition}
                            </Text>
                          ) : null}
                          {followup.remarks ? (
                            <Text style={styles.followupRemarks}>
                              {followup.remarks}
                            </Text>
                          ) : null}
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              </View>
            </>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

function StatusTrack({ status }: { status: AdoptionStatus }) {
  const closed = status === "rejected" || status === "withdrawn";
  const current = ADOPTION_PROGRESS_STEPS.indexOf(status);

  if (closed) {
    return (
      <Text style={styles.closedNote}>
        This application was {ADOPTION_STATUS_LABEL[status].toLowerCase()}.
      </Text>
    );
  }

  return (
    <View style={styles.steps}>
      {ADOPTION_PROGRESS_STEPS.map((step, index) => {
        const done = index <= current;
        return (
          <View key={step} style={styles.step}>
            <View style={[styles.stepDot, done && styles.stepDotDone]}>
              {done ? <CheckIcon size={8} color={Brand.paper} /> : null}
            </View>
            <Text
              style={[
                styles.stepLabel,
                done && styles.stepLabelDone,
                index === current && styles.stepLabelCurrent,
              ]}
              numberOfLines={2}
            >
              {ADOPTION_STATUS_LABEL[step]}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

function SectionHeader({ label, meta }: { label: string; meta: string }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{label}</Text>
      <Text style={styles.sectionMeta}>{meta}</Text>
    </View>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={styles.factValue} numberOfLines={3}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Brand.paper2 },
  flex: { flex: 1 },
  headerWrap: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    paddingHorizontal: 22,
    paddingTop: 6,
  },
  header: { height: 64, flexDirection: "row", alignItems: "center", gap: 12 },
  headerText: { flex: 1 },
  headerTitle: {
    fontFamily: FontFamily.display,
    fontSize: 26,
    lineHeight: 28,
    letterSpacing: -0.6,
    color: Brand.ink,
  },
  content: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    paddingHorizontal: 22,
    paddingTop: 6,
    paddingBottom: 60,
  },
  hero: {
    height: 240,
    borderRadius: 22,
    justifyContent: "flex-end",
    overflow: "hidden",
    backgroundColor: Brand.forest,
  },
  heroBottom: {
    paddingHorizontal: 20,
    paddingBottom: 18,
    alignItems: "flex-start",
  },
  statusChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    maxWidth: "100%",
    height: 24,
    paddingHorizontal: 9,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.94)",
  },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: {
    flexShrink: 1,
    fontFamily: FontFamily.medium,
    fontSize: 9,
    letterSpacing: 0.55,
    textTransform: "uppercase",
    color: Brand.ink,
  },
  heroName: {
    marginTop: 10,
    fontFamily: FontFamily.display,
    fontSize: 38,
    lineHeight: 40,
    letterSpacing: -1,
    color: Brand.paper,
  },
  heroMeta: {
    marginTop: 4,
    fontFamily: FontFamily.medium,
    fontSize: 10,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    color: "rgba(255,255,255,0.72)",
  },
  body: { paddingTop: 4 },
  section: {
    marginTop: 22,
    paddingTop: 18,
    borderTopWidth: 1,
    borderTopColor: Brand.line,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: 10,
    marginBottom: 12,
  },
  sectionTitle: {
    fontFamily: FontFamily.medium,
    fontSize: 14,
    color: Brand.ink,
  },
  sectionMeta: {
    fontFamily: FontFamily.medium,
    fontSize: 9,
    letterSpacing: 1,
    textTransform: "uppercase",
    color: Brand.ink55,
  },
  factGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    rowGap: 14,
    columnGap: 12,
  },
  fact: { width: "47%", minWidth: 110 },
  factLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 8.5,
    letterSpacing: 1,
    textTransform: "uppercase",
    color: Brand.ink55,
  },
  factValue: {
    marginTop: 3,
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    lineHeight: 17,
    color: Brand.ink,
  },
  bodyText: {
    fontFamily: FontFamily.sans,
    fontSize: 13.5,
    lineHeight: 21,
    color: Brand.ink70,
  },
  emptyNote: {
    fontFamily: FontFamily.sans,
    fontSize: 12.5,
    lineHeight: 19,
    color: Brand.ink55,
  },
  steps: {
    flexDirection: "row",
    gap: 4,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    paddingVertical: 16,
    paddingHorizontal: 10,
  },
  step: { flex: 1, alignItems: "center", gap: 6 },
  stepDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: Brand.line,
    backgroundColor: Brand.paper2,
  },
  stepDotDone: { borderColor: Brand.forest, backgroundColor: Brand.forest },
  stepLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 8,
    lineHeight: 10,
    textAlign: "center",
    color: Brand.ink55,
  },
  stepLabelDone: { color: Brand.ink70 },
  stepLabelCurrent: { color: Brand.forest },
  closedNote: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    lineHeight: 18,
    color: Brand.ink55,
  },
  followups: { gap: 9 },
  followup: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    padding: 13,
  },
  followupTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  followupDate: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    color: Brand.ink,
  },
  followupMethod: {
    fontFamily: FontFamily.medium,
    fontSize: 8.5,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    color: Brand.moss,
  },
  followupCondition: {
    marginTop: 5,
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: Brand.ink70,
  },
  followupRemarks: {
    marginTop: 4,
    fontFamily: FontFamily.sans,
    fontSize: 12,
    lineHeight: 18,
    color: Brand.ink55,
  },
  errorCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    padding: 16,
    gap: 10,
  },
  errorText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    lineHeight: 18,
    color: "#B4462F",
  },
  retry: {
    alignSelf: "flex-start",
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
  emptyCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    padding: 20,
    gap: 6,
  },
  emptyTitle: {
    fontFamily: FontFamily.medium,
    fontSize: 15,
    color: Brand.ink,
  },
  emptyBody: {
    fontFamily: FontFamily.sans,
    fontSize: 12.5,
    lineHeight: 19,
    color: Brand.ink55,
  },
  pressed: { opacity: 0.78 },
});
