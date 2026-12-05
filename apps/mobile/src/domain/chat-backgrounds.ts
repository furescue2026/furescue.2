/**
 * Conversation wallpaper options. These are presentation data, not business
 * rules, but they live in the domain layer so the chat screen only renders a
 * catalog instead of hard-coding colors.
 */
export type ChatBackgroundId =
  | "sage"
  | "sand"
  | "blush"
  | "sky"
  | "mint"
  | "graphite";

export interface ChatBackground {
  id: ChatBackgroundId;
  label: string;
  /** Two-stop vertical gradient painted behind the message thread. */
  colors: readonly [string, string];
  /** Bubble surface that stays readable on this wallpaper. */
  bubble: {
    incoming: string;
    incomingBorder: string;
    outgoing: string;
    text: string;
    meta: string;
  };
  /** Header, composer, and chrome that match the wallpaper. */
  chrome: {
    header: string;
    surface: string;
    border: string;
    ink: string;
    meta: string;
    accent: string;
    accentInk: string;
    placeholder: string;
    dayChip: string;
    dayChipInk: string;
  };
}

export const CHAT_BACKGROUNDS: readonly ChatBackground[] = [
  {
    id: "sage",
    label: "Sage",
    colors: ["#f1f8f2", "#dfeee2"],
    bubble: {
      incoming: "#ffffff",
      incomingBorder: "rgba(16,36,26,0.10)",
      outgoing: "#1f7a4d",
      text: "#10241a",
      meta: "rgba(16,36,26,0.45)",
    },
    chrome: {
      header: "#fbfdfb",
      surface: "#ffffff",
      border: "rgba(16,36,26,0.10)",
      ink: "#10241a",
      meta: "rgba(16,36,26,0.55)",
      accent: "#1f7a4d",
      accentInk: "#ffffff",
      placeholder: "rgba(16,36,26,0.42)",
      dayChip: "rgba(255,255,255,0.78)",
      dayChipInk: "rgba(16,36,26,0.68)",
    },
  },
  {
    id: "sand",
    label: "Sand",
    colors: ["#fbf5e8", "#f0e4cb"],
    bubble: {
      incoming: "#ffffff",
      incomingBorder: "rgba(80,58,20,0.12)",
      outgoing: "#9a6a20",
      text: "#2a2114",
      meta: "rgba(42,33,20,0.45)",
    },
    chrome: {
      header: "#fdfaf3",
      surface: "#fffdf8",
      border: "rgba(80,58,20,0.14)",
      ink: "#2a2114",
      meta: "rgba(42,33,20,0.55)",
      accent: "#9a6a20",
      accentInk: "#ffffff",
      placeholder: "rgba(42,33,20,0.42)",
      dayChip: "rgba(255,255,255,0.8)",
      dayChipInk: "rgba(42,33,20,0.66)",
    },
  },
  {
    id: "blush",
    label: "Blush",
    colors: ["#fdf3f1", "#f6dfe2"],
    bubble: {
      incoming: "#ffffff",
      incomingBorder: "rgba(96,38,48,0.10)",
      outgoing: "#a94b5c",
      text: "#2c161a",
      meta: "rgba(44,22,26,0.45)",
    },
    chrome: {
      header: "#fff8f7",
      surface: "#fffdfd",
      border: "rgba(96,38,48,0.12)",
      ink: "#2c161a",
      meta: "rgba(44,22,26,0.55)",
      accent: "#a94b5c",
      accentInk: "#ffffff",
      placeholder: "rgba(44,22,26,0.42)",
      dayChip: "rgba(255,255,255,0.8)",
      dayChipInk: "rgba(44,22,26,0.66)",
    },
  },
  {
    id: "sky",
    label: "Sky",
    colors: ["#eff6fd", "#dbe9f7"],
    bubble: {
      incoming: "#ffffff",
      incomingBorder: "rgba(24,48,84,0.10)",
      outgoing: "#2f6591",
      text: "#12202f",
      meta: "rgba(18,32,47,0.45)",
    },
    chrome: {
      header: "#f8fbff",
      surface: "#ffffff",
      border: "rgba(24,48,84,0.12)",
      ink: "#12202f",
      meta: "rgba(18,32,47,0.55)",
      accent: "#2f6591",
      accentInk: "#ffffff",
      placeholder: "rgba(18,32,47,0.42)",
      dayChip: "rgba(255,255,255,0.8)",
      dayChipInk: "rgba(18,32,47,0.66)",
    },
  },
  {
    id: "mint",
    label: "Mint",
    colors: ["#eefbf5", "#d6f0e4"],
    bubble: {
      incoming: "#ffffff",
      incomingBorder: "rgba(14,58,44,0.10)",
      outgoing: "#0f7a5a",
      text: "#0d241d",
      meta: "rgba(13,36,29,0.45)",
    },
    chrome: {
      header: "#f7fdfa",
      surface: "#ffffff",
      border: "rgba(14,58,44,0.12)",
      ink: "#0d241d",
      meta: "rgba(13,36,29,0.55)",
      accent: "#0f7a5a",
      accentInk: "#ffffff",
      placeholder: "rgba(13,36,29,0.42)",
      dayChip: "rgba(255,255,255,0.8)",
      dayChipInk: "rgba(13,36,29,0.66)",
    },
  },
  {
    id: "graphite",
    label: "Graphite",
    colors: ["#20262c", "#12161a"],
    bubble: {
      incoming: "#2c333a",
      incomingBorder: "rgba(255,255,255,0.08)",
      outgoing: "#3f8f68",
      text: "#f2f6f2",
      meta: "rgba(242,246,242,0.55)",
    },
    chrome: {
      header: "#171c20",
      surface: "#1b2126",
      border: "rgba(255,255,255,0.10)",
      ink: "#eef4ef",
      meta: "rgba(238,244,239,0.60)",
      accent: "#3f8f68",
      accentInk: "#ffffff",
      placeholder: "rgba(238,244,239,0.42)",
      dayChip: "rgba(255,255,255,0.10)",
      dayChipInk: "rgba(238,244,239,0.72)",
    },
  },
];

export const DEFAULT_CHAT_BACKGROUND_ID: ChatBackgroundId = "sage";

export function findChatBackground(id: string | null | undefined): ChatBackground {
  return (
    CHAT_BACKGROUNDS.find((background) => background.id === id) ??
    CHAT_BACKGROUNDS[0]
  );
}

export function isChatBackgroundId(value: string): value is ChatBackgroundId {
  return CHAT_BACKGROUNDS.some((background) => background.id === value);
}
