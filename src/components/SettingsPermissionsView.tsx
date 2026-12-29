import { Moon, Sun, ShieldCheck } from "lucide-react";
import { LANGUAGE_META, type LanguageMode } from "../types";

interface SettingsPermissionsViewProps {
  darkMode: boolean;
  voiceName: string;
  languageMode: LanguageMode;
  allowMemory: boolean;
  onToggleDarkMode: (val: boolean) => void;
  onVoiceChange: (voice: string) => void;
  onLanguageChange: (mode: LanguageMode) => void;
  onToggleMemory: (val: boolean) => void;
}

const VOICES = [
  { id: "Zephyr", desc: "स्पष्ट और संतुलित आवाज़" },
  { id: "Kore", desc: "सौम्य और प्राकृतिक आवाज़" },
  { id: "Puck", desc: "ऊर्जावान और तेज़ आवाज़" },
  { id: "Charon", desc: "गहरी और शांत आवाज़" },
  { id: "Fenrir", desc: "मजबूत और प्रभावशाली आवाज़" },
];

const PERMISSION_MATRIX = [
  {
    name: "माइक्रोफ़ोन (RECORD_AUDIO)",
    purpose: "केवल तेरे माइक दबाने पर सुनता है। छिपकर रिकॉर्डिंग बिल्कुल नहीं होती।",
    mode: "रनटाइम अनुमति",
  },
  {
    name: "संपर्क (READ_CONTACTS)",
    purpose: "नाम बोलकर डायलर या WhatsApp/SMS ड्राफ्ट तैयार करने के लिए — बिना पुष्टि कुछ नहीं जाता।",
    mode: "रनटाइम अनुमति",
  },
  {
    name: "सिस्टम सेटिंग्स (WRITE_SETTINGS)",
    purpose: "Android सेटिंग के ज़रिए स्क्रीन ब्राइटनेस बदलने के लिए।",
    mode: "विशेष सेटिंग",
  },
  {
    name: "Notification Access (वैकल्पिक)",
    purpose: "मैन्युअल चालू करने पर चुनिंदा सूचनाएँ पढ़कर सुनाता है।",
    mode: "वैकल्पिक सेवा",
  },
  {
    name: "Accessibility Service (वैकल्पिक)",
    purpose: "केवल Back, Home और Notification पैनल के लिए। पासवर्ड या पेमेंट कभी नहीं पढ़ती।",
    mode: "वैकल्पिक सेवा",
  },
  {
    name: "SpeechRecognizer व TextToSpeech",
    purpose: "क्विक/ऑफ़लाइन हिंदी व गुजराती आदेश सुनने और बोलने के लिए आधिकारिक Android API।",
    mode: "बिल्ट-इन API",
  },
];

export function SettingsPermissionsView({
  darkMode,
  voiceName,
  languageMode,
  allowMemory,
  onToggleDarkMode,
  onVoiceChange,
  onLanguageChange,
  onToggleMemory,
}: SettingsPermissionsViewProps) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <section className="space-y-6 rounded-2xl border border-[#DFD6C0] bg-white p-6 dark:border-[#2A2417] dark:bg-[#12110E] lg:col-span-5">
        <div>
          <h1 className="text-xl font-bold text-[#14120D] dark:text-[#F3EBD6]">भाषा और सेटिंग्स</h1>
          <p className="mt-1 text-xs text-[#6C634E] dark:text-[#A49777]">
            यहाँ से बावा हिंदी, गुजराती या सामान्य हिंदी तुरंत बदलो।
          </p>
        </div>

        <div className="border-t border-[#E6DEC9] pt-5 dark:border-[#2A2417]">
          <p className="text-sm font-semibold text-[#14120D] dark:text-[#F3EBD6]">बातचीत की भाषा</p>
          <div className="mt-3 space-y-2">
            {(["bawa", "gujarati", "hindi"] as LanguageMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onLanguageChange(mode)}
                className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                  languageMode === mode
                    ? "border-[#D4AF37] bg-[#FBF4DE] dark:bg-[#231D0E]"
                    : "border-[#E6DEC9] hover:bg-[#FAF8F3] dark:border-[#2A2417] dark:hover:bg-[#18150E]"
                }`}
              >
                <div>
                  <p className="text-sm font-semibold text-[#14120D] dark:text-[#F3EBD6]">
                    {LANGUAGE_META[mode].label}
                  </p>
                  <p className="text-xs text-[#6C634E] dark:text-[#A49777]">
                    {LANGUAGE_META[mode].description}
                  </p>
                </div>
                {languageMode === mode && (
                  <span className="text-xs font-semibold text-[#8A6510] dark:text-[#D4AF37]">चयनित</span>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[#E6DEC9] pt-5 dark:border-[#2A2417]">
          <div>
            <p className="text-sm font-semibold text-[#14120D] dark:text-[#F3EBD6]">थीम (गोल्ड व ब्लैक / लाइट)</p>
            <p className="text-xs text-[#6C634E] dark:text-[#A49777]">
              सक्रिय: {darkMode ? "डार्क गोल्ड व ब्लैक" : "लाइट"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onToggleDarkMode(!darkMode)}
            className="inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-lg border border-[#D4CAB0] bg-[#FAF8F3] px-3.5 text-xs font-medium text-[#14120D] dark:border-[#3A3222] dark:bg-[#0B0A08] dark:text-[#F3EBD6]"
          >
            {darkMode ? <Sun className="h-4 w-4 text-[#D4AF37]" /> : <Moon className="h-4 w-4" />}
            <span>{darkMode ? "लाइट" : "डार्क"}</span>
          </button>
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-[#E6DEC9] pt-5 dark:border-[#2A2417]">
          <div>
            <p className="text-sm font-semibold text-[#14120D] dark:text-[#F3EBD6]">पसंद याद रखो</p>
            <p className="text-xs text-[#6C634E] dark:text-[#A49777]">तेरी अनुमति से ही मेमोरी सेव होगी।</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={allowMemory}
            onClick={() => onToggleMemory(!allowMemory)}
            className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
              allowMemory ? "bg-[#D4AF37]" : "bg-[#C7BFA9] dark:bg-[#2E291D]"
            }`}
          >
            <span className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-transform ${allowMemory ? "left-6" : "left-1"}`} />
          </button>
        </div>

        <div className="border-t border-[#E6DEC9] pt-5 dark:border-[#2A2417]">
          <p className="text-sm font-semibold text-[#14120D] dark:text-[#F3EBD6]">Gemini Live आवाज़</p>
          <div className="mt-3 space-y-2">
            {VOICES.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => onVoiceChange(v.id)}
                className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2 text-left transition-colors ${
                  voiceName === v.id
                    ? "border-[#D4AF37] bg-[#FBF4DE] dark:bg-[#231D0E]"
                    : "border-[#E6DEC9] hover:bg-[#FAF8F3] dark:border-[#2A2417] dark:hover:bg-[#18150E]"
                }`}
              >
                <div>
                  <p className="text-sm font-medium text-[#14120D] dark:text-[#F3EBD6]">{v.id}</p>
                  <p className="text-xs text-[#6C634E] dark:text-[#A49777]">{v.desc}</p>
                </div>
                {voiceName === v.id && <span className="text-xs font-semibold text-[#8A6510] dark:text-[#D4AF37]">चयनित</span>}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-[#DFD6C0] bg-white p-6 dark:border-[#2A2417] dark:bg-[#12110E] lg:col-span-7">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-[#8A6510] dark:text-[#D4AF37]" />
          <h2 className="text-xl font-bold text-[#14120D] dark:text-[#F3EBD6]">अनुमतियाँ और सुरक्षा</h2>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-[#6C634E] dark:text-[#A49777]">
          NAWAB AI Android सुरक्षा नियमों का पूरा सम्मान करता है। कोई भी निजी डेटा छिपकर नहीं पढ़ा जाता।
        </p>

        <div className="mt-5 divide-y divide-[#E6DEC9] dark:divide-[#2A2417]">
          {PERMISSION_MATRIX.map((p) => (
            <div key={p.name} className="flex flex-col gap-1 py-3.5 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
              <div>
                <p className="text-sm font-semibold text-[#14120D] dark:text-[#F3EBD6]">{p.name}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-[#5A523F] dark:text-[#B5A98A]">{p.purpose}</p>
              </div>
              <span className="shrink-0 text-xs font-medium text-[#8A6510] dark:text-[#D4AF37]">{p.mode}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
