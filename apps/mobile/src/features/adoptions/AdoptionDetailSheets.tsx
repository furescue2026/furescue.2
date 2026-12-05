import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { ChatIcon, CloseIcon, ExpandIcon, PlayIcon } from "@/components/icons";
import { UserAvatar } from "@/components/user-avatar";
import { Brand, FontFamily } from "@/constants/theme";
import type { AdoptableAnimal } from "@/domain/adoption-applications";
import type { CommunityPost } from "@/domain/community";
import {
  ageLabel,
  BREED_LABEL,
  postAuthor,
  postAuthorFirstName,
  postPhotos,
  postTitle,
  SEX_LABEL,
  SIZE_LABEL,
  SPECIES_LABEL,
} from "@/features/community/presentation";
import {
  formatDate,
  HEALTH_RECORD_LABEL,
  humanize,
} from "@/features/animals/presentation";

import {
  adoptableAge,
  adoptableName,
  adoptablePhoto,
  APPLICATION_STATUS_LABEL,
  adoptionDate,
  sexLabel,
  speciesLabel,
} from "./resident-presentation";

/** Full read-only record of one City Vet adoption listing. */
export function AnimalDetailSheet({
  animal,
  onClose,
  onApply,
  onView3d,
}: {
  animal: AdoptableAnimal | null;
  onClose: () => void;
  onApply: (animal: AdoptableAnimal) => void;
  onView3d: (animal: AdoptableAnimal) => void;
}) {
  if (!animal) return null;

  const photo = adoptablePhoto(animal);
  const gallery = uniqueMedia([
    photo,
    ...animal.media.map((item) => item.fileUrl),
  ]);
  const healthRecords = animal.healthRecords ?? [];
  const vaccinations = animal.vaccinations ?? [];
  const latestHeartRate = (animal.heartRateLogs ?? [])[0] ?? null;

  return (
    <Modal
      visible
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.sheetBackdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityLabel="Close animal details"
          onPress={onClose}
        />

        <View style={styles.sheet}>
          <ScrollView
            style={styles.sheetScroll}
            contentContainerStyle={styles.sheetContent}
            showsVerticalScrollIndicator={false}
          >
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

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close"
                onPress={onClose}
                style={({ pressed }) => [
                  styles.closeButton,
                  pressed && styles.pressed,
                ]}
              >
                <CloseIcon size={18} color={Brand.ink} />
              </Pressable>

              <View style={styles.heroBottom}>
                <View style={styles.statusChip}>
                  <View style={styles.statusDot} />
                  <Text style={styles.statusText}>
                    {humanize(animal.listingStatus)}
                  </Text>
                </View>

                <Text style={styles.heroName} numberOfLines={2}>
                  {adoptableName(animal)}
                </Text>
                <Text style={styles.heroMeta}>
                  {animal.animalCode}, {speciesLabel(animal.species)},{" "}
                  {animal.breedType}
                </Text>
              </View>
            </View>

            <View style={styles.sheetBody}>
              <View style={styles.section}>
                <SectionHeader label="Profile" meta="Read-only" />
                <View style={styles.factGrid}>
                  <Fact label="Species" value={speciesLabel(animal.species)} />
                  <Fact label="Breed" value={animal.breedType} />
                  <Fact label="Sex" value={sexLabel(animal.sex)} />
                  <Fact
                    label="Age"
                    value={adoptableAge(animal.estimatedAgeMonths)}
                  />
                  <Fact
                    label="Size"
                    value={animal.size ?? "Not recorded"}
                  />
                  <Fact
                    label="Color"
                    value={animal.colorMarkings ?? "Not recorded"}
                  />
                </View>

                {animal.temperament ? (
                  <Text style={styles.note}>
                    Temperament: {animal.temperament}
                  </Text>
                ) : null}
              </View>

              <View style={styles.section}>
                <SectionHeader label="About" meta="Description" />
                <Text style={styles.description}>
                  {animal.description ?? "No description was provided."}
                </Text>
              </View>

              <View style={styles.section}>
                <SectionHeader label="Record" meta="Listing" />
                <View style={styles.recordCard}>
                  <RecordLine label="Animal code" value={animal.animalCode} />
                  <RecordLine
                    label="Intake date"
                    value={adoptionDate(animal.intakeDate)}
                  />
                  <RecordLine
                    label="Listing"
                    value={humanize(animal.listingStatus)}
                  />
                </View>
              </View>

              <View style={styles.section}>
                <SectionHeader
                  label="Vaccinations"
                  meta={`${vaccinations.length} doses`}
                />
                {vaccinations.length === 0 ? (
                  <Text style={styles.recordEmpty}>
                    No vaccinations recorded yet.
                  </Text>
                ) : (
                  <View style={styles.recordList}>
                    {vaccinations.map((vaccination) => (
                      <View key={vaccination.id} style={styles.recordCard}>
                        <View style={styles.recordHead}>
                          <Text style={styles.vaccineName}>
                            {vaccination.vaccineName}
                          </Text>
                          <Text style={styles.recordDate}>
                            {formatDate(vaccination.dateGiven)}
                          </Text>
                        </View>

                        <View style={styles.vaccineMeta}>
                          {vaccination.doseNumber ? (
                            <Text style={styles.vaccineMetaText}>
                              Dose {vaccination.doseNumber}
                            </Text>
                          ) : null}
                          {vaccination.status ? (
                            <Text style={styles.vaccineMetaText}>
                              {humanize(vaccination.status)}
                            </Text>
                          ) : null}
                          {vaccination.nextDueDate ? (
                            <Text style={styles.vaccineMetaText}>
                              Next due {formatDate(vaccination.nextDueDate)}
                            </Text>
                          ) : null}
                        </View>
                      </View>
                    ))}
                  </View>
                )}
              </View>

              <View style={styles.section}>
                <SectionHeader
                  label="Health records"
                  meta={`${healthRecords.length} entries`}
                />
                {healthRecords.length === 0 ? (
                  <Text style={styles.recordEmpty}>
                    No health records have been added for this animal yet.
                  </Text>
                ) : (
                  <View style={styles.recordList}>
                    {healthRecords.map((record) => (
                      <View key={record.id} style={styles.recordCard}>
                        <View style={styles.recordHead}>
                          <View style={styles.recordTypeChip}>
                            <Text style={styles.recordTypeText}>
                              {HEALTH_RECORD_LABEL[record.recordType] ??
                                humanize(record.recordType)}
                            </Text>
                          </View>
                          <Text style={styles.recordDate}>
                            {formatDate(record.recordDate)}
                          </Text>
                        </View>

                        {record.diagnosis ? (
                          <RecordLine
                            label="Diagnosis"
                            value={record.diagnosis}
                          />
                        ) : null}
                        {record.treatment ? (
                          <RecordLine
                            label="Treatment"
                            value={record.treatment}
                          />
                        ) : null}
                        {record.medication ? (
                          <RecordLine
                            label="Medication"
                            value={record.medication}
                          />
                        ) : null}
                        {record.weightKg ? (
                          <RecordLine
                            label="Weight at visit"
                            value={`${record.weightKg} kg`}
                          />
                        ) : null}
                        {record.followUpDate ? (
                          <RecordLine
                            label="Follow-up"
                            value={formatDate(record.followUpDate)}
                          />
                        ) : null}
                        {record.remarks ? (
                          <Text style={styles.recordRemarks}>
                            {record.remarks}
                          </Text>
                        ) : null}
                      </View>
                    ))}
                  </View>
                )}
              </View>

              <View style={styles.section}>
                <SectionHeader
                  label="Heart rate"
                  meta={latestHeartRate ? "Latest" : "No reading"}
                />
                {latestHeartRate ? (
                  <View style={styles.heartCard}>
                    <View>
                      <Text style={styles.heartValue}>
                        {latestHeartRate.heartRateBpm}
                      </Text>
                      <Text style={styles.heartUnit}>beats per minute</Text>
                    </View>
                    <View style={styles.heartMeta}>
                      <Text style={styles.heartMetaText}>
                        {formatDate(latestHeartRate.measuredAt)}
                      </Text>
                      {latestHeartRate.measurementContext ? (
                        <Text style={styles.heartMetaText}>
                          {humanize(latestHeartRate.measurementContext)}
                        </Text>
                      ) : null}
                      {latestHeartRate.isFlagged ? (
                        <Text style={styles.heartFlag}>
                          Flagged for review
                        </Text>
                      ) : null}
                    </View>
                  </View>
                ) : (
                  <Text style={styles.recordEmpty}>
                    No heart rate reading yet.
                  </Text>
                )}
              </View>

              {gallery.length > 1 ? (
                <View style={styles.section}>
                  <SectionHeader
                    label="Photos"
                    meta={`${gallery.length} images`}
                  />
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.gallery}
                  >
                    {gallery.map((url) => (
                      <Image
                        key={url}
                        source={{ uri: url }}
                        style={styles.galleryPhoto}
                        resizeMode="cover"
                      />
                    ))}
                  </ScrollView>
                </View>
              ) : null}

              <View style={styles.actions}>
                {animal.model3dUrl ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => onView3d(animal)}
                    style={({ pressed }) => [
                      styles.secondaryButton,
                      pressed && styles.pressed,
                    ]}
                  >
                    <ExpandIcon size={15} color={Brand.clay} />
                    <Text style={styles.secondaryText}>View in 3D</Text>
                  </Pressable>
                ) : null}

                {animal.application ? (
                  <View style={styles.applied}>
                    <Text style={styles.appliedText}>
                      {APPLICATION_STATUS_LABEL[animal.application.status]} —{" "}
                      {animal.application.requestCode}
                    </Text>
                  </View>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => onApply(animal)}
                    style={({ pressed }) => [
                      styles.primaryButton,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={styles.primaryText}>Apply to adopt</Text>
                  </Pressable>
                )}
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

/** Full read-only record of one community adoption post. */
export function PostDetailSheet({
  post,
  isOwn,
  onClose,
}: {
  post: CommunityPost | null;
  isOwn: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  if (!post) return null;

  const author = post.postedBy;
  const photos = uniqueMedia([...postPhotos(post)]);
  const hero = photos[0] ?? null;

  return (
    <Modal
      visible
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.sheetBackdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityLabel="Close post details"
          onPress={onClose}
        />

        <View style={styles.sheet}>
          <ScrollView
            style={styles.sheetScroll}
            contentContainerStyle={styles.sheetContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.hero}>
              {hero ? (
                <Image
                  source={{ uri: hero }}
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

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close"
                onPress={onClose}
                style={({ pressed }) => [
                  styles.closeButton,
                  pressed && styles.pressed,
                ]}
              >
                <CloseIcon size={18} color={Brand.ink} />
              </Pressable>

              <View style={styles.heroBottom}>
                <View style={styles.statusChip}>
                  <View style={styles.statusDot} />
                  <Text style={styles.statusText}>Community post</Text>
                </View>

                <Text style={styles.heroName} numberOfLines={2}>
                  {postTitle(post)}
                </Text>
                <Text style={styles.heroMeta}>
                  {post.animalCode}, {SPECIES_LABEL[post.species]},{" "}
                  {BREED_LABEL[post.breedType] ?? post.breedType}
                </Text>
              </View>
            </View>

            <View style={styles.sheetBody}>
              <View style={styles.section}>
                <SectionHeader label="Profile" meta="Read-only" />
                <View style={styles.factGrid}>
                  <Fact
                    label="Species"
                    value={SPECIES_LABEL[post.species]}
                  />
                  <Fact
                    label="Breed"
                    value={BREED_LABEL[post.breedType] ?? post.breedType}
                  />
                  <Fact label="Sex" value={SEX_LABEL[post.sex] ?? post.sex} />
                  <Fact
                    label="Age"
                    value={ageLabel(post.estimatedAgeMonths)}
                  />
                  <Fact
                    label="Size"
                    value={
                      post.size
                        ? (SIZE_LABEL[post.size] ?? post.size)
                        : "Not recorded"
                    }
                  />
                  <Fact
                    label="Color"
                    value={post.colorMarkings ?? "Not recorded"}
                  />
                </View>

                {post.temperament ? (
                  <Text style={styles.note}>
                    Temperament: {post.temperament}
                  </Text>
                ) : null}
              </View>

              <View style={styles.section}>
                <SectionHeader label="About" meta="Description" />
                <Text style={styles.description}>
                  {post.description ?? "No description was provided."}
                </Text>
              </View>

              <View style={styles.section}>
                <SectionHeader label="Posted by" meta="Community" />
                <View style={styles.authorRow}>
                  {author ? (
                    <UserAvatar uri={author.profilePhotoUrl} size={34} />
                  ) : null}
                  <View style={styles.authorText}>
                    <Text style={styles.authorName}>
                      {isOwn ? "You" : postAuthor(author)}
                    </Text>
                    <Text style={styles.authorMeta}>{post.animalCode}</Text>
                  </View>
                </View>
              </View>

              {post.media.some((item) => item.mediaType === "video") ? (
                <View style={styles.section}>
                  <SectionHeader
                    label="Attachments"
                    meta={`${post.media.filter((item) => item.mediaType === "video").length} videos`}
                  />
                  <View style={styles.videoRow}>
                    {post.media
                      .filter((item) => item.mediaType === "video")
                      .map((item) => (
                        <View key={item.id} style={styles.videoTile}>
                          <PlayIcon size={22} color={Brand.paper} />
                          <Text style={styles.videoText}>Video</Text>
                        </View>
                      ))}
                  </View>
                </View>
              ) : null}

              {photos.length > 1 ? (
                <View style={styles.section}>
                  <SectionHeader
                    label="Photos"
                    meta={`${photos.length} images`}
                  />
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.gallery}
                  >
                    {photos.map((url) => (
                      <Image
                        key={url}
                        source={{ uri: url }}
                        style={styles.galleryPhoto}
                        resizeMode="cover"
                      />
                    ))}
                  </ScrollView>
                </View>
              ) : null}

              <View style={styles.actions}>
                {isOwn ? (
                  <View style={styles.applied}>
                    <Text style={styles.appliedText}>Posted by you</Text>
                  </View>
                ) : author ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() =>
                      router.push({
                        pathname: "/chat/[userId]",
                        params: {
                          userId: author.id,
                          name: postAuthor(author),
                          photo: author.profilePhotoUrl ?? undefined,
                        },
                      })
                    }
                    style={({ pressed }) => [
                      styles.primaryButton,
                      pressed && styles.pressed,
                    ]}
                  >
                    <ChatIcon size={15} color={Brand.paper} />
                    <Text style={styles.primaryText}>
                      Chat with {postAuthorFirstName(author)}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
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
      <Text style={styles.factValue} numberOfLines={2}>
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

function uniqueMedia(items: Array<string | null>): string[] {
  return Array.from(new Set(items.filter((item): item is string => Boolean(item))));
}

const styles = StyleSheet.create({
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
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Brand.moss,
  },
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
    marginTop: 12,
    fontFamily: FontFamily.sans,
    fontSize: 12,
    lineHeight: 18,
    color: Brand.ink55,
  },
  description: {
    fontFamily: FontFamily.sans,
    fontSize: 14,
    lineHeight: 22,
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
  vaccineName: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: Brand.ink,
  },
  vaccineMeta: {
    marginTop: 7,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  vaccineMetaText: {
    fontFamily: FontFamily.medium,
    fontSize: 9.5,
    letterSpacing: 0.5,
    color: Brand.ink55,
    borderRadius: 999,
    backgroundColor: "rgba(16,36,26,0.05)",
    paddingVertical: 3,
    paddingHorizontal: 8,
  },
  heartCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.forest,
    padding: 16,
  },
  heartValue: {
    fontFamily: FontFamily.display,
    fontSize: 40,
    lineHeight: 42,
    color: Brand.paper,
  },
  heartUnit: {
    marginTop: 1,
    fontFamily: FontFamily.medium,
    fontSize: 8.5,
    letterSpacing: 0.9,
    textTransform: "uppercase",
    color: "rgba(255,255,255,0.6)",
  },
  heartMeta: {
    alignItems: "flex-end",
    gap: 3,
  },
  heartMetaText: {
    fontFamily: FontFamily.medium,
    fontSize: 10.5,
    color: "rgba(255,255,255,0.72)",
  },
  heartFlag: {
    marginTop: 2,
    fontFamily: FontFamily.medium,
    fontSize: 8.5,
    letterSpacing: 0.7,
    textTransform: "uppercase",
    color: "#FFB59E",
  },
  gallery: {
    gap: 9,
  },
  galleryPhoto: {
    width: 132,
    height: 132,
    borderRadius: 16,
    backgroundColor: Brand.sand,
  },
  authorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  authorText: {
    flex: 1,
  },
  authorName: {
    fontFamily: FontFamily.medium,
    fontSize: 13.5,
    color: Brand.ink,
  },
  authorMeta: {
    marginTop: 1,
    fontFamily: FontFamily.sans,
    fontSize: 11,
    color: Brand.ink55,
  },
  videoRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 9,
  },
  videoTile: {
    width: 132,
    height: 96,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    backgroundColor: "rgba(16,36,26,0.82)",
  },
  videoText: {
    fontFamily: FontFamily.medium,
    fontSize: 10.5,
    color: Brand.paper,
  },
  actions: {
    marginTop: 24,
    gap: 10,
  },
  primaryButton: {
    height: 50,
    borderRadius: 999,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    backgroundColor: Brand.forest,
  },
  primaryText: {
    fontFamily: FontFamily.medium,
    fontSize: 13.5,
    color: Brand.paper,
  },
  secondaryButton: {
    height: 46,
    borderRadius: 999,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    borderWidth: 1,
    borderColor: "rgba(31,122,77,0.3)",
    backgroundColor: "rgba(31,122,77,0.08)",
  },
  secondaryText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: Brand.clay,
  },
  applied: {
    minHeight: 46,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(31,122,77,0.08)",
    paddingHorizontal: 14,
  },
  appliedText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: Brand.forest,
    textAlign: "center",
  },
  pressed: { opacity: 0.82 },
});
