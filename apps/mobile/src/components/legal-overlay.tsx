import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { Brand, FontFamily } from "@/constants/theme";

export type LegalDoc = "terms" | "privacy";

interface LegalSection {
  heading: string;
  body: string;
}

const CONTENT: Record<
  LegalDoc,
  { title: string; updated: string; sections: LegalSection[] }
> = {
  privacy: {
    title: "Privacy Policy",
    updated: "Effective December 2026",
    sections: [
      {
        heading: "What we collect",
        body: "Your name, email address, phone number, barangay, and role. Reports you submit, including photos and location, and animals or adoptions you interact with. If you use the mobile app, we also store a push notification token for your device.",
      },
      {
        heading: "How we use it",
        body: "To verify reports, coordinate rescues with the City Vet team and rescuers, process adoptions, and send you updates about your activity. We do not sell your personal information.",
      },
      {
        heading: "Who can see it",
        body: "Admins and assigned rescuers see the details needed to respond to a report. Other residents only see what you choose to publish, such as community adoption posts. Your phone number and email are not shown publicly.",
      },
      {
        heading: "Push notifications",
        body: "The app registers your device with our notification service so you can receive rescue and adoption updates. You can turn notifications off at any time in your device settings, or by signing out of the app.",
      },
      {
        heading: "Retention and your rights",
        body: "Records are kept while your account is active and are soft-deleted when removed. You may request a copy, correction, or deletion of your data by contacting the FurRescue team.",
      },
      {
        heading: "Contact",
        body: "For privacy questions, reach the FurRescue team through the app or the Mati City City Vet Office.",
      },
    ],
  },
  terms: {
    title: "Terms and Conditions",
    updated: "Effective December 2026",
    sections: [
      {
        heading: "Using FurRescue",
        body: "FurRescue connects residents of Mati City, Davao Oriental with animal rescue, health monitoring, and adoption services. You must provide accurate information and use the platform lawfully.",
      },
      {
        heading: "Reports",
        body: "Submit only real reports with accurate details and photos you have the right to share. False or abusive reports may lead to account suspension.",
      },
      {
        heading: "Rescuers",
        body: "Rescuer accounts require admin approval. Rescuers must follow the volunteer code of conduct, respond safely, and keep rescue information confidential.",
      },
      {
        heading: "Adoptions",
        body: "Adoption applications are reviewed by the team. Adopters must complete the required follow-ups and provide a safe home for the animal.",
      },
      {
        heading: "Content you post",
        body: "You keep ownership of your photos and text, but grant FurRescue permission to display them in the app. Do not post content that is illegal, harmful, or violates another person's privacy.",
      },
      {
        heading: "Changes and termination",
        body: "We may update these terms as the service evolves. Continued use means you accept the current version. Accounts that break these terms may be suspended or removed.",
      },
    ],
  },
};

interface LegalOverlayProps {
  visible: boolean;
  doc: LegalDoc;
  onClose: () => void;
}

/** Bottom-sheet overlay that shows the Terms or Privacy content. */
export function LegalOverlay({ visible, doc, onClose }: LegalOverlayProps) {
  const content = CONTENT[doc];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.root}>
        <Pressable
          style={styles.backdrop}
          onPress={onClose}
          accessibilityLabel="Close legal document"
        />
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text style={styles.title}>{content.title}</Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button">
              <Text style={styles.done}>Close</Text>
            </Pressable>
          </View>
          <Text style={styles.updated}>{content.updated}</Text>
          <ScrollView
            contentContainerStyle={styles.body}
            showsVerticalScrollIndicator={false}
          >
            {content.sections.map((section) => (
              <View key={section.heading} style={styles.section}>
                <Text style={styles.heading}>{section.heading}</Text>
                <Text style={styles.paragraph}>{section.body}</Text>
              </View>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(16, 36, 26, 0.45)",
  },
  sheet: {
    maxHeight: "85%",
    backgroundColor: Brand.paper,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 24,
  },
  handle: {
    alignSelf: "center",
    width: 42,
    height: 4,
    borderRadius: 999,
    backgroundColor: Brand.lineStrong,
    marginBottom: 14,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: {
    fontFamily: FontFamily.display,
    fontSize: 24,
    color: Brand.ink,
  },
  done: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: Brand.moss,
  },
  updated: {
    marginTop: 2,
    fontFamily: FontFamily.sans,
    fontSize: 11,
    color: Brand.ink55,
  },
  body: {
    paddingTop: 16,
    paddingBottom: 8,
    gap: 16,
  },
  section: {
    gap: 4,
  },
  heading: {
    fontFamily: FontFamily.medium,
    fontSize: 14,
    color: Brand.ink,
  },
  paragraph: {
    fontFamily: FontFamily.sans,
    fontSize: 13,
    lineHeight: 19,
    color: Brand.ink70,
  },
});
