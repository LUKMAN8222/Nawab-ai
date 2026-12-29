export type TabKey = "voice" | "notes" | "youtube" | "android" | "settings";

export type LanguageMode = "bawa" | "gujarati" | "hindi";

export const LANGUAGE_META: Record<
  LanguageMode,
  { label: string; shortLabel: string; description: string }
> = {
  bawa: {
    label: "बावा हिंदी",
    shortLabel: "Bawa Hindi",
    description: "गुजरात-शैली स्थानीय हिंदी (डिफ़ॉल्ट)",
  },
  gujarati: {
    label: "ગુજરાતી",
    shortLabel: "Gujarati",
    description: "सरल और प्राकृतिक गुजराती",
  },
  hindi: {
    label: "सामान्य हिंदी",
    shortLabel: "Hindi",
    description: "स्पष्ट मानक हिंदी",
  },
};

export interface ChatEntry {
  id: string;
  role: "user" | "assistant" | "action" | "error";
  text: string;
  timestamp: number;
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  isReminder: boolean;
  dueTime?: string;
  completed: boolean;
  createdAt: number;
}

export interface UserPreference {
  key: string;
  value: string;
  updatedAt: number;
}

export interface PendingToolAction {
  id: string;
  name: string;
  args: Record<string, unknown>;
  titleHindi: string;
  descriptionHindi: string;
  androidApiMapping: string;
  webActionLabel?: string;
  webUrl?: string;
  requiresConfirmation: boolean;
}

export interface AndroidFileEntry {
  path: string;
  size: number;
  category: string;
}

export interface YouTubePlan {
  titles: string[];
  hook: string;
  script: string;
  description: string;
  hashtags: string[];
}
