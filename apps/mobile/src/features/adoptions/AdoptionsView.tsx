import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { BackButton } from "@/components/back-button";
import { ChevronDownIcon, CloseIcon, PawIcon } from "@/components/icons";
import { Skeleton } from "@/components/skeleton";
import { Brand, FontFamily } from "@/constants/theme";
import type { AdoptionRequest, AdoptionStatus } from "@/domain/adoptions";

import {
  ADOPTION_STATUS_LABEL,
  ADOPTION_STATUS_ORDER,
  ADOPTION_STATUS_TONE,
  adopterContact,
  animalName,
  animalPhoto,
  FOLLOWUP_METHOD_LABEL,
  formatDate,
  formatDateTime,
  HOUSING_LABEL,
  INTERVIEW_VENUE,
  personName,
  yesNo,
} from "./presentation";
import { useAdoptionsViewModel } from "./useAdoptionsViewModel";

type Filter = "all" | AdoptionStatus;

export function AdoptionsView() {
  const router = useRouter();
  const { adoptions, loading, refreshing, refresh, error, reload } =
    useAdoptionsViewModel();
  const [filter, setFilter] = useState<Filter>("all");
  const [selected, setSelected] = useState<AdoptionRequest | null>(null);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const counts = useMemo(() => {
    const base = { all: adoptions.length } as Record<Filter, number>;
    for (const status of ADOPTION_STATUS_ORDER) {
      base[status] = adoptions.filter((item) => item.status === status).length;
    }
    return base;
  }, [adoptions]);

  const visible = useMemo(
    () =>
      filter === "all"
        ? adoptions
        : adoptions.filter((item) => item.status === filter),
    [adoptions, filter],
  );

  return (
    <View style={styles.root}>
      <SafeAreaView style={styles.flex} edges={["top"]}>
        <View style={styles.headerWrap}>
          <View style={styles.header}>
            <BackButton onPress={() => router.back()} />

            <View style={styles.headerText}>
              <Text style={styles.headerTitle}>Adoptions</Text>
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
          <View style={styles.intro}>
            <Text style={styles.introEyebrow}>Read-only</Text>
            <Text style={styles.introBody}>
              Every adoption application and where it stands — from submitted
              and interview to approved, completed, or closed. Actions stay with
              the admin team.
            </Text>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filters}
          >
            {loading ? (
              Array.from({ length: 5 }).map((_, index) => (
                <Skeleton
                  key={index}
                  width={index === 0 ? 62 : 84}
                  height={34}
                  borderRadius={999}
                />
              ))
            ) : (
              <>
                <FilterChip
                  label="All"
                  count={counts.all}
                  active={filter === "all"}
                  onPress={() => setFilter("all")}
                />
                {ADOPTION_STATUS_ORDER.map((status) => (
                  <FilterChip
                    key={status}
                    label={ADOPTION_STATUS_LABEL[status]}
                    count={counts[status]}
                    active={filter === status}
                    onPress={() => setFilter(status)}
                  />
                ))}
              </>
            )}
          </ScrollView>

          {error && adoptions.length === 0 ? (
            <Text style={styles.error}>{error}</Text>
          ) : null}

          {loading && adoptions.length === 0 ? (
            <View style={styles.list}>
              {Array.from({ length: 3 }).map((_, index) => (
                <ApplicationSkeleton key={index} />
              ))}
            </View>
          ) : visible.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>
                {adoptions.length === 0
                  ? "No applications yet"
                  : "No applications in this status"}
              </Text>
              <Text style={styles.emptyBody}>
                {adoptions.length === 0
                  ? "Adoption applications will appear here as residents apply."
                  : "Choose another status filter to see the rest of the list."}
              </Text>
            </View>
          ) : (
            <View style={styles.list}>
              {visible.map((request) => (
                <AdoptionCard
                  key={request.id}
                  request={request}
                  onOpen={() => setSelected(request)}
                />
              ))}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>

      <ApplicationDetailsOverlay
        request={selected}
        onClose={() => setSelected(null)}
      />
    </View>
  );
}

function ApplicationSkeleton() {
  return (
    <View style={styles.skeletonCard}>
      <View style={styles.skeletonTop}>
        <Skeleton width={92} height={9} borderRadius={4} />
        <Skeleton width={68} height={22} borderRadius={999} />
      </View>
      <View style={styles.skeletonMain}>
        <Skeleton width={54} height={54} borderRadius={15} />
        <View style={styles.skeletonIdentity}>
          <Skeleton width="64%" height={13} borderRadius={6} />
          <Skeleton width="46%" height={10} borderRadius={5} />
          <Skeleton width="78%" height={9} borderRadius={4} />
        </View>
      </View>
    </View>
  );
}

function FilterChip({
  label,
  count,
  active,
  onPress,
}: {
  label: string;
  count: number;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        active && styles.chipActive,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>
        {label}
      </Text>
      <Text style={[styles.chipCount, active && styles.chipCountActive]}>
        {count}
      </Text>
    </Pressable>
  );
}

function AdoptionCard({
  request,
  onOpen,
}: {
  request: AdoptionRequest;
  onOpen: () => void;
}) {
  const tone = ADOPTION_STATUS_TONE[request.status];
  const photo = animalPhoto(request.animal);

  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${request.requestCode}, ${animalName(request.animal)}. View application details.`}
        onPress={onOpen}
        style={({ pressed }) => [styles.cardHead, pressed && styles.pressed]}
      >
        <View style={styles.cardTop}>
          <Text style={styles.requestCode}>{request.requestCode}</Text>
          <View style={[styles.statusChip, { backgroundColor: tone.background }]}>
            <View style={[styles.statusDot, { backgroundColor: tone.ink }]} />
            <Text style={[styles.statusText, { color: tone.ink }]}>
              {ADOPTION_STATUS_LABEL[request.status]}
            </Text>
          </View>
        </View>

        <View style={styles.cardMain}>
          <View style={styles.thumb}>
            {photo ? (
              <Image
                source={{ uri: photo }}
                style={StyleSheet.absoluteFill}
                resizeMode="cover"
              />
            ) : (
              <PawIcon size={20} color={Brand.sage} />
            )}
          </View>

          <View style={styles.cardIdentity}>
            <Text style={styles.animalName} numberOfLines={1}>
              {animalName(request.animal)}
            </Text>
            <Text style={styles.applicant} numberOfLines={1}>
              {personName(request.adopter)}
            </Text>
            <Text style={styles.meta} numberOfLines={1}>
              {HOUSING_LABEL[request.housingType]} · Submitted{" "}
              {formatDate(request.createdAt)}
            </Text>
          </View>

          <View style={styles.chevron}>
            <ChevronDownIcon size={16} color={Brand.ink55} />
          </View>
        </View>
      </Pressable>
    </View>
  );
}

function ApplicationDetailsOverlay({
  request,
  onClose,
}: {
  request: AdoptionRequest | null;
  onClose: () => void;
}) {
  return (
    <Modal
      visible={request !== null}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.sheetBackdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityLabel="Close application details"
          onPress={onClose}
        />

        {request ? (
          <View style={styles.sheet}>
            <ScrollView
              style={styles.sheetScroll}
              contentContainerStyle={styles.sheetContent}
              showsVerticalScrollIndicator={false}
            >
              <AdoptionHero request={request} onClose={onClose} />

              <View style={styles.sheetBody}>
                <ApplicationDetails request={request} />
              </View>
            </ScrollView>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

function AdoptionHero({
  request,
  onClose,
}: {
  request: AdoptionRequest;
  onClose: () => void;
}) {
  const photo = animalPhoto(request.animal);
  const tone = ADOPTION_STATUS_TONE[request.status];

  return (
    <View style={styles.hero}>
      {photo ? (
        <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} resizeMode="cover" />
      ) : (
        <LinearGradient
          colors={["#244A35", "#0F3A24"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      )}

      <LinearGradient
        colors={["rgba(8,20,14,0.10)", "rgba(8,20,14,0.20)", "rgba(8,20,14,0.88)"]}
        locations={[0, 0.4, 1]}
        style={StyleSheet.absoluteFill}
      />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close"
        onPress={onClose}
        style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}
      >
        <CloseIcon size={18} color={Brand.ink} />
      </Pressable>

      <View style={styles.heroBottom}>
        <View style={styles.heroStatusChip}>
          <View style={[styles.statusDot, { backgroundColor: tone.ink }]} />
          <Text style={[styles.statusText, { color: tone.ink }]}>
            {ADOPTION_STATUS_LABEL[request.status]}
          </Text>
        </View>

        <Text style={styles.heroName} numberOfLines={2}>
          {animalName(request.animal)}
        </Text>
        <Text style={styles.heroMeta}>
          {request.requestCode} · {personName(request.adopter)}
        </Text>
      </View>
    </View>
  );
}

function ApplicationDetails({ request }: { request: AdoptionRequest }) {
  return (
    <>
      <View style={styles.section}>
        <SectionHeader label="Applicant" meta="Read-only" />
        <View style={styles.factGrid}>
          <Fact label="Name" value={personName(request.adopter)} />
          <Fact label="Contact" value={adopterContact(request)} />
        </View>
      </View>

      <View style={styles.section}>
        <SectionHeader label="Home & household" meta="Applicant" />
        <View style={styles.factGrid}>
          <Fact label="Housing" value={HOUSING_LABEL[request.housingType]} />
          <Fact label="Owns property" value={yesNo(request.isOwnedProperty)} />
          <Fact label="Fenced area" value={yesNo(request.hasFencedArea)} />
          <Fact
            label="Household"
            value={
              request.householdMembers === null
                ? "Not answered"
                : `${request.householdMembers} member${request.householdMembers === 1 ? "" : "s"}`
            }
          />
          <Fact label="Other pets" value={yesNo(request.hasOtherPets)} />
          <Fact
            label="Prior experience"
            value={request.priorPetExperience ?? "Not answered"}
          />
        </View>
      </View>

      <View style={styles.section}>
        <SectionHeader label="Reason for adopting" meta="Applicant" />
        <Text style={styles.note}>{request.reasonForAdopting}</Text>
        {request.otherPetsDetails ? (
          <Text style={styles.note}>
            Other pets at home: {request.otherPetsDetails}
          </Text>
        ) : null}
      </View>

      <View style={styles.section}>
        <SectionHeader
          label="Progress"
          meta={ADOPTION_STATUS_LABEL[request.status]}
        />
        <View style={styles.factGrid}>
          <Fact label="Submitted" value={formatDate(request.createdAt)} />
          <Fact
            label="Interview"
            value={
              request.interviewSchedule
                ? formatDateTime(request.interviewSchedule)
                : "Not scheduled"
            }
          />
          <Fact label="Interview venue" value={INTERVIEW_VENUE} />
          <Fact
            label="Reviewer"
            value={request.reviewer ? personName(request.reviewer) : "Not assigned"}
          />
          <Fact label="Reviewed" value={formatDate(request.reviewedAt)} />
          {request.releaseDate ? (
            <Fact label="Release date" value={formatDate(request.releaseDate)} />
          ) : null}
        </View>
      </View>

      {request.decisionRemarks ? (
        <View style={styles.section}>
          <SectionHeader label="Decision notes" meta="Review" />
          <Text style={styles.note}>{request.decisionRemarks}</Text>
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionHeader
          label="Follow-ups"
          meta={`${request.followups.length} ${
            request.followups.length === 1 ? "entry" : "entries"
          }`}
        />

        {request.followups.length === 0 ? (
          <Text style={styles.recordEmpty}>No follow-ups recorded yet.</Text>
        ) : (
          <View style={styles.recordList}>
            {request.followups.map((followup) => (
              <View key={followup.id} style={styles.recordCard}>
                <View style={styles.recordHead}>
                  <View style={styles.recordTypeChip}>
                    <Text style={styles.recordTypeText}>
                      {followup.method
                        ? FOLLOWUP_METHOD_LABEL[followup.method]
                        : "Follow-up"}
                    </Text>
                  </View>
                  <Text style={styles.recordDate}>
                    {formatDate(followup.followupDate)}
                  </Text>
                </View>

                {followup.animalCondition ? (
                  <RecordLine
                    label="Animal condition"
                    value={followup.animalCondition}
                  />
                ) : null}
                {followup.remarks ? (
                  <Text style={styles.recordRemarks}>{followup.remarks}</Text>
                ) : null}
              </View>
            ))}
          </View>
        )}
      </View>
    </>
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

function RecordLine({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.recordLine}>
      <Text style={styles.recordLabel}>{label}</Text>
      <Text style={styles.recordValue}>{value}</Text>
    </View>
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
    paddingTop: 6,
    paddingBottom: 140,
  },
  headerWrap: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    paddingHorizontal: 22,
    paddingTop: 6,
  },
  header: {
    height: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  headerText: {
    flex: 1,
  },
  headerTitle: {
    fontFamily: FontFamily.display,
    fontSize: 26,
    lineHeight: 28,
    letterSpacing: -0.6,
    color: Brand.ink,
  },
  intro: {
    marginTop: 6,
    marginBottom: 16,
  },
  introEyebrow: {
    fontFamily: FontFamily.medium,
    fontSize: 9,
    letterSpacing: 1.3,
    textTransform: "uppercase",
    color: Brand.moss,
  },
  introBody: {
    marginTop: 6,
    fontFamily: FontFamily.sans,
    fontSize: 13,
    lineHeight: 20,
    color: Brand.ink70,
  },
  filters: {
    gap: 8,
    paddingRight: 22,
    paddingBottom: 16,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 34,
    paddingHorizontal: 13,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
  },
  chipActive: {
    backgroundColor: Brand.forest,
    borderColor: Brand.forest,
  },
  chipText: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
    color: Brand.ink70,
  },
  chipTextActive: {
    color: Brand.paper,
  },
  chipCount: {
    fontFamily: FontFamily.medium,
    fontSize: 9.5,
    color: Brand.ink55,
  },
  chipCountActive: {
    color: "rgba(255,255,255,0.6)",
  },
  error: {
    marginBottom: 14,
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: "#B4462F",
  },
  list: {
    gap: 10,
  },
  card: {
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    overflow: "hidden",
  },
  cardHead: {
    padding: 14,
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  requestCode: {
    flexShrink: 1,
    fontFamily: FontFamily.medium,
    fontSize: 10,
    letterSpacing: 0.7,
    color: Brand.ink55,
  },
  statusChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 22,
    paddingHorizontal: 9,
    borderRadius: 999,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontFamily: FontFamily.medium,
    fontSize: 9,
    letterSpacing: 0.7,
    textTransform: "uppercase",
  },
  cardMain: {
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  thumb: {
    width: 54,
    height: 54,
    borderRadius: 15,
    overflow: "hidden",
    backgroundColor: Brand.sand,
    alignItems: "center",
    justifyContent: "center",
  },
  cardIdentity: {
    flex: 1,
  },
  animalName: {
    fontFamily: FontFamily.medium,
    fontSize: 16,
    letterSpacing: -0.2,
    color: Brand.ink,
  },
  applicant: {
    marginTop: 2,
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
    color: Brand.ink70,
  },
  meta: {
    marginTop: 3,
    fontFamily: FontFamily.sans,
    fontSize: 10.5,
    color: Brand.ink55,
  },
  chevron: {
    width: 26,
    height: 26,
    alignItems: "center",
    justifyContent: "center",
    transform: [{ rotate: "-90deg" }],
  },
  sheetBackdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(8,20,14,0.5)",
  },
  sheet: {
    maxHeight: "92%",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: Brand.paper,
    overflow: "hidden",
  },
  sheetScroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  sheetContent: {
    paddingBottom: 40,
  },
  hero: {
    height: 230,
    justifyContent: "flex-end",
    overflow: "hidden",
    backgroundColor: Brand.forest,
  },
  closeButton: {
    position: "absolute",
    top: 14,
    right: 14,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.94)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
  },
  heroBottom: {
    paddingHorizontal: 20,
    paddingBottom: 18,
    alignItems: "flex-start",
  },
  heroStatusChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 24,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.94)",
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
  sheetBody: {
    paddingHorizontal: 20,
    paddingTop: 18,
  },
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
    rowGap: 12,
    columnGap: 12,
  },
  fact: {
    width: "47%",
    minWidth: 110,
  },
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
  note: {
    marginTop: 4,
    fontFamily: FontFamily.sans,
    fontSize: 13,
    lineHeight: 20,
    color: Brand.ink70,
  },
  recordList: {
    gap: 10,
  },
  recordCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    padding: 13,
  },
  recordHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  recordTypeChip: {
    borderRadius: 999,
    backgroundColor: Brand.sand,
    paddingVertical: 4,
    paddingHorizontal: 9,
  },
  recordTypeText: {
    fontFamily: FontFamily.medium,
    fontSize: 8.5,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    color: Brand.moss,
  },
  recordDate: {
    fontFamily: FontFamily.medium,
    fontSize: 10,
    color: Brand.ink55,
  },
  recordLine: {
    marginTop: 8,
  },
  recordLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 8.5,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    color: Brand.ink55,
  },
  recordValue: {
    marginTop: 2,
    fontFamily: FontFamily.sans,
    fontSize: 12.5,
    lineHeight: 18,
    color: Brand.ink,
  },
  recordRemarks: {
    marginTop: 9,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: Brand.line,
    fontFamily: FontFamily.sans,
    fontSize: 12,
    lineHeight: 18,
    color: Brand.ink55,
  },
  recordEmpty: {
    fontFamily: FontFamily.sans,
    fontSize: 12.5,
    lineHeight: 19,
    color: Brand.ink55,
  },
  skeletonCard: {
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    padding: 14,
  },
  skeletonTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  skeletonMain: {
    marginTop: 15,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  skeletonIdentity: {
    flex: 1,
    gap: 7,
  },
  emptyCard: {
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
  pressed: {
    opacity: 0.82,
  },
});
