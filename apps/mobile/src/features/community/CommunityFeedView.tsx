import { LinearGradient } from "expo-linear-gradient";
import * as ImagePicker from "expo-image-picker";
import { useRouter, type Href } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { BackButton } from "@/components/back-button";
import { BreedCombobox } from "@/components/breed-combobox";
import { NotificationBell } from "@/components/notification-bell";
import {
  ChatIcon,
  ChevronLeftIcon,
  CloseIcon,
  PawIcon,
  PencilIcon,
  PlusCircleIcon,
  SearchIcon,
} from "@/components/icons";
import { Skeleton } from "@/components/skeleton";
import { UserAvatar } from "@/components/user-avatar";
import { Brand, FontFamily } from "@/constants/theme";
import { ResidentAdoptionsView } from "@/features/adoptions/ResidentAdoptionsView";
import { useNotificationBadge } from "@/features/notifications/useNotificationBadge";
import { MyReportsView } from "@/features/reports/MyReportsView";
import {
  MAX_COMMUNITY_PHOTOS,
  type CommunityBreed,
  type CommunityPhotoUpload,
  type CommunityPost,
  type CommunitySex,
  type CommunitySize,
  type CommunitySpecies,
  type NewCommunityPost,
} from "@/domain/community";

import {
  ageLabel,
  BREED_LABEL,
  formatDate,
  postAuthor,
  postPhotos,
  postStatus,
  postTitle,
  SEX_LABEL,
  SIZE_LABEL,
  SPECIES_LABEL,
} from "./presentation";
import { useCommunityViewModel } from "./useCommunityViewModel";

interface PostForm {
  name: string;
  species: CommunitySpecies;
  breedType: CommunityBreed;
  sex: CommunitySex;
  age: string;
  size: CommunitySize;
  colorMarkings: string;
  temperament: string;
  description: string;
  photoUrls: string[];
}

const EMPTY_FORM: PostForm = {
  name: "",
  species: "dog",
  breedType: "",
  sex: "unknown",
  age: "",
  size: "medium",
  colorMarkings: "",
  temperament: "",
  description: "",
  photoUrls: [],
};

const SPECIES_OPTIONS: CommunitySpecies[] = ["dog", "cat"];
const SEX_OPTIONS: CommunitySex[] = ["male", "female", "unknown"];
const SIZE_OPTIONS: CommunitySize[] = ["small", "medium", "large"];

type FeedScope = "all" | "mine";
type FeedFilter = "feed" | "report" | "adoption";

const FEED_FILTERS: ReadonlyArray<{ value: FeedFilter; label: string }> = [
  { value: "feed", label: "Feed" },
  { value: "report", label: "Report" },
  { value: "adoption", label: "Adoption" },
];

/** Fisher-Yates shuffle so the public feed never shows in a fixed order. */
function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const swap = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = swap;
  }
  return copy;
}

/** Matches a feed post against a lowercased search query. */
function matchesQuery(post: CommunityPost, query: string): boolean {
  const haystack = [
    postTitle(post),
    post.animalCode,
    post.description,
    post.colorMarkings,
    post.temperament,
    post.breedType,
    post.size,
    SPECIES_LABEL[post.species],
    BREED_LABEL[post.breedType],
    SEX_LABEL[post.sex],
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return haystack.includes(query);
}

export function CommunityFeedView({
  showBack = true,
}: {
  showBack?: boolean;
} = {}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const notificationCount = useNotificationBadge();
  const {
    posts,
    currentUserId,
    loading,
    refreshing,
    error,
    reload,
    refresh,
    submitting,
    removingId,
    submitError,
    notice,
    clearNotice,
    clearActionError,
    uploadPhoto,
    submit,
    editPost,
    removePost,
  } = useCommunityViewModel();

  const [composerOpen, setComposerOpen] = useState(false);
  const [feedFilter, setFeedFilter] = useState<FeedFilter>("feed");
  const [formError, setFormError] = useState<string | null>(null);
  const [scope, setScope] = useState<FeedScope>("all");
  const [editing, setEditing] = useState<CommunityPost | null>(null);
  const [viewing, setViewing] = useState<CommunityPost | null>(null);
  const [query, setQuery] = useState("");

  const isOwn = (post: CommunityPost) =>
    Boolean(currentUserId && post.postedBy?.id === currentUserId);
  const myPosts = currentUserId ? posts.filter(isOwn) : [];
  // "All posts" is the public feed: only approved listings appear here.
  const publishedPosts = posts.filter(
    (post) => post.listingStatus === "published",
  );
  const source = scope === "mine" ? myPosts : publishedPosts;
  const normalizedQuery = query.trim().toLowerCase();
  const searched = normalizedQuery
    ? source.filter((post) => matchesQuery(post, normalizedQuery))
    : source;
  const sourceKey = searched.map((post) => post.id).join(",");

  // Random order, reshuffled only when the set of posts changes so the feed
  // does not jump around on every background sync.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const shuffled = useMemo(() => shuffle(searched), [sourceKey]);

  const visiblePosts = shuffled;

  const handleSubmit = useCallback(
    async (input: NewCommunityPost) => {
      const saved = editing
        ? await editPost(editing.id, input)
        : await submit(input);
      if (saved) {
        setComposerOpen(false);
        setEditing(null);
        setScope("mine");
      }
      return saved;
    },
    [submit, editPost, editing],
  );

  const openComposer = useCallback(() => {
    setEditing(null);
    setFormError(null);
    clearNotice();
    setComposerOpen(true);
  }, [clearNotice]);

  const startEdit = useCallback(
    (post: CommunityPost) => {
      setEditing(post);
      setFormError(null);
      clearActionError();
      setViewing(null);
      setComposerOpen(true);
    },
    [clearActionError],
  );

  const handleDelete = useCallback(
    async (post: CommunityPost) => {
      const removed = await removePost(post.id);
      if (removed) setViewing(null);
    },
    [removePost],
  );

  // The confirmation floats above the tab bar, then fades out on its own.
  const noticeOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!notice) return;

    noticeOpacity.setValue(0);
    Animated.timing(noticeOpacity, {
      toValue: 1,
      duration: 180,
      useNativeDriver: true,
    }).start();

    const timer = setTimeout(() => {
      Animated.timing(noticeOpacity, {
        toValue: 0,
        duration: 500,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) clearNotice();
      });
    }, 4000);

    return () => clearTimeout(timer);
  }, [notice, clearNotice, noticeOpacity]);

  return (
    <View style={styles.root}>
      <SafeAreaView style={styles.flex} edges={["top"]}>
        <View style={styles.headerWrap}>
          <View style={styles.header}>
            {showBack ? (
              <BackButton onPress={() => router.back()} />
            ) : null}

            <View style={styles.headerText}>
              <Text style={styles.headerTitle}>Feed</Text>
            </View>

            {feedFilter === "feed" ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Post an animal for adoption"
                onPress={openComposer}
                style={({ pressed }) => [
                  styles.postButton,
                  pressed && styles.pressed,
                ]}
              >
                <PlusCircleIcon size={16} color={Brand.paper} />
                <Text style={styles.postButtonText}>Post</Text>
              </Pressable>
            ) : null}

            <NotificationBell
              count={notificationCount}
              onPress={() => router.push("/notifications" as Href)}
            />
          </View>

          <View style={styles.feedTabs}>
            {FEED_FILTERS.map((option) => {
              const active = feedFilter === option.value;
              return (
                <Pressable
                  key={option.value}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => setFeedFilter(option.value)}
                  style={({ pressed }) => [
                    styles.feedTab,
                    active && styles.feedTabActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.feedTabText,
                      active && styles.feedTabTextActive,
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {feedFilter === "feed" ? (
        <FlatList
          data={visiblePosts}
          keyExtractor={(post) => post.id}
          renderItem={({ item }) => (
            <FeedCard
              post={item}
              isOwn={isOwn(item)}
              onView={() => setViewing(item)}
            />
          )}
          ItemSeparatorComponent={() => <View style={styles.cardGap} />}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          // The feed can hold up to 100 posts with several photos each. Only
          // mount the cards near the viewport so the list opens instantly and
          // photos load as the resident scrolls instead of all at once.
          initialNumToRender={3}
          maxToRenderPerBatch={4}
          windowSize={5}
          removeClippedSubviews
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refresh}
              tintColor={Brand.clay}
              colors={[Brand.clay]}
            />
          }
          ListHeaderComponent={
            <>
              <View style={styles.searchBar}>
                <SearchIcon size={17} color={Brand.ink55} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search by name, breed, or description"
                  placeholderTextColor={Brand.ink55}
                  style={styles.searchInput}
                  returnKeyType="search"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                {query ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Clear search"
                    hitSlop={8}
                    onPress={() => setQuery("")}
                  >
                    <CloseIcon size={15} color={Brand.ink55} />
                  </Pressable>
                ) : null}
              </View>

              <View style={styles.scopeRow}>
                {(["all", "mine"] as const).map((value) => {
                  const active = scope === value;
                  return (
                    <Pressable
                      key={value}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      onPress={() => setScope(value)}
                      style={({ pressed }) => [
                        styles.scopePill,
                        active && styles.scopePillActive,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text
                        style={[
                          styles.scopeText,
                          active && styles.scopeTextActive,
                        ]}
                      >
                        {value === "all" ? "All posts" : "My posts"}
                      </Text>
                      {value === "mine" ? (
                        <View
                          style={[
                            styles.scopeCount,
                            active && styles.scopeCountActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.scopeCountText,
                              active && styles.scopeCountTextActive,
                            ]}
                          >
                            {myPosts.length}
                          </Text>
                        </View>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>

              {error && posts.length === 0 ? (
                <View style={styles.errorCard}>
                  <Text style={styles.errorText}>{error}</Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => void reload()}
                    style={({ pressed }) => [
                      styles.retry,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={styles.retryText}>Try again</Text>
                  </Pressable>
                </View>
              ) : null}
            </>
          }
          ListEmptyComponent={
            loading && posts.length === 0 ? (
              <View style={styles.feed}>
                {Array.from({ length: 3 }).map((_, index) => (
                  <FeedSkeleton key={index} />
                ))}
              </View>
            ) : (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>
                  {normalizedQuery
                    ? "No matching posts"
                    : scope === "mine"
                      ? "You haven't posted yet"
                      : "No adoption posts yet"}
                </Text>
                <Text style={styles.emptyBody}>
                  {normalizedQuery
                    ? `Nothing in this feed matches "${query.trim()}". Try a name, breed, or a word from the description.`
                    : scope === "mine"
                      ? "Post an animal above and your submission will show up here with its review status."
                      : "Be the first to help an animal find a home. Post one above and the City Vet team will review it."}
                </Text>
              </View>
            )
          }
        />
        ) : feedFilter === "report" ? (
          <MyReportsView embedded />
        ) : (
          <ResidentAdoptionsView embedded />
        )}
      </SafeAreaView>

      {notice ? (
        <Animated.View
          pointerEvents="box-none"
          style={[
            styles.noticeLayer,
            {
              bottom: insets.bottom + (showBack ? 20 : 92),
              opacity: noticeOpacity,
            },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss message"
            onPress={clearNotice}
            style={styles.notice}
          >
            <Text style={styles.noticeText}>{notice}</Text>
            <CloseIcon size={14} color="rgba(255,255,255,0.7)" />
          </Pressable>
        </Animated.View>
      ) : null}

      <ComposerSheet
        visible={composerOpen}
        post={editing}
        submitting={submitting}
        error={formError ?? submitError}
        onDismissError={() => setFormError(null)}
        onClose={() => {
          setComposerOpen(false);
          setEditing(null);
        }}
        onSubmit={handleSubmit}
        onInvalid={setFormError}
        onUploadPhoto={uploadPhoto}
      />

      <PostDetailSheet
        post={viewing}
        isOwn={Boolean(viewing && isOwn(viewing))}
        removing={Boolean(viewing && removingId === viewing.id)}
        error={submitError}
        onClose={() => setViewing(null)}
        onEdit={startEdit}
        onDelete={handleDelete}
      />
    </View>
  );
}

function FeedSkeleton() {
  return (
    <View style={styles.cardSkeleton}>
      <Skeleton height={176} borderRadius={0} />
      <View style={styles.cardSkeletonBody}>
        <Skeleton width="58%" height={16} borderRadius={7} />
        <Skeleton width="42%" height={10} borderRadius={5} />
        <Skeleton width="94%" height={10} borderRadius={5} />
        <Skeleton width="80%" height={10} borderRadius={5} />
      </View>
    </View>
  );
}

function FeedCard({
  post,
  isOwn,
  onView,
}: {
  post: CommunityPost;
  isOwn: boolean;
  onView: () => void;
}) {
  const router = useRouter();
  const photos = postPhotos(post);
  const status = postStatus(post);
  const author = post.postedBy;
  const { width } = useWindowDimensions();
  const mediaWidth = Math.max(1, Math.min(width, 560) - 44 - 2);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`View ${postTitle(post)}`}
      onPress={onView}
      style={({ pressed }) => [
        styles.card,
        pressed ? styles.cardPressed : null,
      ]}
    >
      <View style={styles.cardMedia}>
        {photos.length > 0 ? (
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            style={StyleSheet.absoluteFill}
          >
            {photos.map((photo) => (
              <Image
                key={photo}
                source={{ uri: photo }}
                style={[styles.cardMediaImage, { width: mediaWidth }]}
                resizeMode="cover"
              />
            ))}
          </ScrollView>
        ) : (
          <>
            <LinearGradient
              colors={["#2C5A46", "#123A28"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <View style={styles.mediaFallback}>
              <PawIcon size={34} color="rgba(255,255,255,0.35)" />
            </View>
          </>
        )}

        <View style={[styles.statusChip, { backgroundColor: status.background }]}>
          <View style={[styles.statusDot, { backgroundColor: status.ink }]} />
          <Text style={[styles.statusText, { color: status.ink }]}>
            {status.label}
          </Text>
        </View>

        {photos.length > 1 ? (
          <View style={styles.photoCount}>
            <Text style={styles.photoCountText}>{photos.length} photos</Text>
          </View>
        ) : null}

        <View style={styles.mediaMeta}>
          <Text style={styles.mediaCode}>{post.animalCode}</Text>
        </View>
      </View>

      <View style={styles.cardBody}>
        <Text style={styles.cardTitle}>{postTitle(post)}</Text>

        <Text style={styles.cardMeta}>
          {SPECIES_LABEL[post.species]}, {BREED_LABEL[post.breedType] ?? post.breedType},{" "}
          {SEX_LABEL[post.sex] ?? post.sex}, {ageLabel(post.estimatedAgeMonths)}
        </Text>

        {post.description ? (
          <Text style={styles.cardDescription} numberOfLines={3}>
            {post.description}
          </Text>
        ) : null}

        {post.colorMarkings || post.size ? (
          <View style={styles.tags}>
            {post.size ? (
              <Text style={styles.tag}>{SIZE_LABEL[post.size] ?? post.size}</Text>
            ) : null}
            {post.colorMarkings ? (
              <Text style={styles.tag} numberOfLines={1}>
                {post.colorMarkings}
              </Text>
            ) : null}
          </View>
        ) : null}

        <View style={styles.cardFooter}>
          {isOwn ? (
            <View style={styles.ownBadge}>
              <Text style={styles.ownBadgeText}>Your post - tap to manage</Text>
            </View>
          ) : null}
          {author ? (
            <UserAvatar uri={author.profilePhotoUrl} size={24} />
          ) : null}
          <Text style={styles.cardAuthor} numberOfLines={1}>
            Posted by {isOwn ? "you" : postAuthor(post.postedBy)}
          </Text>
          <Text style={styles.cardDate}>{formatDate(post.createdAt)}</Text>
        </View>

        {isOwn && post.listingStatus !== "published" ? (
          <Text style={styles.ownNote}>{ownPostNote(post)}</Text>
        ) : null}

        {!isOwn && author ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Message ${postAuthor(author)}`}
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
              styles.messageButton,
              pressed && styles.pressed,
            ]}
          >
            <ChatIcon size={15} color={Brand.forest} />
            <Text style={styles.messageButtonText}>Message about this pet</Text>
          </Pressable>
        ) : null}
      </View>
    </Pressable>
  );
}

function ownPostNote(post: CommunityPost): string {
  if (post.listingStatus === "rejected") {
    return "This post was not approved and is only visible to you.";
  }
  if (post.listingStatus === "archived") {
    return "This post is archived and is no longer shown to others.";
  }
  return "Only you can see this until the City Vet team approves it.";
}

type FormErrors = Partial<
  Record<"name" | "breedType" | "age" | "description", string>
>;

/** Turns an existing post back into the composer's editable fields. */
function formFromPost(post: CommunityPost): PostForm {
  return {
    name: post.name ?? "",
    species: post.species === "cat" ? "cat" : "dog",
    breedType: post.breedType
      ? (BREED_LABEL[post.breedType] ?? post.breedType)
      : "",
    sex: (post.sex as CommunitySex) ?? "unknown",
    age:
      typeof post.estimatedAgeMonths === "number"
        ? String(post.estimatedAgeMonths)
        : "",
    size: (post.size as CommunitySize) ?? "medium",
    colorMarkings: post.colorMarkings ?? "",
    temperament: post.temperament ?? "",
    description: post.description ?? "",
    photoUrls: postPhotos(post),
  };
}

function ComposerSheet({
  visible,
  post,
  submitting,
  error,
  onClose,
  onSubmit,
  onInvalid,
  onDismissError,
  onUploadPhoto,
}: {
  visible: boolean;
  post?: CommunityPost | null;
  submitting: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (input: NewCommunityPost) => Promise<boolean>;
  onInvalid: (message: string) => void;
  onDismissError: () => void;
  onUploadPhoto: (photo: CommunityPhotoUpload) => Promise<string>;
}) {
  const [form, setForm] = useState<PostForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<FormErrors>({});
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  // Refill the sheet when it opens, either blank or with the post being edited.
  const editingId = post?.id;
  useEffect(() => {
    if (!visible) return;
    setForm(post ? formFromPost(post) : EMPTY_FORM);
    setErrors({});
    setPhotoError(null);
    // Only re-seed when a different post is opened, not on every feed sync.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, editingId]);

  const remaining = MAX_COMMUNITY_PHOTOS - form.photoUrls.length;

  const update = <K extends keyof PostForm,>(key: K, value: PostForm[K]) => {
    onDismissError();
    if (
      key === "name" ||
      key === "breedType" ||
      key === "age" ||
      key === "description"
    ) {
      const errorKey = key as "name" | "breedType" | "age" | "description";
      setErrors((current) => {
        if (!current[errorKey]) return current;
        const next = { ...current };
        delete next[errorKey];
        return next;
      });
    }
    setForm((current) => ({ ...current, [key]: value }));
  };

  const close = () => {
    if (submitting || uploading) return;
    onClose();
  };

  const removePhoto = (index: number) => {
    onDismissError();
    setPhotoError(null);
    setForm((current) => ({
      ...current,
      photoUrls: current.photoUrls.filter((_, itemIndex) => itemIndex !== index),
    }));
  };

  const handlePickPhotos = async () => {
    if (remaining <= 0 || uploading) return;

    onDismissError();
    setPhotoError(null);

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setPhotoError("Allow photo access in your device settings to add photos.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      quality: 0.8,
    });

    if (result.canceled) return;

    setUploading(true);
    try {
      for (const asset of result.assets.slice(0, remaining)) {
        const url = await onUploadPhoto({
          uri: asset.uri,
          fileName: asset.fileName,
          mimeType: asset.mimeType,
        });
        setForm((current) =>
          current.photoUrls.length >= MAX_COMMUNITY_PHOTOS ||
          current.photoUrls.includes(url)
            ? current
            : { ...current, photoUrls: [...current.photoUrls, url] },
        );
      }
    } catch (cause) {
      setPhotoError(
        cause instanceof Error
          ? cause.message
          : "We couldn't upload that photo. Please try again.",
      );
    } finally {
      setUploading(false);
    }
  };

  const handleFormSubmit = async () => {
    const name = form.name.trim();
    const breedType = form.breedType.trim();
    const description = form.description.trim();
    const age = form.age.trim() === "" ? undefined : Number(form.age);

    const nextErrors: FormErrors = {};
    if (!name) {
      nextErrors.name = "Give the animal a name or a short nickname.";
    }
    if (!breedType) {
      nextErrors.breedType = "Choose or type a breed.";
    }
    if (description.length < 20) {
      nextErrors.description =
        "Write at least a couple of sentences so adopters know the animal.";
    }
    if (age !== undefined && (!Number.isInteger(age) || age < 0 || age > 600)) {
      nextErrors.age = "Enter whole months between 0 and 600, or leave it blank.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    if (uploading) {
      onInvalid("Please wait for your photos to finish uploading.");
      return;
    }

    const created = await onSubmit({
      name,
      species: form.species,
      breedType,
      sex: form.sex,
      estimatedAgeMonths: age,
      size: form.size,
      colorMarkings: form.colorMarkings.trim() || undefined,
      temperament: form.temperament.trim() || undefined,
      description,
      photoUrls: form.photoUrls.length > 0 ? form.photoUrls : undefined,
    });

    if (created) {
      setForm(EMPTY_FORM);
      setErrors({});
      setPhotoError(null);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={close}
    >
      <KeyboardAvoidingView
        style={styles.sheetBackdrop}
        behavior="padding"
        keyboardVerticalOffset={0}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityLabel="Close the adoption post form"
          onPress={close}
        />

        <View style={styles.sheet}>
          <View style={styles.sheetHead}>
            <View style={styles.sheetHeadText}>
              <Text style={styles.sheetEyebrow}>Community post</Text>
              <Text style={styles.sheetTitle}>
                {post ? "Edit post" : "Post an animal"}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={close}
              style={({ pressed }) => [styles.sheetClose, pressed && styles.pressed]}
            >
              <CloseIcon size={18} color={Brand.ink} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.sheetScroll}
            contentContainerStyle={styles.form}
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets
            showsVerticalScrollIndicator={false}
          >
            <FormSection
              label="Photos"
              hint={`Add up to ${MAX_COMMUNITY_PHOTOS}. The first photo becomes the cover.`}
            >
              <View style={styles.photoGrid}>
                {form.photoUrls.map((uri, index) => (
                  <View key={`${uri}-${index}`} style={styles.photoTile}>
                    <Image
                      source={{ uri }}
                      style={StyleSheet.absoluteFill}
                      resizeMode="cover"
                    />
                    {index === 0 ? (
                      <View style={styles.photoCover}>
                        <Text style={styles.photoCoverText}>Cover</Text>
                      </View>
                    ) : null}
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Remove photo ${index + 1}`}
                      hitSlop={6}
                      onPress={() => removePhoto(index)}
                      style={({ pressed }) => [
                        styles.photoRemove,
                        pressed && styles.pressed,
                      ]}
                    >
                      <CloseIcon size={12} color={Brand.ink} />
                    </Pressable>
                  </View>
                ))}

                {remaining > 0 ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Add photos"
                    disabled={uploading}
                    onPress={() => void handlePickPhotos()}
                    style={({ pressed }) => [
                      styles.photoAdd,
                      pressed && styles.pressed,
                    ]}
                  >
                    {uploading ? (
                      <ActivityIndicator color={Brand.moss} />
                    ) : (
                      <>
                        <PlusCircleIcon size={22} color={Brand.moss} />
                        <Text style={styles.photoAddText}>Add photo</Text>
                      </>
                    )}
                  </Pressable>
                ) : null}
              </View>

              <Text style={styles.photoCounter}>
                {form.photoUrls.length} of {MAX_COMMUNITY_PHOTOS} photos
              </Text>
              {photoError ? (
                <Text style={styles.fieldError}>{photoError}</Text>
              ) : null}
            </FormSection>

            <FormSection label="The basics">
              <Field label="Name" required error={errors.name}>
                <TextInput
                  value={form.name}
                  onChangeText={(value) => update("name", value)}
                  placeholder="e.g. Bantay"
                  placeholderTextColor={Brand.ink55}
                  style={[styles.input, errors.name ? styles.inputError : null]}
                  maxLength={60}
                />
              </Field>

              <SegmentedGroup
                label="Species"
                options={SPECIES_OPTIONS}
                selected={form.species}
                labelFor={(value) => SPECIES_LABEL[value]}
                onSelect={(value) => {
                  if (value === form.species) return;
                  update("species", value);
                  update("breedType", "");
                }}
              />

              <Field
                label="Breed"
                required
                error={errors.breedType}
                hint={`Type a breed or choose from the ${form.species} list.`}
              >
                <BreedCombobox
                  key={form.species}
                  value={form.breedType}
                  species={form.species}
                  hasError={Boolean(errors.breedType)}
                  onChange={(value) => update("breedType", value)}
                />
              </Field>
            </FormSection>

            <FormSection label="Details">
              <ChipGroup
                label="Sex"
                options={SEX_OPTIONS}
                selected={form.sex}
                labelFor={(value) => SEX_LABEL[value] ?? value}
                onSelect={(value) => update("sex", value)}
              />

              <Field
                label="Age"
                hint="Leave blank if you're not sure."
                error={errors.age}
              >
                <View style={styles.inputWithSuffix}>
                  <TextInput
                    value={form.age}
                    onChangeText={(value) =>
                      update("age", value.replace(/[^0-9]/g, ""))
                    }
                    placeholder="e.g. 14"
                    placeholderTextColor={Brand.ink55}
                    keyboardType="number-pad"
                    style={[
                      styles.input,
                      styles.inputFlex,
                      errors.age ? styles.inputError : null,
                    ]}
                    maxLength={3}
                  />
                  <View style={styles.inputSuffix}>
                    <Text style={styles.inputSuffixText}>months</Text>
                  </View>
                </View>
              </Field>

              <SegmentedGroup
                label="Size"
                options={SIZE_OPTIONS}
                selected={form.size}
                labelFor={(value) => SIZE_LABEL[value] ?? value}
                onSelect={(value) => update("size", value)}
              />
            </FormSection>

            <FormSection label="Story">
              <Field
                label="About this animal"
                required
                error={errors.description}
              >
                <TextInput
                  value={form.description}
                  onChangeText={(value) => update("description", value)}
                  placeholder="Where you found the animal, how it behaves, and what kind of home would suit it."
                  placeholderTextColor={Brand.ink55}
                  style={[
                    styles.input,
                    styles.textarea,
                    errors.description ? styles.inputError : null,
                  ]}
                  multiline
                  textAlignVertical="top"
                  maxLength={2000}
                />
                <Text style={styles.charCount}>
                  {form.description.length}/2000
                </Text>
              </Field>
            </FormSection>

            <FormSection label="Extra details">
              <Field label="Color and markings">
                <TextInput
                  value={form.colorMarkings}
                  onChangeText={(value) => update("colorMarkings", value)}
                  placeholder="e.g. Brown with a white chest"
                  placeholderTextColor={Brand.ink55}
                  style={styles.input}
                  maxLength={150}
                />
              </Field>

              <Field label="Temperament">
                <TextInput
                  value={form.temperament}
                  onChangeText={(value) => update("temperament", value)}
                  placeholder="e.g. Friendly, good with children"
                  placeholderTextColor={Brand.ink55}
                  style={styles.input}
                  maxLength={255}
                />
              </Field>
            </FormSection>

            {error ? <Text style={styles.formError}>{error}</Text> : null}
          </ScrollView>

          <View style={styles.sheetFooter}>
            <Text style={styles.formFootnote}>
              {post
                ? "Saving sends the post back to the City Vet team for review."
                : "Reviewed by the City Vet team before it appears publicly."}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => void handleFormSubmit()}
              disabled={submitting || uploading}
              style={({ pressed }) => [
                styles.submit,
                (submitting || uploading) && styles.submitDisabled,
                pressed && styles.pressed,
              ]}
            >
              {submitting ? (
                <ActivityIndicator color={Brand.paper} />
              ) : (
                <Text style={styles.submitText}>
                  {post ? "Save changes" : "Submit for review"}
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Read-only overlay with the full story behind a feed post. */
function PostDetailSheet({
  post,
  isOwn,
  removing,
  error,
  onClose,
  onEdit,
  onDelete,
}: {
  post: CommunityPost | null;
  isOwn: boolean;
  removing: boolean;
  error: string | null;
  onClose: () => void;
  onEdit: (post: CommunityPost) => void;
  onDelete: (post: CommunityPost) => Promise<void>;
}) {
  const photos = post ? postPhotos(post) : [];
  const status = post ? postStatus(post) : null;
  const { width } = useWindowDimensions();
  const [confirming, setConfirming] = useState(false);
  const detailId = post?.id;

  useEffect(() => {
    setConfirming(false);
  }, [detailId]);

  return (
    <Modal
      visible={Boolean(post)}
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

        <View style={[styles.sheet, styles.detailSheet]}>
          {post && status ? (
            <ScrollView
              style={styles.detailScroll}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.detailMedia}>
                {photos.length > 0 ? (
                  <ScrollView
                    horizontal
                    pagingEnabled
                    showsHorizontalScrollIndicator={false}
                    style={StyleSheet.absoluteFill}
                  >
                    {photos.map((photo) => (
                      <Image
                        key={photo}
                        source={{ uri: photo }}
                        style={[styles.detailMediaImage, { width }]}
                        resizeMode="cover"
                      />
                    ))}
                  </ScrollView>
                ) : (
                  <>
                    <LinearGradient
                      colors={["#2C5A46", "#123A28"]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={StyleSheet.absoluteFill}
                    />
                    <View style={styles.mediaFallback}>
                      <PawIcon size={40} color="rgba(255,255,255,0.35)" />
                    </View>
                  </>
                )}

                <View
                  style={[
                    styles.statusChip,
                    { backgroundColor: status.background },
                  ]}
                >
                  <View
                    style={[styles.statusDot, { backgroundColor: status.ink }]}
                  />
                  <Text style={[styles.statusText, { color: status.ink }]}>
                    {status.label}
                  </Text>
                </View>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close"
                  onPress={onClose}
                  style={({ pressed }) => [
                    styles.detailClose,
                    pressed && styles.pressed,
                  ]}
                >
                  <CloseIcon size={18} color={Brand.ink} />
                </Pressable>
              </View>

              <View style={styles.detailBody}>
                <View style={styles.detailTopRow}>
                  <Text style={styles.detailCode}>{post.animalCode}</Text>
                  <Text style={styles.detailDate}>
                    {formatDate(post.createdAt)}
                  </Text>
                </View>

                <Text style={styles.detailTitle}>{postTitle(post)}</Text>
                <Text style={styles.detailMeta}>
                  {SPECIES_LABEL[post.species]},{" "}
                  {BREED_LABEL[post.breedType] ?? post.breedType},{" "}
                  {SEX_LABEL[post.sex] ?? post.sex},{" "}
                  {ageLabel(post.estimatedAgeMonths)}
                </Text>

                {post.size || post.colorMarkings ? (
                  <View style={styles.detailChips}>
                    {post.size ? (
                      <Text style={styles.detailTag}>
                        {SIZE_LABEL[post.size] ?? post.size}
                      </Text>
                    ) : null}
                    {post.colorMarkings ? (
                      <Text style={styles.detailTag}>{post.colorMarkings}</Text>
                    ) : null}
                  </View>
                ) : null}

                <View style={styles.detailDivider} />

                <Text style={styles.detailSectionLabel}>About this animal</Text>
                <Text style={styles.detailDescription}>
                  {post.description || "No description was added for this post."}
                </Text>

                {post.temperament ? (
                  <>
                    <Text style={styles.detailSectionLabel}>Temperament</Text>
                    <Text style={styles.detailDescription}>
                      {post.temperament}
                    </Text>
                  </>
                ) : null}

                <View style={styles.detailAuthorRow}>
                  <UserAvatar uri={post.postedBy?.profilePhotoUrl} size={28} />
                  <Text style={styles.detailAuthor} numberOfLines={1}>
                    Posted by {postAuthor(post.postedBy)}
                  </Text>
                </View>

                {isOwn ? (
                  <View style={styles.detailActions}>
                    {confirming ? (
                      <>
                        <View style={styles.warningPanel}>
                          <Text style={styles.warningTitle}>
                            Delete this post?
                          </Text>
                          <Text style={styles.warningBody}>
                            It will be removed from the feed and the City Vet
                            review queue. This cannot be undone.
                          </Text>
                        </View>
                        {error ? (
                          <Text style={styles.manageError}>{error}</Text>
                        ) : null}
                        <View style={styles.manageRow}>
                          <Pressable
                            accessibilityRole="button"
                            disabled={removing}
                            onPress={() => setConfirming(false)}
                            style={({ pressed }) => [
                              styles.manageCancelButton,
                              pressed && styles.pressed,
                            ]}
                          >
                            <Text style={styles.manageCancelButtonText}>
                              Keep post
                            </Text>
                          </Pressable>
                          <Pressable
                            accessibilityRole="button"
                            disabled={removing}
                            onPress={() => void onDelete(post)}
                            style={({ pressed }) => [
                              styles.manageDeleteButton,
                              removing && styles.submitDisabled,
                              pressed && styles.pressed,
                            ]}
                          >
                            {removing ? (
                              <ActivityIndicator color={Brand.paper} />
                            ) : (
                              <Text style={styles.manageDeleteText}>
                                Delete post
                              </Text>
                            )}
                          </Pressable>
                        </View>
                      </>
                    ) : (
                      <>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => onEdit(post)}
                          style={({ pressed }) => [
                            styles.actionRow,
                            pressed && styles.pressed,
                          ]}
                        >
                          <View style={styles.actionIcon}>
                            <PencilIcon size={18} color={Brand.forest} />
                          </View>
                          <View style={styles.actionTextWrap}>
                            <Text style={styles.actionTitle}>Edit post</Text>
                            <Text style={styles.actionHint}>
                              Update the details. Changes go back to review.
                            </Text>
                          </View>
                          <View style={styles.actionChevron}>
                            <ChevronLeftIcon size={16} color={Brand.ink55} />
                          </View>
                        </Pressable>

                        <Pressable
                          accessibilityRole="button"
                          onPress={() => setConfirming(true)}
                          style={({ pressed }) => [
                            styles.actionRow,
                            pressed && styles.pressed,
                          ]}
                        >
                          <View
                            style={[styles.actionIcon, styles.actionIconDanger]}
                          >
                            <CloseIcon size={18} color={Brand.clay} />
                          </View>
                          <View style={styles.actionTextWrap}>
                            <Text
                              style={[
                                styles.actionTitle,
                                styles.actionTitleDanger,
                              ]}
                            >
                              Delete post
                            </Text>
                            <Text style={styles.actionHint}>
                              Remove it from your feed and the review queue.
                            </Text>
                          </View>
                          <View style={styles.actionChevron}>
                            <ChevronLeftIcon size={16} color={Brand.ink55} />
                          </View>
                        </Pressable>
                      </>
                    )}
                  </View>
                ) : null}
              </View>
            </ScrollView>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

function FormSection({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.formSection}>
      <View style={styles.formSectionHeading}>
        <Text style={styles.formSectionLabel}>{label}</Text>
        {hint ? <Text style={styles.formSectionHint}>{hint}</Text> : null}
      </View>
      <View style={styles.formSectionBody}>{children}</View>
    </View>
  );
}

function SegmentedGroup<T extends string>({
  label,
  options,
  selected,
  labelFor,
  onSelect,
}: {
  label: string;
  options: readonly T[];
  selected: T;
  labelFor: (value: T) => string;
  onSelect: (value: T) => void;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.segmented}>
        {options.map((option) => {
          const active = option === selected;
          return (
            <Pressable
              key={option}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => onSelect(option)}
              style={({ pressed }) => [
                styles.segment,
                active && styles.segmentActive,
                pressed && styles.pressed,
              ]}
            >
              <Text
                style={[styles.segmentText, active && styles.segmentTextActive]}
                numberOfLines={1}
              >
                {labelFor(option)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function ChipGroup<T extends string>({
  label,
  options,
  selected,
  labelFor,
  onSelect,
}: {
  label: string;
  options: readonly T[];
  selected: T;
  labelFor: (value: T) => string;
  onSelect: (value: T) => void;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.chips}>
        {options.map((option) => {
          const active = option === selected;
          return (
            <Pressable
              key={option}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => onSelect(option)}
              style={({ pressed }) => [
                styles.chip,
                active && styles.chipActive,
                pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {labelFor(option)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function Field({
  label,
  hint,
  error,
  required,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>
        {label}
        {required ? <Text style={styles.required}> *</Text> : null}
      </Text>
      {children}
      {hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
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
  postButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 999,
    backgroundColor: Brand.forest,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  postButtonText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: Brand.paper,
  },
  feedTabs: {
    width: "100%",
    flexDirection: "row",
    gap: 8,
    paddingTop: 2,
    paddingBottom: 8,
  },
  feedTab: {
    flexDirection: "row",
    alignItems: "center",
    height: 34,
    paddingHorizontal: 15,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
  },
  feedTabActive: {
    borderColor: Brand.forest,
    backgroundColor: Brand.forest,
  },
  feedTabText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: Brand.ink70,
  },
  feedTabTextActive: {
    color: Brand.paper,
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
  searchBar: {
    marginTop: 2,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    paddingHorizontal: 14,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 0,
    fontFamily: FontFamily.sans,
    fontSize: 13,
    color: Brand.ink,
  },
  scopeRow: {
    marginTop: 14,
    marginBottom: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  scopePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 32,
    paddingHorizontal: 13,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
  },
  scopePillActive: {
    borderColor: Brand.forest,
    backgroundColor: Brand.forest,
  },
  scopeText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: Brand.ink70,
  },
  scopeTextActive: {
    color: Brand.paper,
  },
  scopeCount: {
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(16,36,26,0.07)",
  },
  scopeCountActive: {
    backgroundColor: "rgba(255,255,255,0.18)",
  },
  scopeCountText: {
    fontFamily: FontFamily.medium,
    fontSize: 9.5,
    color: Brand.ink70,
  },
  scopeCountTextActive: {
    color: Brand.paper,
  },
  errorCard: {
    marginTop: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(180,70,47,0.3)",
    backgroundColor: "rgba(180,70,47,0.07)",
    padding: 14,
    gap: 10,
  },
  errorText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    lineHeight: 17,
    color: "#B4462F",
  },
  retry: {
    alignSelf: "flex-start",
    height: 30,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(180,70,47,0.4)",
    alignItems: "center",
    justifyContent: "center",
  },
  retryText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: "#B4462F",
  },
  feed: {
    marginTop: 16,
    gap: 14,
  },
  cardGap: {
    height: 14,
  },
  card: {
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    overflow: "hidden",
  },
  cardPressed: {
    opacity: 0.94,
  },
  cardSkeleton: {
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    overflow: "hidden",
  },
  cardSkeletonBody: {
    padding: 14,
    gap: 8,
  },
  cardMedia: {
    height: 176,
    backgroundColor: Brand.forest,
    justifyContent: "flex-start",
  },
  cardMediaImage: {
    height: 176,
  },
  photoCount: {
    position: "absolute",
    top: 12,
    right: 12,
    height: 24,
    paddingHorizontal: 9,
    borderRadius: 999,
    backgroundColor: "rgba(8,20,14,0.55)",
    alignItems: "center",
    justifyContent: "center",
  },
  photoCountText: {
    fontFamily: FontFamily.medium,
    fontSize: 9,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: "rgba(255,255,255,0.9)",
  },
  mediaFallback: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  statusChip: {
    position: "absolute",
    top: 12,
    left: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    height: 24,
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
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  mediaMeta: {
    position: "absolute",
    left: 14,
    bottom: 12,
  },
  mediaCode: {
    fontFamily: FontFamily.medium,
    fontSize: 9,
    letterSpacing: 1,
    textTransform: "uppercase",
    color: "rgba(255,255,255,0.76)",
  },
  cardBody: {
    padding: 14,
  },
  cardTitle: {
    fontFamily: FontFamily.display,
    fontSize: 25,
    lineHeight: 27,
    letterSpacing: -0.5,
    color: Brand.ink,
  },
  cardMeta: {
    marginTop: 4,
    fontFamily: FontFamily.medium,
    fontSize: 9.5,
    letterSpacing: 0.7,
    textTransform: "uppercase",
    color: Brand.ink55,
  },
  cardDescription: {
    marginTop: 9,
    fontFamily: FontFamily.sans,
    fontSize: 12.5,
    lineHeight: 19,
    color: Brand.ink70,
  },
  tags: {
    marginTop: 10,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  tag: {
    maxWidth: "100%",
    borderRadius: 999,
    backgroundColor: "rgba(16,36,26,0.05)",
    paddingVertical: 4,
    paddingHorizontal: 9,
    fontFamily: FontFamily.medium,
    fontSize: 9,
    letterSpacing: 0.5,
    color: Brand.ink55,
  },
  cardFooter: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Brand.line,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  cardAuthor: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 10.5,
    color: Brand.ink70,
  },
  cardDate: {
    fontFamily: FontFamily.medium,
    fontSize: 10,
    color: Brand.ink55,
  },
  ownBadge: {
    height: 20,
    paddingHorizontal: 8,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(47,143,99,0.12)",
  },
  ownBadgeText: {
    fontFamily: FontFamily.medium,
    fontSize: 8.5,
    letterSpacing: 0.5,
    textTransform: "uppercase",
    color: Brand.moss,
  },
  ownNote: {
    marginTop: 8,
    fontFamily: FontFamily.sans,
    fontSize: 11,
    lineHeight: 16,
    color: Brand.ink55,
  },
  messageButton: {
    marginTop: 12,
    height: 40,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: "rgba(16,36,26,0.14)",
    backgroundColor: "rgba(47,143,99,0.08)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  messageButtonText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: Brand.forest,
  },
  emptyCard: {
    marginTop: 16,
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
  sheetHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: Brand.line,
  },
  sheetHeadText: {
    flex: 1,
  },
  sheetEyebrow: {
    fontFamily: FontFamily.medium,
    fontSize: 9,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: Brand.moss,
  },
  sheetTitle: {
    marginTop: 3,
    fontFamily: FontFamily.display,
    fontSize: 26,
    lineHeight: 28,
    letterSpacing: -0.6,
    color: Brand.ink,
  },
  sheetClose: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper2,
    alignItems: "center",
    justifyContent: "center",
  },
  sheetScroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  form: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 26,
    gap: 22,
  },
  formSection: {
    gap: 12,
  },
  formSectionHeading: {
    gap: 3,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: Brand.line,
  },
  formSectionLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    letterSpacing: 0.2,
    color: Brand.ink,
  },
  formSectionHint: {
    fontFamily: FontFamily.sans,
    fontSize: 11,
    lineHeight: 15,
    color: Brand.ink55,
  },
  formSectionBody: {
    gap: 14,
  },
  photoGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  photoTile: {
    width: "30%",
    aspectRatio: 1,
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: Brand.sand,
    borderWidth: 1,
    borderColor: Brand.line,
  },
  photoCover: {
    position: "absolute",
    left: 6,
    bottom: 6,
    borderRadius: 999,
    backgroundColor: "rgba(8,20,14,0.62)",
    paddingVertical: 2,
    paddingHorizontal: 7,
  },
  photoCoverText: {
    fontFamily: FontFamily.medium,
    fontSize: 8,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: Brand.paper,
  },
  photoRemove: {
    position: "absolute",
    top: 5,
    right: 5,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "rgba(255,255,255,0.94)",
    alignItems: "center",
    justifyContent: "center",
  },
  photoAdd: {
    width: "30%",
    aspectRatio: 1,
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "rgba(31,122,77,0.4)",
    backgroundColor: "rgba(47,143,99,0.06)",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
  photoAddText: {
    fontFamily: FontFamily.medium,
    fontSize: 9.5,
    color: Brand.moss,
  },
  photoCounter: {
    fontFamily: FontFamily.medium,
    fontSize: 9.5,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: Brand.ink55,
  },
  field: {
    gap: 7,
  },
  fieldLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 9,
    letterSpacing: 1,
    textTransform: "uppercase",
    color: Brand.ink55,
  },
  required: {
    color: "#B4462F",
  },
  fieldHint: {
    fontFamily: FontFamily.sans,
    fontSize: 10.5,
    lineHeight: 15,
    color: Brand.ink55,
  },
  fieldError: {
    fontFamily: FontFamily.medium,
    fontSize: 10.5,
    lineHeight: 15,
    color: "#B4462F",
  },
  input: {
    minHeight: 46,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: FontFamily.sans,
    fontSize: 13.5,
    color: Brand.ink,
  },
  inputError: {
    borderColor: "rgba(180,70,47,0.55)",
    backgroundColor: "rgba(180,70,47,0.04)",
  },

  inputFlex: {
    flex: 1,
    borderTopRightRadius: 0,
    borderBottomRightRadius: 0,
  },
  inputWithSuffix: {
    flexDirection: "row",
    alignItems: "stretch",
  },
  inputSuffix: {
    borderWidth: 1,
    borderLeftWidth: 0,
    borderColor: Brand.line,
    borderTopRightRadius: 13,
    borderBottomRightRadius: 13,
    backgroundColor: Brand.paper2,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  inputSuffixText: {
    fontFamily: FontFamily.medium,
    fontSize: 10.5,
    letterSpacing: 0.4,
    color: Brand.ink55,
  },
  charCount: {
    alignSelf: "flex-end",
    fontFamily: FontFamily.medium,
    fontSize: 9.5,
    color: Brand.ink55,
  },
  textarea: {
    minHeight: 128,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
  },
  chip: {
    height: 34,
    paddingHorizontal: 13,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    alignItems: "center",
    justifyContent: "center",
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
  segmented: {
    flexDirection: "row",
    gap: 6,
    padding: 4,
    borderRadius: 14,
    backgroundColor: "rgba(16,36,26,0.05)",
  },
  segment: {
    flex: 1,
    minHeight: 38,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  segmentActive: {
    backgroundColor: Brand.paper,
    shadowColor: "#10231A",
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  segmentText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: Brand.ink55,
  },
  segmentTextActive: {
    color: Brand.ink,
  },
  formError: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
    lineHeight: 16,
    color: "#B4462F",
  },
  sheetFooter: {
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 24,
    borderTopWidth: 1,
    borderTopColor: Brand.line,
    backgroundColor: Brand.paper,
  },
  submit: {
    height: 50,
    borderRadius: 999,
    backgroundColor: Brand.forest,
    alignItems: "center",
    justifyContent: "center",
  },
  submitDisabled: {
    opacity: 0.7,
  },
  submitText: {
    fontFamily: FontFamily.medium,
    fontSize: 13.5,
    color: Brand.paper,
  },
  formFootnote: {
    fontFamily: FontFamily.sans,
    fontSize: 10.5,
    lineHeight: 15,
    textAlign: "center",
    color: Brand.ink55,
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    borderRadius: 16,
    backgroundColor: Brand.paper2,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  actionIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Brand.paper,
  },
  actionIconDanger: {
    backgroundColor: "rgba(197,86,63,0.12)",
  },
  actionTextWrap: {
    flex: 1,
  },
  actionTitle: {
    fontFamily: FontFamily.medium,
    fontSize: 13.5,
    color: Brand.ink,
  },
  actionTitleDanger: {
    color: Brand.clay,
  },
  actionHint: {
    marginTop: 2,
    fontFamily: FontFamily.sans,
    fontSize: 11,
    lineHeight: 15,
    color: Brand.ink55,
  },
  actionChevron: {
    transform: [{ rotate: "180deg" }],
  },
  manageError: {
    marginTop: 10,
    fontFamily: FontFamily.sans,
    fontSize: 11.5,
    color: Brand.clay,
  },
  manageRow: {
    marginTop: 14,
    flexDirection: "row",
    gap: 10,
  },
  manageCancelButton: {
    flex: 1,
    height: 46,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Brand.line,
  },
  manageCancelButtonText: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    color: Brand.ink,
  },
  manageDeleteButton: {
    flex: 1,
    height: 46,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Brand.clay,
  },
  manageDeleteText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: Brand.paper,
  },
  warningPanel: {
    marginTop: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(197,86,63,0.18)",
    backgroundColor: "rgba(197,86,63,0.08)",
    padding: 16,
  },
  warningTitle: {
    fontFamily: FontFamily.medium,
    fontSize: 13.5,
    color: Brand.clay,
  },
  warningBody: {
    marginTop: 4,
    fontFamily: FontFamily.sans,
    fontSize: 12,
    lineHeight: 17,
    color: Brand.ink70,
  },
  detailSheet: {
    maxHeight: "90%",
  },
  detailScroll: {
    flexGrow: 0,
  },
  detailMedia: {
    height: 230,
    backgroundColor: Brand.forest,
  },
  detailMediaImage: {
    height: 230,
  },
  detailClose: {
    position: "absolute",
    top: 12,
    right: 12,
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.9)",
  },
  detailBody: {
    padding: 20,
    paddingBottom: 30,
  },
  detailTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  detailCode: {
    fontFamily: FontFamily.medium,
    fontSize: 10,
    letterSpacing: 0.7,
    color: Brand.ink55,
  },
  detailDate: {
    fontFamily: FontFamily.sans,
    fontSize: 11,
    color: Brand.ink55,
  },
  detailTitle: {
    marginTop: 6,
    fontFamily: FontFamily.display,
    fontSize: 24,
    lineHeight: 28,
    letterSpacing: -0.5,
    color: Brand.ink,
  },
  detailMeta: {
    marginTop: 6,
    fontFamily: FontFamily.medium,
    fontSize: 11,
    lineHeight: 16,
    color: Brand.ink55,
  },
  detailChips: {
    marginTop: 12,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  detailTag: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper2,
    paddingHorizontal: 10,
    paddingVertical: 4,
    fontFamily: FontFamily.sans,
    fontSize: 10.5,
    color: Brand.ink70,
  },
  detailDivider: {
    height: 1,
    marginVertical: 16,
    backgroundColor: Brand.line,
  },
  detailSectionLabel: {
    marginTop: 4,
    marginBottom: 6,
    fontFamily: FontFamily.medium,
    fontSize: 9.5,
    letterSpacing: 1.1,
    textTransform: "uppercase",
    color: Brand.moss,
  },
  detailDescription: {
    fontFamily: FontFamily.sans,
    fontSize: 13,
    lineHeight: 21,
    color: Brand.ink70,
  },
  detailAuthorRow: {
    marginTop: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: Brand.line,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  detailAuthor: {
    flex: 1,
    fontFamily: FontFamily.sans,
    fontSize: 12,
    color: Brand.ink55,
  },
  detailActions: {
    marginTop: 20,
    gap: 6,
  },
});
