import { useEffect, useState } from "react";
import { Mic, StickyNote, Youtube, Smartphone, Settings, Download } from "lucide-react";
import type { ChatEntry, LanguageMode, NoteItem, TabKey, UserPreference } from "./types";
import { VoiceStudioView } from "./components/VoiceStudioView";
import { NotesMemoryView } from "./components/NotesMemoryView";
import { YouTubeStudioView } from "./components/YouTubeStudioView";
import { AndroidProjectView } from "./components/AndroidProjectView";
import { SettingsPermissionsView } from "./components/SettingsPermissionsView";

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

const NAV_ITEMS: { key: TabKey; label: string; shortLabel: string; icon: typeof Mic }[] = [
  { key: "voice", label: "वॉइस असिस्टेंट", shortLabel: "वॉइस", icon: Mic },
  { key: "notes", label: "नोट्स व मेमोरी", shortLabel: "नोट्स", icon: StickyNote },
  { key: "youtube", label: "यूट्यूब स्टूडियो", shortLabel: "यूट्यूब", icon: Youtube },
  { key: "android", label: "Android प्रोजेक्ट", shortLabel: "कोड", icon: Smartphone },
  { key: "settings", label: "सेटिंग्स", shortLabel: "सेटिंग्स", icon: Settings },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>("voice");
  const [darkMode, setDarkMode] = useState<boolean>(() => readStorage("nawab_dark_mode", true));
  const [languageMode, setLanguageMode] = useState<LanguageMode>(() => readStorage("nawab_lang_mode", "bawa"));
  const [voiceName, setVoiceName] = useState<string>(() => readStorage("nawab_voice_name", "Zephyr"));
  const [allowMemory, setAllowMemory] = useState<boolean>(() => readStorage("nawab_allow_memory", true));
  const [history, setHistory] = useState<ChatEntry[]>(() => readStorage("nawab_chat_history", []));
  const [notes, setNotes] = useState<NoteItem[]>(() => readStorage("nawab_notes", []));
  const [preferences, setPreferences] = useState<UserPreference[]>(() => readStorage("nawab_preferences", []));

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
    localStorage.setItem("nawab_dark_mode", JSON.stringify(darkMode));
  }, [darkMode]);

  useEffect(() => {
    localStorage.setItem("nawab_lang_mode", JSON.stringify(languageMode));
  }, [languageMode]);

  useEffect(() => {
    localStorage.setItem("nawab_voice_name", JSON.stringify(voiceName));
  }, [voiceName]);

  useEffect(() => {
    localStorage.setItem("nawab_allow_memory", JSON.stringify(allowMemory));
  }, [allowMemory]);

  useEffect(() => {
    localStorage.setItem("nawab_chat_history", JSON.stringify(history.slice(-150)));
  }, [history]);

  useEffect(() => {
    localStorage.setItem("nawab_notes", JSON.stringify(notes));
  }, [notes]);

  useEffect(() => {
    localStorage.setItem("nawab_preferences", JSON.stringify(preferences));
  }, [preferences]);

  const appendMessage = (role: ChatEntry["role"], text: string) => {
    setHistory((prev) => [
      ...prev,
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, role, text, timestamp: Date.now() },
    ]);
  };

  const addNote = (title: string, content: string, isReminder: boolean, dueTime?: string) => {
    setNotes((prev) => [
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, title, content, isReminder, dueTime, completed: false, createdAt: Date.now() },
      ...prev,
    ]);
  };

  const toggleNote = (id: string) => setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, completed: !n.completed } : n)));
  const deleteNote = (id: string) => setNotes((prev) => prev.filter((n) => n.id !== id));

  const savePreference = (key: string, value: string) => {
    setPreferences((prev) => [{ key, value, updatedAt: Date.now() }, ...prev.filter((p) => p.key !== key)]);
  };

  const deletePreference = (key: string) => setPreferences((prev) => prev.filter((p) => p.key !== key));

  return (
    <div className="min-h-screen bg-[#FAF8F3] text-[#14120D] transition-colors duration-200 dark:bg-[#070706] dark:text-[#F3EBD6]">
      <header className="sticky top-0 z-30 border-b border-[#DFD6C0] bg-white/90 backdrop-blur-md dark:border-[#241F14] dark:bg-[#070706]/90">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => setActiveTab("voice")}
            className="shrink-0 whitespace-nowrap text-lg font-bold tracking-wide text-[#8A6510] dark:text-[#D4AF37]"
          >
            NAWAB AI
          </button>

          <nav className="hidden items-center gap-6 md:flex">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  className={`shrink-0 whitespace-nowrap border-b-2 py-1 text-sm font-medium transition-colors ${
                    active
                      ? "border-[#9A7418] text-[#8A6510] dark:border-[#D4AF37] dark:text-[#E8C967]"
                      : "border-transparent text-[#5A523F] hover:text-[#14120D] dark:text-[#A49777] dark:hover:text-[#F3EBD6]"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <a
            href="/api/android/download"
            className="inline-flex min-h-[40px] shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-[#9A7418] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#826112] dark:bg-[#D4AF37] dark:text-[#0A0803] dark:hover:bg-[#E0BE4F]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Android ZIP</span>
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pb-24 pt-6 sm:px-6 md:pb-12 lg:px-8">
        {activeTab === "voice" && (
          <VoiceStudioView
            darkMode={darkMode}
            voiceName={voiceName}
            languageMode={languageMode}
            allowMemory={allowMemory}
            history={history}
            preferences={preferences}
            onLanguageChange={setLanguageMode}
            onAppendMessage={appendMessage}
            onClearHistory={() => setHistory([])}
            onSaveNote={addNote}
            onSavePreference={savePreference}
          />
        )}

        {activeTab === "notes" && (
          <NotesMemoryView
            notes={notes}
            preferences={preferences}
            onAddNote={addNote}
            onToggleNote={toggleNote}
            onDeleteNote={deleteNote}
            onSavePreference={savePreference}
            onDeletePreference={deletePreference}
          />
        )}

        {activeTab === "youtube" && <YouTubeStudioView />}

        {activeTab === "android" && <AndroidProjectView />}

        {activeTab === "settings" && (
          <SettingsPermissionsView
            darkMode={darkMode}
            voiceName={voiceName}
            languageMode={languageMode}
            allowMemory={allowMemory}
            onToggleDarkMode={setDarkMode}
            onVoiceChange={setVoiceName}
            onLanguageChange={setLanguageMode}
            onToggleMemory={setAllowMemory}
          />
        )}
      </main>

      <nav className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 border-t border-[#DFD6C0] bg-white/95 backdrop-blur-md dark:border-[#241F14] dark:bg-[#070706]/95 md:hidden">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setActiveTab(item.key)}
              className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                active ? "text-[#8A6510] dark:text-[#D4AF37]" : "text-[#6C634E] dark:text-[#8E8267]"
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="truncate">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
