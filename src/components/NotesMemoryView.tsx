import { useState } from "react";
import { Plus, Trash2, CheckCircle2, Circle } from "lucide-react";
import type { NoteItem, UserPreference } from "../types";

interface NotesMemoryViewProps {
  notes: NoteItem[];
  preferences: UserPreference[];
  onAddNote: (title: string, content: string, isReminder: boolean, dueTime?: string) => void;
  onToggleNote: (id: string) => void;
  onDeleteNote: (id: string) => void;
  onSavePreference: (key: string, value: string) => void;
  onDeletePreference: (key: string) => void;
}

export function NotesMemoryView({
  notes,
  preferences,
  onAddNote,
  onToggleNote,
  onDeleteNote,
  onSavePreference,
  onDeletePreference,
}: NotesMemoryViewProps) {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [isReminder, setIsReminder] = useState(false);
  const [dueTime, setDueTime] = useState("");
  const [filter, setFilter] = useState<"all" | "notes" | "reminders">("all");
  const [prefKey, setPrefKey] = useState("");
  const [prefVal, setPrefVal] = useState("");

  const filtered = notes.filter((n) => {
    if (filter === "notes") return !n.isReminder;
    if (filter === "reminders") return n.isReminder;
    return true;
  });

  const handleNoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !content.trim()) return;
    onAddNote(
      title.trim() || (isReminder ? "नया रिमाइंडर" : "नया नोट"),
      content.trim(),
      isReminder,
      isReminder && dueTime.trim() ? dueTime.trim() : undefined
    );
    setTitle("");
    setContent("");
    setDueTime("");
  };

  const handlePrefSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prefKey.trim() || !prefVal.trim()) return;
    onSavePreference(prefKey.trim(), prefVal.trim());
    setPrefKey("");
    setPrefVal("");
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <section className="rounded-2xl border border-[#DFD6C0] bg-white p-6 dark:border-[#2A2417] dark:bg-[#12110E] lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-[#14120D] dark:text-[#F3EBD6]">नोट्स और रिमाइंडर</h1>
            <p className="mt-1 text-xs text-[#6C634E] dark:text-[#A49777]">
              {notes.length} कुल आइटम · बोलके भी सीधे सेव होते हैं
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-[#F5F1E7] p-1 dark:bg-[#0A0907]">
            {([["all", "सभी"], ["notes", "नोट्स"], ["reminders", "रिमाइंडर"]] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFilter(id)}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  filter === id
                    ? "bg-[#D4AF37] text-[#0A0803]"
                    : "text-[#5A523F] hover:text-[#14120D] dark:text-[#B5A98A] dark:hover:text-[#F3EBD6]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleNoteSubmit} className="mt-5 space-y-3 border-b border-[#E6DEC9] pb-5 dark:border-[#2A2417]">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="शीर्षक लिखो..."
              className="min-h-[42px] rounded-xl border border-[#E2D9C2] bg-[#FAF8F3] px-3.5 text-sm text-[#14120D] focus:border-[#D4AF37] focus:outline-none dark:border-[#2F281A] dark:bg-[#0B0A08] dark:text-[#F3EBD6]"
            />
            <input
              type="text"
              value={dueTime}
              onChange={(e) => setDueTime(e.target.value)}
              disabled={!isReminder}
              placeholder={isReminder ? "समय (जैसे: कल सुबह 8 बजे)" : "समय केवल रिमाइंडर के लिए"}
              className="min-h-[42px] rounded-xl border border-[#E2D9C2] bg-[#FAF8F3] px-3.5 text-sm text-[#14120D] focus:border-[#D4AF37] focus:outline-none disabled:opacity-50 dark:border-[#2F281A] dark:bg-[#0B0A08] dark:text-[#F3EBD6]"
            />
          </div>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={2}
            placeholder="विवरण लिखो..."
            className="w-full rounded-xl border border-[#E2D9C2] bg-[#FAF8F3] p-3.5 text-sm text-[#14120D] focus:border-[#D4AF37] focus:outline-none dark:border-[#2F281A] dark:bg-[#0B0A08] dark:text-[#F3EBD6]"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#3D3524] dark:text-[#CFC3A3]">
              <input type="checkbox" checked={isReminder} onChange={(e) => setIsReminder(e.target.checked)} className="h-4 w-4 rounded accent-[#D4AF37]" />
              <span>रिमाइंडर के रूप में सेव करो</span>
            </label>
            <button
              type="submit"
              className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#9A7418] px-4 text-xs font-semibold text-white dark:bg-[#D4AF37] dark:text-[#0A0803]"
            >
              <Plus className="h-4 w-4" />
              <span>सेव करो</span>
            </button>
          </div>
        </form>

        <div className="mt-4 divide-y divide-[#E6DEC9] dark:divide-[#2A2417]">
          {filtered.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#6C634E] dark:text-[#968A6E]">
              अभी कोई नोट या रिमाइंडर नहीं है।
            </p>
          ) : (
            filtered.map((item) => (
              <div key={item.id} className="flex items-start gap-3 py-3.5">
                <button type="button" onClick={() => onToggleNote(item.id)} aria-label="स्थिति बदलो" className="mt-0.5 text-[#9E9172] hover:text-[#D4AF37]">
                  {item.completed ? <CheckCircle2 className="h-5 w-5 text-[#9A7418] dark:text-[#D4AF37]" /> : <Circle className="h-5 w-5" />}
                </button>
                <div className="min-w-0 flex-1">
                  <p className={`text-sm font-semibold ${item.completed ? "line-through text-[#8E8267]" : "text-[#14120D] dark:text-[#F3EBD6]"}`}>{item.title}</p>
                  {item.content && <p className="mt-0.5 text-xs text-[#5A523F] dark:text-[#B5A98A]">{item.content}</p>}
                  <p className="mt-1 text-[11px] text-[#7D735B] dark:text-[#8E8267]">
                    {item.isReminder ? "रिमाइंडर" : "नोट"}{item.dueTime ? ` · ${item.dueTime}` : ""} ·{" "}
                    <span className="tabular-nums">{new Date(item.createdAt).toLocaleDateString("hi-IN")}</span>
                  </p>
                </div>
                <button type="button" onClick={() => onDeleteNote(item.id)} aria-label="हटाओ" className="rounded-lg p-2 text-[#8E8267] hover:bg-[#F3EEE2] hover:text-red-600 dark:hover:bg-[#1E1B13] dark:hover:text-red-400">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-[#DFD6C0] bg-white p-6 dark:border-[#2A2417] dark:bg-[#12110E] lg:col-span-5">
        <h2 className="text-xl font-bold text-[#14120D] dark:text-[#F3EBD6]">व्यक्तिगत पसंद (मेमोरी)</h2>
        <p className="mt-1 text-xs text-[#6C634E] dark:text-[#A49777]">तेरी मर्ज़ी से ही सेव होती हैं।</p>
        <form onSubmit={handlePrefSubmit} className="mt-5 space-y-3 border-b border-[#E6DEC9] pb-5 dark:border-[#2A2417]">
          <input
            type="text"
            value={prefKey}
            onChange={(e) => setPrefKey(e.target.value)}
            placeholder="नाम (जैसे: मेरा नाम, पसंदीदा भाषा)"
            className="min-h-[42px] w-full rounded-xl border border-[#E2D9C2] bg-[#FAF8F3] px-3.5 text-sm text-[#14120D] focus:border-[#D4AF37] focus:outline-none dark:border-[#2F281A] dark:bg-[#0B0A08] dark:text-[#F3EBD6]"
          />
          <input
            type="text"
            value={prefVal}
            onChange={(e) => setPrefVal(e.target.value)}
            placeholder="मान (जैसे: बावा हिंदी)"
            className="min-h-[42px] w-full rounded-xl border border-[#E2D9C2] bg-[#FAF8F3] px-3.5 text-sm text-[#14120D] focus:border-[#D4AF37] focus:outline-none dark:border-[#2F281A] dark:bg-[#0B0A08] dark:text-[#F3EBD6]"
          />
          <button type="submit" className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#9A7418] px-4 text-xs font-semibold text-white dark:bg-[#D4AF37] dark:text-[#0A0803]">
            <Plus className="h-4 w-4" />
            <span>पसंद जोड़ो</span>
          </button>
        </form>
        <div className="mt-4 divide-y divide-[#E6DEC9] dark:divide-[#2A2417]">
          {preferences.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#6C634E] dark:text-[#968A6E]">अभी कोई पसंद सेव नहीं हुई है।</p>
          ) : (
            preferences.map((p) => (
              <div key={p.key} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="text-xs text-[#6C634E] dark:text-[#A49777]">{p.key}</p>
                  <p className="truncate text-sm font-semibold text-[#14120D] dark:text-[#F3EBD6]">{p.value}</p>
                </div>
                <button type="button" onClick={() => onDeletePreference(p.key)} aria-label="हटाओ" className="rounded-lg p-2 text-[#8E8267] hover:text-red-500">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
