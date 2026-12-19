import { useFocusEffect, useRouter, type Href } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { BookIcon, ChatIcon, CheckIcon, CloseIcon, ExpandIcon, PawIcon } from "@/components/icons";
import { ModelViewer } from "@/components/model-viewer";
import { Skeleton } from "@/components/skeleton";
import { UserAvatar } from "@/components/user-avatar";
import { BottomTabInset, Brand, FontFamily } from "@/constants/theme";
import type { AdoptableAnimal } from "@/domain/adoption-applications";
import type { CommunityPost } from "@/domain/community";
import {
  ageLabel,
  BREED_LABEL,
  postAuthor,
  postAuthorFirstName,
  postPhoto,
  postTitle,
  SEX_LABEL,
  SPECIES_LABEL,
} from "@/features/community/presentation";
import { useCommunityViewModel } from "@/features/community/useCommunityViewModel";

import { AdoptionApplySheet } from "./AdoptionApplySheet";
import {
  AnimalDetailSheet,
  PostDetailSheet,
} from "./AdoptionDetailSheets";
import {
  adoptableAge,
  adoptableName,
  adoptablePhoto,
  APPLICATION_STATUS_LABEL,
  sexLabel,
  speciesLabel,
} from "./resident-presentation";
import { useResidentAdoptionsViewModel } from "./useResidentAdoptionsViewModel";

type AdoptionSource = "vet" | "feed";

const SOURCES: ReadonlyArray<{ id: AdoptionSource; label: string }> = [
  { id: "vet", label: "City Vet" },
  { id: "feed", label: "Community feed" },
];

/**
 * Resident Animals screen: animals listed by the City Vet (apply to adopt) and
 * animals posted by other residents in the feed (message the poster instead).
 * Staff animal records stay on their own screen.
 */
export function ResidentAdoptionsView({
  embedded = false,
}: {
  embedded?: boolean;
} = {}) {
  const router = useRouter();
  const {
    animals,
    loading,
    refreshing,
    refresh,
    error,
    reload,
    submitting,
    submitError,
    notice,
    clearNotice,
    clearSubmitError,
    uploadValidId,
    apply,
  } = useResidentAdoptionsViewModel();
  const {
    posts,
    currentUserId,
    loading: feedLoading,
    refreshing: feedRefreshing,
    refresh: refreshFeed,
    error: feedError,
    reload: reloadFeed,
  } = useCommunityViewModel();
  const [source, setSource] = useState<AdoptionSource>("vet");
  const [selected, setSelected] = useState<AdoptableAnimal | null>(null);
  const [viewer, setViewer] = useState<AdoptableAnimal | null>(null);
  const [detailAnimal, setDetailAnimal] = useState<AdoptableAnimal | null>(null);
  const [detailPost, setDetailPost] = useState<CommunityPost | null>(null);
  const insets = useSafeAreaInsets();

  const toastMessage = submitError ?? notice;
  const toastIsError = Boolean(submitError);

  const dismissToast = useCallback(() => {
    if (submitError) clearSubmitError();
    else clearNotice();
  }, [submitError, clearSubmitError, clearNotice]);

  // Same floating confirmation the resident feed uses: fade in, auto-dismiss.
  const toastOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!toastMessage) return;

    toastOpacity.setValue(0);
    Animated.timing(toastOpacity, {
      toValue: 1,
      duration: 180,
      useNativeDriver: true,
    }).start();

    const timer = setTimeout(() => {
      Animated.timing(toastOpacity, {
        toValue: 0,
        duration: 500,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) dismissToast();
      });
    }, 4000);

    return () => clearTimeout(timer);
  }, [toastMessage, dismissToast, toastOpacity]);

  useFocusEffect(
    useCallback(() => {
      void reload();
      void reloadFeed();
    }, [reload, reloadFeed]),
  );

  const openApplication = (animal: AdoptableAnimal) => {
    clearNotice();
    clearSubmitError();
    setSelected(animal);
  };

  return (
    <View style={styles.root}>
      <SafeAreaView style={styles.flex} edges={embedded ? [] : ["top"]}>
        {!embedded ? (
          <View style={styles.headerWrap}>
            <View style={styles.header}>
              <View style={styles.headerText}>
                <Text style={styles.headerTitle}>Adopt</Text>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Track my adoption applications"
                onPress={() => router.push("/adoption-applications")}
                style={({ pressed }) => [
                  styles.applicationsButton,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.applicationsButtonText}>My applications</Text>
              </Pressable>
            </View>

            <View style={styles.segmentRow}>
              {SOURCES.map((option) => {
                const active = source === option.id;
                const count = option.id === "vet" ? animals.length : posts.length;
                const busy = option.id === "vet" ? loading : feedLoading;

                return (
                  <Pressable
                    key={option.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => setSource(option.id)}
                    style={({ pressed }) => [
                      styles.segment,
                      active && styles.segmentActive,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.segmentText,
                        active && styles.segmentTextActive,
                      ]}
                    >
                      {option.label}
                    </Text>
                    {!busy ? (
                      <View
                        style={[
                          styles.segmentCount,
                          active && styles.segmentCountActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.segmentCountText,
                            active && styles.segmentCountTextActive,
                          ]}
                        >
                          {count}
                        </Text>
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing || feedRefreshing}
              onRefresh={() => {
                void refresh();
                void refreshFeed();
              }}
              tintColor={Brand.clay}
              colors={[Brand.clay]}
            />
          }
        >
          {source === "vet" ? (
            <VetSection
              animals={animals}
              loading={loading}
              error={error}
              onReload={() => void reload()}
              onApply={openApplication}
              onView3d={setViewer}
              onOpen={setDetailAnimal}
            />
          ) : (
            <FeedSection
              posts={posts}
              currentUserId={currentUserId}
              loading={feedLoading}
              error={feedError}
              onReload={() => void reloadFeed()}
              onOpen={setDetailPost}
            />
          )}
        </ScrollView>
      </SafeAreaView>

      {toastMessage ? (
        <Animated.View
          pointerEvents="box-none"
          style={[
            styles.noticeLayer,
            {
              bottom: insets.bottom + 92,
              opacity: toastOpacity,
            },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss message"
            onPress={dismissToast}
            style={[styles.notice, toastIsError && styles.noticeError]}
          >
            <Text style={styles.noticeText}>{toastMessage}</Text>
            <CloseIcon size={14} color="rgba(255,255,255,0.7)" />
          </Pressable>
        </Animated.View>
      ) : null}

      {toastMessage ? null : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open learning modules"
          onPress={() => router.push("/modules" as Href)}
          style={({ pressed }) => [
            styles.modulesFab,
            pressed && styles.pressed,
          ]}
        >
          <BookIcon size={17} color={Brand.paper} />
          <Text style={styles.modulesFabText}>Modules</Text>
        </Pressable>
      )}

      <AdoptionApplySheet
        visible={selected !== null}
        animal={selected}
        submitting={submitting}
        error={submitError}
        onClose={() => setSelected(null)}
        onSubmit={apply}
        onUpload={uploadValidId}
      />

      <ModelViewer
        visible={viewer !== null}
        modelUrl={viewer?.model3dUrl ?? null}
        posterUrl={viewer?.model3dThumbnailUrl ?? null}
        title={viewer ? adoptableName(viewer) : "3D model"}
        onClose={() => setViewer(null)}
      />

      <AnimalDetailSheet
        animal={detailAnimal}
        onClose={() => setDetailAnimal(null)}
        onApply={(animal) => {
          setDetailAnimal(null);
          openApplication(animal);
        }}
        onView3d={(animal) => {
          setDetailAnimal(null);
          setViewer(animal);
        }}
      />

      <PostDetailSheet
        post={detailPost}
        isOwn={Boolean(
          detailPost &&
            currentUserId &&
            detailPost.postedBy?.id === currentUserId,
        )}
        onClose={() => setDetailPost(null)}
      />
    </View>
  );
}

function VetSection({
  animals,
  loading,
  error,
  onReload,
  onApply,
  onView3d,
  onOpen,
}: {
  animals: AdoptableAnimal[];
  loading: boolean;
  error: string | null;
  onReload: () => void;
  onApply: (animal: AdoptableAnimal) => void;
  onView3d: (animal: AdoptableAnimal) => void;
  onOpen: (animal: AdoptableAnimal) => void;
}) {
  return (
    <>
      {error && animals.length === 0 ? (
        <ErrorCard message={error} onRetry={onReload} />
      ) : null}

      {loading && animals.length === 0 ? (
        <View style={styles.list}>
          {Array.from({ length: 3 }).map((_, index) => (
            <CardSkeleton key={index} />
          ))}
        </View>
      ) : !loading && animals.length === 0 && !error ? (
        <EmptyCard
          title="No animals listed yet"
          body="When the City Vet has an animal ready for adoption, it will show up here."
        />
      ) : (
        <View style={styles.list}>
          {animals.map((animal) => (
            <AdoptableCard
              key={animal.id}
              animal={animal}
              onApply={() => onApply(animal)}
              onOpen={() => onOpen(animal)}
              onView3d={animal.model3dUrl ? () => onView3d(animal) : undefined}
            />
          ))}
        </View>
      )}
    </>
  );
}

function FeedSection({
  posts,
  currentUserId,
  loading,
  error,
  onReload,
  onOpen,
}: {
  posts: CommunityPost[];
  currentUserId: string | null;
  loading: boolean;
  error: string | null;
  onReload: () => void;
  onOpen: (post: CommunityPost) => void;
}) {
  return (
    <>
      {error && posts.length === 0 ? (
        <ErrorCard message={error} onRetry={onReload} />
      ) : null}

      {loading && posts.length === 0 ? (
        <View style={styles.list}>
          {Array.from({ length: 3 }).map((_, index) => (
            <CardSkeleton key={index} />
          ))}
        </View>
      ) : !loading && posts.length === 0 && !error ? (
        <EmptyCard
          title="No community posts yet"
          body="When a resident posts an animal for adoption in the feed, it will show up here."
        />
      ) : (
        <View style={styles.list}>
          {posts.map((post) => (
            <FeedAdoptionCard
              key={post.id}
              post={post}
              isOwn={Boolean(currentUserId && post.postedBy?.id === currentUserId)}
              onOpen={() => onOpen(post)}
            />
          ))}
        </View>
      )}
    </>
  );
}

function AdoptableCard({
  animal,
  onApply,
  onOpen,
  onView3d,
}: {
  animal: AdoptableAnimal;
  onApply: () => void;
  onOpen: () => void;
  onView3d?: () => void;
}) {
  const photo = adoptablePhoto(animal);
  const facts = [
    speciesLabel(animal.species),
    animal.breedType,
    sexLabel(animal.sex),
    adoptableAge(animal.estimatedAgeMonths),
  ].filter(Boolean);

  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`View full details for ${adoptableName(animal)}`}
        onPress={onOpen}
        style={({ pressed }) => [styles.cardTop, pressed && styles.pressed]}
      >
        {photo ? (
          <Image source={{ uri: photo }} style={styles.photo} resizeMode="cover" />
        ) : (
          <View style={[styles.photo, styles.photoEmpty]}>
            <PawIcon size={26} color={Brand.ink55} />
          </View>
        )}

        <View style={styles.cardBody}>
          <Text style={styles.cardName} numberOfLines={1}>
            {adoptableName(animal)}
          </Text>
          <Text style={styles.cardFacts}>{facts.join(", ")}</Text>
          {animal.size ? (
            <Text style={styles.cardSize}>{animal.size} size</Text>
          ) : null}
          {animal.temperament ? (
            <Text style={styles.cardTemperament} numberOfLines={2}>
              {animal.temperament}
            </Text>
          ) : null}
        </View>
      </Pressable>

      {animal.description ? (
        <Text style={styles.cardDescription} numberOfLines={3}>
          {animal.description}
        </Text>
      ) : null}

      {onView3d ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`View ${adoptableName(animal)} in 3D`}
          onPress={onView3d}
          style={({ pressed }) => [styles.view3d, pressed && styles.pressed]}
        >
          <ExpandIcon size={14} color={Brand.clay} />
          <Text style={styles.view3dText}>View in 3D</Text>
        </Pressable>
      ) : null}

      {animal.application ? (
        <View style={styles.applied}>
          <CheckIcon size={13} color={Brand.forest} />
          <Text style={styles.appliedText}>
            {APPLICATION_STATUS_LABEL[animal.application.status]} —{" "}
            {animal.application.requestCode}
          </Text>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Apply to adopt ${adoptableName(animal)}`}
          onPress={onApply}
          style={({ pressed }) => [styles.apply, pressed && styles.pressed]}
        >
          <Text style={styles.applyText}>Apply to adopt</Text>
        </Pressable>
      )}
    </View>
  );
}

function FeedAdoptionCard({
  post,
  isOwn,
  onOpen,
}: {
  post: CommunityPost;
  isOwn: boolean;
  onOpen: () => void;
}) {
  const router = useRouter();
  const photo = postPhoto(post);
  const author = post.postedBy;
  const facts = [
    SPECIES_LABEL[post.species],
    BREED_LABEL[post.breedType] ?? post.breedType,
    SEX_LABEL[post.sex] ?? post.sex,
    ageLabel(post.estimatedAgeMonths),
  ].filter(Boolean);

  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`View full details for ${postTitle(post)}`}
        onPress={onOpen}
        style={({ pressed }) => [styles.cardTop, pressed && styles.pressed]}
      >
        {photo ? (
          <Image source={{ uri: photo }} style={styles.photo} resizeMode="cover" />
        ) : (
          <View style={[styles.photo, styles.photoEmpty]}>
            <PawIcon size={26} color={Brand.ink55} />
          </View>
        )}

        <View style={styles.cardBody}>
          <Text style={styles.cardName} numberOfLines={1}>
            {postTitle(post)}
          </Text>
          <Text style={styles.cardFacts}>{facts.join(", ")}</Text>
          {post.size ? (
            <Text style={styles.cardSize}>{post.size} size</Text>
          ) : null}
          <View style={styles.authorRow}>
            {author ? (
              <UserAvatar uri={author.profilePhotoUrl} size={19} />
            ) : null}
            <Text style={styles.authorText} numberOfLines={1}>
              {isOwn ? "Your post" : postAuthor(author)}
            </Text>
          </View>
        </View>
      </Pressable>

      {post.description ? (
        <Text style={styles.cardDescription} numberOfLines={3}>
          {post.description}
        </Text>
      ) : null}

      {isOwn ? (
        <View style={styles.applied}>
          <Text style={styles.appliedText}>Posted by you</Text>
        </View>
      ) : author ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Chat with ${postAuthorFirstName(author)}`}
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
          style={({ pressed }) => [styles.apply, pressed && styles.pressed]}
        >
          <ChatIcon size={15} color={Brand.paper} />
          <Text style={styles.applyText}>
            Chat with {postAuthorFirstName(author)}
          </Text>
        </Pressable>
      ) : (
        <View style={styles.applied}>
          <Text style={styles.appliedText}>Poster unavailable</Text>
        </View>
      )}
    </View>
  );
}

function CardSkeleton() {
  return (
    <View style={styles.cardSkeleton}>
      <Skeleton width={104} height={104} borderRadius={16} />
      <View style={styles.cardSkeletonBody}>
        <Skeleton width="62%" height={15} borderRadius={7} />
        <Skeleton width="44%" height={10} borderRadius={5} />
        <Skeleton width="88%" height={10} borderRadius={5} />
        <Skeleton width={108} height={30} borderRadius={15} />
      </View>
    </View>
  );
}

function ErrorCard({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <View style={styles.errorCard}>
      <Text style={styles.errorText}>{message}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={onRetry}
        style={({ pressed }) => [styles.retry, pressed && styles.pressed]}
      >
        <Text style={styles.retryText}>Try again</Text>
      </Pressable>
    </View>
  );
}

function EmptyCard({ title, body }: { title: string; body: string }) {
  return (
    <View style={styles.emptyCard}>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyBody}>{body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Brand.paper2 },
  flex: { flex: 1 },
  headerWrap: { paddingBottom: 4 },
  header: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 22,
    paddingVertical: 10,
  },
  headerText: { flex: 1 },
  headerTitle: {
    fontFamily: FontFamily.display,
    fontSize: 32,
    lineHeight: 35,
    letterSpacing: -0.8,
    color: Brand.ink,
  },
  applicationsButton: {
    height: 38,
    paddingHorizontal: 15,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Brand.forest,
  },
  applicationsButtonText: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
    color: Brand.paper,
  },
  segmentRow: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 22,
    paddingTop: 2,
    paddingBottom: 6,
  },
  segment: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
  },
  segmentActive: { backgroundColor: Brand.forest, borderColor: Brand.forest },
  segmentText: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
    color: Brand.ink70,
  },
  segmentTextActive: { color: Brand.paper },
  segmentCount: {
    minWidth: 18,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Brand.paper2,
  },
  segmentCountActive: { backgroundColor: "rgba(255,255,255,0.22)" },
  segmentCountText: {
    fontFamily: FontFamily.medium,
    fontSize: 9.5,
    color: Brand.ink55,
  },
  segmentCountTextActive: { color: Brand.paper },
  content: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    paddingHorizontal: 22,
    paddingTop: 8,
    paddingBottom: 140,
  },
  noticeLayer: {
    position: "absolute",
    left: 18,
    right: 18,
    zIndex: 30,
    alignItems: "center",
  },
  notice: {
    width: "100%",
    maxWidth: 560,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 14,
    backgroundColor: Brand.forest,
    paddingVertical: 12,
    paddingHorizontal: 14,
    shadowColor: "#0B2E1C",
    shadowOpacity: 0.26,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  noticeText: {
    flex: 1,
    fontFamily: FontFamily.sans,
    fontSize: 12,
    lineHeight: 17,
    color: Brand.paper,
  },
  noticeError: {
    backgroundColor: "#8E2F1F",
  },
  list: { gap: 14 },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    padding: 12,
    gap: 11,
  },
  cardTop: { flexDirection: "row", gap: 12 },
  photo: { width: 104, height: 104, borderRadius: 16, backgroundColor: Brand.sand },
  photoEmpty: { alignItems: "center", justifyContent: "center" },
  cardBody: { flex: 1, paddingTop: 2 },
  cardName: {
    fontFamily: FontFamily.display,
    fontSize: 22,
    lineHeight: 25,
    letterSpacing: -0.4,
    color: Brand.ink,
  },
  cardFacts: {
    marginTop: 3,
    fontFamily: FontFamily.medium,
    fontSize: 10.5,
    color: Brand.ink55,
  },
  cardSize: {
    marginTop: 4,
    fontFamily: FontFamily.sans,
    fontSize: 10.5,
    color: Brand.ink55,
  },
  cardTemperament: {
    marginTop: 5,
    fontFamily: FontFamily.sans,
    fontSize: 11.5,
    lineHeight: 16,
    color: Brand.ink70,
  },
  authorRow: {
    marginTop: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  authorText: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 10.5,
    color: Brand.ink55,
  },
  cardDescription: {
    fontFamily: FontFamily.sans,
    fontSize: 12,
    lineHeight: 18,
    color: Brand.ink70,
  },
  view3d: {
    height: 36,
    flexDirection: "row",
    gap: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(31,122,77,0.28)",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(31,122,77,0.07)",
  },
  view3dText: { fontFamily: FontFamily.medium, fontSize: 12, color: Brand.clay },
  apply: {
    height: 38,
    flexDirection: "row",
    gap: 7,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Brand.forest,
  },
  applyText: { fontFamily: FontFamily.medium, fontSize: 12, color: Brand.paper },
  applied: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 38,
    borderRadius: 999,
    backgroundColor: "rgba(31,122,77,0.10)",
  },
  appliedText: { fontFamily: FontFamily.medium, fontSize: 11, color: Brand.forest },
  cardSkeleton: {
    flexDirection: "row",
    gap: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    padding: 12,
  },
  cardSkeletonBody: { flex: 1, gap: 8, paddingTop: 4 },
  emptyCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    padding: 18,
    gap: 6,
    marginTop: 4,
  },
  emptyTitle: { fontFamily: FontFamily.medium, fontSize: 14, color: Brand.ink },
  emptyBody: {
    fontFamily: FontFamily.sans,
    fontSize: 12,
    lineHeight: 18,
    color: Brand.ink70,
  },
  errorCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    padding: 16,
    gap: 10,
    marginBottom: 14,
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
  retryText: { fontFamily: FontFamily.medium, fontSize: 11.5, color: Brand.forest },
  modulesFab: {
    position: "absolute",
    right: 20,
    bottom: BottomTabInset + 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 17,
    height: 46,
    borderRadius: 999,
    backgroundColor: Brand.forest,
    shadowColor: "#0f3a24",
    shadowOpacity: 0.28,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  modulesFabText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: Brand.paper,
  },
  pressed: { opacity: 0.7 },
});
