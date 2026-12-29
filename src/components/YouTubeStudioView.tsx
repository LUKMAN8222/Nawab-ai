import { useState } from "react";
import { Copy, Check, AlertCircle, Loader2, ExternalLink } from "lucide-react";
import type { YouTubePlan } from "../types";

export function YouTubeStudioView() {
  const [topic, setTopic] = useState("");
  const [language, setLanguage] = useState("Bawa Hindi (Gujarat style)");
  const [format, setFormat] = useState("Long Video (8-10 min)");
  const [tone, setTone] = useState("दोस्ताना, देसी और ऊर्जावान");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [plan, setPlan] = useState<YouTubePlan | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch("/api/youtube/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: topic.trim(), language, format, tone }),
      });
      const data = await resp.json();
      if (!resp.ok) setError(data.error || "स्क्रिप्ट नहीं बन पाई।");
      else setPlan(data);
    } catch {
      setError("इंटरनेट कनेक्शन फेल हुआ।");
    } finally {
      setLoading(false);
    }
  };

  const copyText = (key: string, text: string) => {
    navigator.clipboard?.writeText(text).then(() => {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    });
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <section className="rounded-2xl border border-[#DFD6C0] bg-white p-6 dark:border-[#2A2417] dark:bg-[#12110E] lg:col-span-5">
        <p className="text-xs font-medium text-[#8A6510] dark:text-[#D4AF37]">
          NAWAB AI · YouTube क्रिएटर स्टूडियो
        </p>
        <h1 className="mt-1.5 text-2xl font-bold text-[#14120D] dark:text-[#F3EBD6]">
          यूट्यूब स्क्रिप्ट और SEO टूल
        </h1>
        <p className="mt-2 text-sm text-[#5A523F] dark:text-[#B5A98A]">
          वीडियो का टॉपिक लिखो — NAWAB AI बावा हिंदी, गुजराती या हिंदी में टाइटल, हुक, पूरी स्क्रिप्ट और हैशटैग बनाकर देगा।
        </p>

        <form onSubmit={handleGenerate} className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#3D3524] dark:text-[#CFC3A3]">वीडियो का विषय</label>
            <textarea
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              rows={3}
              placeholder="उदाहरण: गुजरात का सबसे अच्छा नाश्ता और फूड व्लॉग"
              className="w-full rounded-xl border border-[#E2D9C2] bg-[#FAF8F3] p-3.5 text-sm text-[#14120D] focus:border-[#D4AF37] focus:outline-none dark:border-[#2F281A] dark:bg-[#0B0A08] dark:text-[#F3EBD6]"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#3D3524] dark:text-[#CFC3A3]">भाषा</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-[#E2D9C2] bg-[#FAF8F3] px-3 text-sm text-[#14120D] focus:border-[#D4AF37] focus:outline-none dark:border-[#2F281A] dark:bg-[#0B0A08] dark:text-[#F3EBD6]"
              >
                <option value="Bawa Hindi (Gujarat style)">बावा हिंदी (गुजरात स्टाइल)</option>
                <option value="Gujarati">ગુજરાતી (Gujarati)</option>
                <option value="Hindi (Devanagari)">सामान्य हिंदी</option>
                <option value="Hinglish">Hinglish</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#3D3524] dark:text-[#CFC3A3]">फ़ॉर्मेट</label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-[#E2D9C2] bg-[#FAF8F3] px-3 text-sm text-[#14120D] focus:border-[#D4AF37] focus:outline-none dark:border-[#2F281A] dark:bg-[#0B0A08] dark:text-[#F3EBD6]"
              >
                <option value="YouTube Short (60 seconds)">YouTube Short (60 सेकंड)</option>
                <option value="Long Video (8-10 min)">लॉन्ग वीडियो (8-10 मिनट)</option>
                <option value="Vlog / Story">व्लॉग / कहानी</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#3D3524] dark:text-[#CFC3A3]">अंदाज़ (Tone)</label>
            <input
              type="text"
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              className="min-h-[42px] w-full rounded-xl border border-[#E2D9C2] bg-[#FAF8F3] px-3.5 text-sm text-[#14120D] focus:border-[#D4AF37] focus:outline-none dark:border-[#2F281A] dark:bg-[#0B0A08] dark:text-[#F3EBD6]"
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={!topic.trim() || loading}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#9A7418] px-4 text-sm font-semibold text-white hover:bg-[#826112] disabled:opacity-50 dark:bg-[#D4AF37] dark:text-[#0A0803] dark:hover:bg-[#E0BE4F]"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{loading ? "तैयार हो रहा है..." : "स्क्रिप्ट और टाइटल बनाओ"}</span>
          </button>
        </form>

        <div className="mt-5 border-t border-[#E6DEC9] pt-4 text-xs text-[#6C634E] dark:border-[#2A2417] dark:text-[#A49777]">
          वीडियो अपलोड के लिए Android प्रोजेक्ट में <code className="text-[#8A6510] dark:text-[#D4AF37]">YouTubeStudioHelper.kt</code> (OAuth 2.0 Bearer + YouTube Data API v3) शामिल है।
          {topic.trim() && (
            <div className="mt-2">
              <a
                href={`https://www.youtube.com/results?search_query=${encodeURIComponent(topic.trim())}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[#8A6510] hover:underline dark:text-[#D4AF37]"
              >
                <span>YouTube पर मिलते-जुलते वीडियो देखो</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-[#DFD6C0] bg-white p-6 dark:border-[#2A2417] dark:bg-[#12110E] lg:col-span-7">
        {!plan && !loading && (
          <div className="flex h-full min-h-[380px] flex-col items-center justify-center text-center">
            <h2 className="text-base font-semibold text-[#3D3524] dark:text-[#DDD2B6]">तेरा YouTube प्लान यहाँ दिखेगा</h2>
            <p className="mt-1.5 max-w-sm text-xs text-[#6C634E] dark:text-[#968A6E]">
              बाईं तरफ टॉपिक डालके “स्क्रिप्ट और टाइटल बनाओ” दबाओ।
            </p>
          </div>
        )}
        {loading && (
          <div className="space-y-4">
            <div className="h-5 w-40 animate-pulse rounded bg-[#EDE6D5] dark:bg-[#1F1C14]" />
            <div className="h-24 w-full animate-pulse rounded-xl bg-[#F5F1E7] dark:bg-[#0C0B08]" />
            <div className="h-48 w-full animate-pulse rounded-xl bg-[#F5F1E7] dark:bg-[#0C0B08]" />
          </div>
        )}
        {plan && !loading && (
          <div className="space-y-6">
            <div>
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#14120D] dark:text-[#F3EBD6]">टाइटल सुझाव</h2>
                <button type="button" onClick={() => copyText("titles", plan.titles.join("\n"))} className="inline-flex items-center gap-1 text-xs font-medium text-[#8A6510] hover:underline dark:text-[#D4AF37]">
                  {copiedKey === "titles" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedKey === "titles" ? "कॉपी हुआ" : "कॉपी"}</span>
                </button>
              </div>
              <ul className="mt-2 space-y-2 border-t border-[#E6DEC9] pt-2.5 text-sm text-[#14120D] dark:border-[#2A2417] dark:text-[#E8DFC5]">
                {plan.titles.map((t, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="tabular-nums text-[#8A6510] dark:text-[#D4AF37]">{i + 1}.</span>
                    <span>{t}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#14120D] dark:text-[#F3EBD6]">ओपनिंग हुक</h3>
              <p className="mt-2 rounded-xl border border-[#E6DEC9] bg-[#FAF8F3] p-3.5 text-sm leading-relaxed text-[#14120D] dark:border-[#2A2417] dark:bg-[#0B0A08] dark:text-[#E8DFC5]">{plan.hook}</p>
            </div>
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#14120D] dark:text-[#F3EBD6]">पूरी स्क्रिप्ट</h3>
                <button type="button" onClick={() => copyText("script", plan.script)} className="inline-flex items-center gap-1 text-xs font-medium text-[#8A6510] hover:underline dark:text-[#D4AF37]">
                  {copiedKey === "script" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedKey === "script" ? "कॉपी हुआ" : "कॉपी"}</span>
                </button>
              </div>
              <div className="mt-2 max-h-72 overflow-y-auto whitespace-pre-wrap rounded-xl border border-[#E6DEC9] bg-[#FAF8F3] p-4 text-sm leading-relaxed text-[#14120D] dark:border-[#2A2417] dark:bg-[#0B0A08] dark:text-[#E8DFC5]">{plan.script}</div>
            </div>
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#14120D] dark:text-[#F3EBD6]">विवरण व हैशटैग</h3>
                <button type="button" onClick={() => copyText("desc", `${plan.description}\n\n${plan.hashtags.join(" ")}`)} className="inline-flex items-center gap-1 text-xs font-medium text-[#8A6510] hover:underline dark:text-[#D4AF37]">
                  {copiedKey === "desc" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedKey === "desc" ? "कॉपी हुआ" : "कॉपी"}</span>
                </button>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm text-[#3D3524] dark:text-[#CFC3A3]">{plan.description}</p>
              <p className="mt-3 text-xs font-medium text-[#8A6510] dark:text-[#D4AF37]">{plan.hashtags.join(" ")}</p>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
