import { useEffect, useState } from "react";
import { Download, Copy, Check, FileCode2, FolderOpen, AlertCircle } from "lucide-react";
import type { AndroidFileEntry } from "../types";

export function AndroidProjectView() {
  const [files, setFiles] = useState<AndroidFileEntry[]>([]);
  const [selectedPath, setSelectedPath] = useState("");
  const [fileContent, setFileContent] = useState("");
  const [loadingList, setLoadingList] = useState(true);
  const [loadingFile, setLoadingFile] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState("सभी");

  useEffect(() => {
    fetch("/api/android/files")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.files)) {
          setFiles(data.files);
          const def = data.files.find((f: AndroidFileEntry) => f.path === "README_BAWA_HINDI_INSTALL.md") || data.files[0];
          if (def) setSelectedPath(def.path);
        } else {
          setError(data.error || "फ़ाइल सूची लोड नहीं हुई।");
        }
      })
      .catch(() => setError("प्रोजेक्ट फ़ाइलें लोड करने में दिक्कत आई।"))
      .finally(() => setLoadingList(false));
  }, []);

  useEffect(() => {
    if (!selectedPath) return;
    setLoadingFile(true);
    setFileContent("");
    fetch(`/api/android/file?path=${encodeURIComponent(selectedPath)}`)
      .then((r) => r.json())
      .then((data) => setFileContent(typeof data.content === "string" ? data.content : data.error || "फ़ाइल नहीं मिली।"))
      .catch(() => setFileContent("फ़ाइल पढ़ने में दिक्कत आई।"))
      .finally(() => setLoadingFile(false));
  }, [selectedPath]);

  const categories = ["सभी", ...Array.from(new Set(files.map((f) => f.category)))];
  const visibleFiles = files.filter((f) => categoryFilter === "सभी" || f.category === categoryFilter);

  const handleCopy = () => {
    navigator.clipboard?.writeText(fileContent).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    });
  };

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-6 rounded-2xl border border-[#DFD6C0] bg-white p-6 dark:border-[#2A2417] dark:bg-[#12110E] md:flex-row md:items-center">
        <div className="flex items-start gap-4">
          <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-[#D4AF37]/50 bg-[#070706]">
            <img
              src="/src/assets/images/nawab_ai_icon_1798556277450.jpg"
              alt="NAWAB AI Android ऐप आइकन"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
          <div>
            <p className="text-xs font-medium text-[#8A6510] dark:text-[#D4AF37]">
              Kotlin 2.0 · Jetpack Compose · Gold & Black · {files.length} स्रोत फ़ाइलें
            </p>
            <h1 className="mt-1 text-2xl font-bold text-[#14120D] dark:text-[#F3EBD6]">
              NAWAB AI Native Android प्रोजेक्ट
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-[#5A523F] dark:text-[#B5A98A]">
              इस सर्वर में Android SDK/Gradle नहीं है, इसलिए पूरा वास्तविक Kotlin प्रोजेक्ट ZIP में दिया है। इसमें Gemini Live API, SpeechRecognizer/TTS, Bawa Hindi, Gujarati और Hindi मोड शामिल हैं।
            </p>
          </div>
        </div>
        <a
          href="/api/android/download"
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#9A7418] px-5 text-sm font-semibold text-white hover:bg-[#826112] dark:bg-[#D4AF37] dark:text-[#0A0803] dark:hover:bg-[#E0BE4F]"
        >
          <Download className="h-4 w-4" />
          <span>NAWAB-AI ZIP डाउनलोड</span>
        </a>
      </section>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <aside className="rounded-2xl border border-[#DFD6C0] bg-white p-4 dark:border-[#2A2417] dark:bg-[#12110E] lg:col-span-4">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#14120D] dark:text-[#F3EBD6]">
            <FolderOpen className="h-4 w-4 text-[#8A6510] dark:text-[#D4AF37]" />
            <span>प्रोजेक्ट फ़ाइलें</span>
          </div>
          <div className="mb-3 flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  categoryFilter === cat
                    ? "bg-[#D4AF37] text-[#0A0803]"
                    : "bg-[#F5F1E7] text-[#5A523F] hover:bg-[#EAE2CE] dark:bg-[#0B0A08] dark:text-[#B5A98A] dark:hover:bg-[#1D1A12]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <div className="max-h-[500px] space-y-1 overflow-y-auto pr-1">
            {loadingList ? (
              <p className="py-6 text-center text-xs text-[#8E8267]">लोड हो रहा है...</p>
            ) : (
              visibleFiles.map((file) => {
                const shortName = file.path.split("/").pop() || file.path;
                const active = selectedPath === file.path;
                return (
                  <button
                    key={file.path}
                    type="button"
                    onClick={() => setSelectedPath(file.path)}
                    className={`flex w-full items-start gap-2.5 rounded-lg px-3 py-2 text-left transition-colors ${
                      active
                        ? "bg-[#FBF4DE] text-[#5A430B] dark:bg-[#231D0E] dark:text-[#F0D98D]"
                        : "text-[#3D3524] hover:bg-[#F5F1E7] dark:text-[#CFC3A3] dark:hover:bg-[#1C1810]"
                    }`}
                  >
                    <FileCode2 className="mt-0.5 h-4 w-4 shrink-0 opacity-75" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium">{shortName}</p>
                      <p className="truncate font-mono text-[10px] text-[#7D735B] dark:text-[#8E8267]">
                        {file.category} · <span className="tabular-nums">{Math.max(1, Math.round(file.size / 1024))} KB</span>
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        <section className="flex flex-col overflow-hidden rounded-2xl border border-[#DFD6C0] bg-white dark:border-[#2A2417] dark:bg-[#12110E] lg:col-span-8">
          <div className="flex items-center justify-between gap-3 border-b border-[#E6DEC9] px-4 py-3 dark:border-[#2A2417]">
            <p className="truncate font-mono text-xs text-[#3D3524] dark:text-[#CFC3A3]">{selectedPath || "फ़ाइल चुनो"}</p>
            <button
              type="button"
              onClick={handleCopy}
              disabled={!fileContent}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#D4CAB0] px-3 text-xs font-medium text-[#3D3524] hover:bg-[#F5F1E7] disabled:opacity-40 dark:border-[#3A3222] dark:text-[#E8DFC5] dark:hover:bg-[#1F1B12]"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-[#D4AF37]" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? "कॉपी हुआ" : "कॉपी"}</span>
            </button>
          </div>
          <pre className="max-h-[540px] flex-1 overflow-auto bg-[#080807] p-4 font-mono text-xs leading-relaxed text-[#E7DFC8]">
            <code>{loadingFile ? "लोड हो रहा है..." : fileContent}</code>
          </pre>
        </section>
      </div>
    </div>
  );
}
