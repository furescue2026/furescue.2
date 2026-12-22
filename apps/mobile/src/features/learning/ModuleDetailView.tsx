import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  Image,
  Linking,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";

import { BackButton } from "@/components/back-button";
import {
  BookIcon,
  CheckIcon,
  CloseIcon,
  DocumentIcon,
  PlayIcon,
} from "@/components/icons";
import { Skeleton } from "@/components/skeleton";
import { Brand, FontFamily } from "@/constants/theme";
import type { LearningLesson } from "@/domain/learning";

import {
  CATEGORY_LABEL,
  CONTENT_LABEL,
  formatMinutes,
  lessonMeta,
} from "./presentation";
import { useModuleDetailViewModel } from "./useModuleDetailViewModel";

/** One published course with every lesson's full content. */
export function ModuleDetailView({ id }: { id: number }) {
  const router = useRouter();
  const [pdfLesson, setPdfLesson] = useState<LearningLesson | null>(null);
  const {
    module,
    completedIds,
    moduleCompleted,
    savingProgress,
    progressError,
    markLessonComplete,
    markModuleComplete,
    loading,
    refreshing,
    refresh,
    error,
    reload,
  } = useModuleDetailViewModel(id);

  const completedCount = completedIds.size;
  const lessonCount = module?.lessons.length ?? 0;
  const percent =
    lessonCount > 0 ? Math.round((completedCount / lessonCount) * 100) : 0;

  return (
    <View style={styles.root}>
      <SafeAreaView style={styles.flex} edges={["top"]}>
        <View style={styles.header}>
          <BackButton onPress={() => router.back()} />
          <View style={styles.headerText}>
            <Text style={styles.headerTitle}>Course</Text>
            <Text style={styles.headerSubtitle}>
              {module ? CATEGORY_LABEL[module.category] : "City Vet learning"}
            </Text>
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
          {loading && !module ? <DetailSkeleton /> : null}

          {error && !module ? (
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

          {module ? (
            <>
              <View style={styles.cover}>
                {module.coverImageUrl ? (
                  <Image
                    source={{ uri: module.coverImageUrl }}
                    style={styles.coverImage}
                  />
                ) : (
                  <LinearGradient
                    colors={["rgba(15,58,36,0.96)", "rgba(31,122,77,0.82)"]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.coverFallback}
                  >
                    <BookIcon size={44} color="rgba(255,255,255,0.85)" />
                  </LinearGradient>
                )}
              </View>

              <Text style={styles.eyebrow}>
                {CATEGORY_LABEL[module.category]}
              </Text>
              <Text style={styles.title}>{module.title}</Text>
              <Text style={styles.meta}>
                {lessonMeta(module.lessonCount, module.totalMinutes)}
              </Text>
              {module.description ? (
                <Text style={styles.description}>{module.description}</Text>
              ) : null}

              <View style={styles.progressCard}>
                <View style={styles.progressHead}>
                  <Text style={styles.progressLabel}>
                    {completedCount} of {lessonCount} lessons completed
                  </Text>
                  <Text style={styles.progressPercent}>{percent}%</Text>
                </View>
                <View style={styles.progressTrack}>
                  <View
                    style={[styles.progressFill, { width: `${percent}%` }]}
                  />
                </View>
                {progressError ? (
                  <Text style={styles.progressError}>{progressError}</Text>
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    moduleCompleted
                      ? "Module completed"
                      : "Mark module as complete"
                  }
                  disabled={moduleCompleted || savingProgress}
                  onPress={() => void markModuleComplete()}
                  style={({ pressed }) => [
                    styles.completeButton,
                    moduleCompleted && styles.completeButtonDone,
                    pressed && styles.pressed,
                  ]}
                >
                  {moduleCompleted ? (
                    <CheckIcon size={16} color={Brand.forest} />
                  ) : null}
                  <Text
                    style={[
                      styles.completeButtonText,
                      moduleCompleted && styles.completeButtonTextDone,
                    ]}
                  >
                    {moduleCompleted
                      ? "Module completed"
                      : savingProgress
                        ? "Saving…"
                        : "Mark as complete"}
                  </Text>
                </Pressable>
              </View>

              <View style={styles.divider} />

              <Text style={styles.sectionTitle}>Lessons</Text>
              <View style={styles.lessons}>
                {module.lessons.map((lesson, index) => (
                  <LessonCard
                    key={lesson.id}
                    index={index + 1}
                    lesson={lesson}
                    completed={completedIds.has(lesson.id)}
                    onComplete={() => void markLessonComplete(lesson.id)}
                    onOpenPdf={() => setPdfLesson(lesson)}
                  />
                ))}
              </View>
            </>
          ) : null}
        </ScrollView>
      </SafeAreaView>

      <Modal
        visible={pdfLesson !== null}
        animationType="slide"
        onRequestClose={() => setPdfLesson(null)}
      >
        <SafeAreaView style={styles.pdfRoot} edges={["top", "bottom"]}>
          <View style={styles.pdfHeader}>
            <Text style={styles.pdfTitle} numberOfLines={1}>
              {pdfLesson?.title ?? "PDF"}
            </Text>
            {pdfLesson?.mediaUrl ? (
              <Pressable
                accessibilityRole="link"
                onPress={() => void Linking.openURL(pdfLesson.mediaUrl!)}
                style={({ pressed }) => [pressed && styles.pressed]}
              >
                <Text style={styles.pdfBrowser}>Open in browser</Text>
              </Pressable>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close PDF"
              onPress={() => setPdfLesson(null)}
              style={({ pressed }) => [
                styles.pdfClose,
                pressed && styles.pressed,
              ]}
            >
              <CloseIcon size={18} color={Brand.ink} />
            </Pressable>
          </View>
          {pdfLesson?.mediaUrl ? (
            <WebView
              source={{
                uri: `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(pdfLesson.mediaUrl)}`,
              }}
              style={styles.pdfWeb}
              startInLoadingState
            />
          ) : null}
        </SafeAreaView>
      </Modal>
    </View>
  );
}

function LessonCard({
  index,
  lesson,
  completed,
  onComplete,
  onOpenPdf,
}: {
  index: number;
  lesson: LearningLesson;
  completed: boolean;
  onComplete: () => void;
  onOpenPdf: () => void;
}) {
  const openMedia = () => {
    if (!lesson.mediaUrl) return;
    if (lesson.contentType === "pdf") {
      onOpenPdf();
      return;
    }
    void Linking.openURL(lesson.mediaUrl);
  };

  return (
    <View style={styles.lessonCard}>
      <View style={styles.lessonHead}>
        <View
          style={[
            styles.lessonIndex,
            completed && styles.lessonIndexDone,
          ]}
        >
          {completed ? (
            <CheckIcon size={14} color={Brand.forest} />
          ) : (
            <Text style={styles.lessonIndexText}>{index}</Text>
          )}
        </View>
        <View style={styles.lessonHeadText}>
          <Text style={styles.lessonTitle}>{lesson.title}</Text>
          <Text style={styles.lessonMeta}>
            {CONTENT_LABEL[lesson.contentType]}
            {lesson.durationMinutes
              ? ` · ${formatMinutes(lesson.durationMinutes)}`
              : ""}
          </Text>
        </View>
      </View>

      {lesson.contentBody ? (
        <Text style={styles.lessonBody}>{lesson.contentBody}</Text>
      ) : null}

      {lesson.contentType === "image" && lesson.mediaUrl ? (
        <Image
          source={{ uri: lesson.mediaUrl }}
          style={styles.lessonImage}
          resizeMode="contain"
        />
      ) : null}

      {(lesson.contentType === "video" ||
        lesson.contentType === "pdf") &&
      lesson.mediaUrl ? (
        <Pressable
          accessibilityRole="button"
          onPress={openMedia}
          style={({ pressed }) => [
            styles.mediaLink,
            pressed && styles.pressed,
          ]}
        >
          {lesson.contentType === "video" ? (
            <PlayIcon size={18} color={Brand.forest} />
          ) : (
            <DocumentIcon size={18} color={Brand.forest} />
          )}
          <Text style={styles.mediaLinkText}>
            {lesson.contentType === "video" ? "Watch video" : "View PDF"}
          </Text>
        </Pressable>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          completed ? `${lesson.title} completed` : `Mark ${lesson.title} complete`
        }
        disabled={completed}
        onPress={onComplete}
        style={({ pressed }) => [
          styles.lessonComplete,
          completed && styles.lessonCompleteDone,
          pressed && styles.pressed,
        ]}
      >
        {completed ? <CheckIcon size={14} color={Brand.forest} /> : null}
        <Text
          style={[
            styles.lessonCompleteText,
            completed && styles.lessonCompleteTextDone,
          ]}
        >
          {completed ? "Completed" : "Mark as complete"}
        </Text>
      </Pressable>
    </View>
  );
}

function DetailSkeleton() {
  return (
    <View style={styles.skeletonWrap}>
      <Skeleton width="100%" height={188} borderRadius={24} />
      <Skeleton width="38%" height={10} borderRadius={5} />
      <Skeleton width="80%" height={28} borderRadius={9} />
      <Skeleton width="46%" height={11} borderRadius={5} />
      <Skeleton width="100%" height={72} borderRadius={14} />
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
  headerSubtitle: {
    marginTop: 1,
    fontFamily: FontFamily.medium,
    fontSize: 9.5,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: Brand.ink55,
  },
  content: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    paddingHorizontal: 22,
    paddingTop: 6,
    paddingBottom: 130,
  },
  cover: {
    height: 190,
    borderRadius: 24,
    overflow: "hidden",
    backgroundColor: Brand.sand,
    marginBottom: 18,
  },
  coverImage: { width: "100%", height: "100%" },
  coverFallback: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  eyebrow: {
    fontFamily: FontFamily.medium,
    fontSize: 9.5,
    letterSpacing: 1.4,
    textTransform: "uppercase",
    color: Brand.clay,
  },
  title: {
    marginTop: 6,
    fontFamily: FontFamily.display,
    fontSize: 32,
    lineHeight: 35,
    letterSpacing: -0.7,
    color: Brand.ink,
  },
  meta: {
    marginTop: 7,
    fontFamily: FontFamily.medium,
    fontSize: 10.5,
    color: Brand.ink55,
  },
  description: {
    marginTop: 12,
    fontFamily: FontFamily.sans,
    fontSize: 13.5,
    lineHeight: 21,
    color: Brand.ink70,
  },
  divider: {
    height: 1,
    backgroundColor: Brand.line,
    marginVertical: 20,
  },
  sectionTitle: {
    fontFamily: FontFamily.medium,
    fontSize: 10,
    letterSpacing: 1.3,
    textTransform: "uppercase",
    color: Brand.ink55,
    marginBottom: 12,
  },
  lessons: { gap: 14 },
  lessonCard: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    padding: 15,
    gap: 11,
  },
  lessonHead: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  lessonIndex: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "rgba(31,122,77,0.10)",
    alignItems: "center",
    justifyContent: "center",
  },
  lessonIndexText: {
    fontFamily: FontFamily.semibold,
    fontSize: 11,
    color: Brand.forest,
  },
  lessonHeadText: { flex: 1, paddingTop: 1 },
  lessonTitle: {
    fontFamily: FontFamily.medium,
    fontSize: 14.5,
    lineHeight: 20,
    color: Brand.ink,
  },
  lessonMeta: {
    marginTop: 2,
    fontFamily: FontFamily.medium,
    fontSize: 9.5,
    letterSpacing: 0.4,
    textTransform: "uppercase",
    color: Brand.ink55,
  },
  lessonBody: {
    fontFamily: FontFamily.sans,
    fontSize: 12.5,
    lineHeight: 20,
    color: Brand.ink70,
  },
  lessonImage: {
    width: "100%",
    height: 240,
    borderRadius: 14,
    backgroundColor: Brand.sand,
  },
  mediaLink: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: "rgba(31,122,77,0.10)",
  },
  mediaLinkText: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
    color: Brand.forest,
  },
  skeletonWrap: { gap: 12 },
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
  retryText: { fontFamily: FontFamily.medium, fontSize: 11.5, color: Brand.forest },
  progressCard: {
    marginTop: 18,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    padding: 15,
    gap: 10,
  },
  progressHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  progressLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
    color: Brand.ink70,
  },
  progressPercent: {
    fontFamily: FontFamily.semibold,
    fontSize: 11.5,
    color: Brand.moss,
  },
  progressTrack: {
    height: 6,
    borderRadius: 999,
    backgroundColor: "rgba(16,36,26,0.08)",
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: Brand.moss,
  },
  progressError: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    lineHeight: 16,
    color: "#B4462F",
  },
  completeButton: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: Brand.forest,
  },
  completeButtonDone: {
    backgroundColor: "rgba(31,122,77,0.12)",
  },
  completeButtonText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: Brand.paper,
  },
  completeButtonTextDone: { color: Brand.forest },
  lessonIndexDone: { backgroundColor: "rgba(31,122,77,0.16)" },
  lessonComplete: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Brand.line,
  },
  lessonCompleteDone: {
    borderColor: "transparent",
    backgroundColor: "rgba(31,122,77,0.10)",
  },
  lessonCompleteText: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
    color: Brand.ink70,
  },
  lessonCompleteTextDone: { color: Brand.forest },
  pdfRoot: { flex: 1, backgroundColor: Brand.paper },
  pdfHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Brand.line,
  },
  pdfTitle: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 14,
    color: Brand.ink,
  },
  pdfBrowser: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
    color: Brand.clay,
  },
  pdfClose: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(16,36,26,0.06)",
  },
  pdfWeb: { flex: 1 },
  pressed: { opacity: 0.7 },
});
