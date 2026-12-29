import { useCallback, useEffect, useRef, useState } from "react";
import {
  Mic,
  Square,
  Send,
  Trash2,
  ExternalLink,
  Check,
  X,
  Volume2,
  AlertCircle,
  Smartphone,
} from "lucide-react";
import {
  LANGUAGE_META,
  type ChatEntry,
  type LanguageMode,
  type PendingToolAction,
  type UserPreference,
} from "../types";
import {
  calculateRmsLevel,
  float32ToPcm16Base64,
  pcm24kBase64ToAudioBuffer,
} from "../utils/audio";
import { AudioWaveform } from "./AudioWaveform";

interface VoiceStudioViewProps {
  darkMode: boolean;
  voiceName: string;
  languageMode: LanguageMode;
  allowMemory: boolean;
  history: ChatEntry[];
  preferences: UserPreference[];
  onLanguageChange: (mode: LanguageMode) => void;
  onAppendMessage: (role: ChatEntry["role"], text: string) => void;
  onClearHistory: () => void;
  onSaveNote: (title: string, content: string, isReminder: boolean, dueTime?: string) => void;
  onSavePreference: (key: string, value: string) => void;
}

const SAMPLE_BY_MODE: Record<LanguageMode, string[]> = {
  bawa: [
    "क्या कर ते है भाई? खाना खाया के?",
    "सुबह 7 बजे का अलार्म लगाने की तैयारी कर",
    "राहुल को WhatsApp लिखो: अभी आवूँ हूँ 10 मिनट में",
    "YouTube पर गुजराती व्लॉग वीडियो खोजो",
  ],
  gujarati: [
    "શું કરો છો? જમ્યા કે નહીં?",
    "સવારે 7 વાગ્યાનું એલાર્મ સેટ કરવાની તૈયારી કરો",
    "YouTube પર નવા ગુજરાતી ટેક વિડિઓ શોધો",
  ],
  hindi: [
    "मेरी बैटरी और फोन कंट्रोल कैसे काम करते हैं?",
    "सुबह 7 बजे का अलार्म लगाने की तैयारी करो",
    "YouTube पर Kotlin Jetpack Compose ट्यूटोरियल खोजो",
  ],
};

function buildToolDescriptor(
  id: string,
  name: string,
  args: Record<string, unknown>
): PendingToolAction {
  switch (name) {
    case "prepare_call": {
      const contactName = String(args.contactName || "संपर्क");
      const phone = String(args.phoneNumber || "");
      return {
        id,
        name,
        args,
        titleHindi: "कॉल की पुष्टि करो",
        descriptionHindi: `${contactName}${phone ? ` (${phone})` : ""} के लिए डायलर खोलने का? तेरी मर्ज़ी बिना कॉल नहीं जाएगी।`,
        androidApiMapping: "ContactsContract + Intent.ACTION_DIAL",
        webUrl: phone ? `tel:${encodeURIComponent(phone)}` : undefined,
        webActionLabel: phone ? "डायलर खोलो" : undefined,
        requiresConfirmation: true,
      };
    }
    case "prepare_message": {
      const platform = String(args.platform || "whatsapp").toLowerCase();
      const recipient = String(args.recipient || "");
      const message = String(args.message || "");
      const digits = recipient.replace(/[^0-9+]/g, "");
      const webUrl =
        platform === "sms"
          ? `sms:${encodeURIComponent(digits)}?body=${encodeURIComponent(message)}`
          : `https://api.whatsapp.com/send?${digits ? `phone=${encodeURIComponent(digits)}&` : ""}text=${encodeURIComponent(message)}`;
      return {
        id,
        name,
        args,
        titleHindi: platform === "sms" ? "SMS ड्राफ्ट तैयार" : "WhatsApp ड्राफ्ट तैयार",
        descriptionHindi: `किसको: ${recipient || "संपर्क चुनो"} — संदेश: "${message}"`,
        androidApiMapping: platform === "sms" ? "Intent.ACTION_SENDTO (smsto:)" : "Intent.ACTION_VIEW (WhatsApp)",
        webUrl,
        webActionLabel: platform === "sms" ? "SMS ड्राफ्ट खोलो" : "WhatsApp खोलो",
        requiresConfirmation: true,
      };
    }
    case "search_web_or_youtube": {
      const platform = String(args.platform || "google").toLowerCase();
      const query = String(args.queryOrUrl || "");
      let webUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
      if (platform === "youtube") {
        webUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
      } else if (platform === "url") {
        webUrl = query.startsWith("http") ? query : `https://${query}`;
      }
      return {
        id,
        name,
        args,
        titleHindi: platform === "youtube" ? "YouTube खोज तैयार" : platform === "url" ? "वेबसाइट लिंक तैयार" : "Google खोज तैयार",
        descriptionHindi: query,
        androidApiMapping: "Intent.ACTION_VIEW",
        webUrl,
        webActionLabel: platform === "youtube" ? "YouTube पर खोलो" : "ब्राउज़र में खोलो",
        requiresConfirmation: true,
      };
    }
    case "open_app": {
      const appName = String(args.appName || "");
      return {
        id,
        name,
        args,
        titleHindi: `${appName} ऐप खोलने का आदेश`,
        descriptionHindi: "नेटिव Android ऐप (APK) इसे सीधे फोन पर खोलता है। ब्राउज़र में दूसरे Android ऐप्स नहीं खुलते।",
        androidApiMapping: "PackageManager.getLaunchIntentForPackage()",
        requiresConfirmation: true,
      };
    }
    case "control_device": {
      const action = String(args.action || "");
      const value = args.value !== undefined ? ` (${args.value}%)` : "";
      const apiMap: Record<string, string> = {
        flashlight_on: "CameraManager.setTorchMode(id, true)",
        flashlight_off: "CameraManager.setTorchMode(id, false)",
        volume_up: "AudioManager.adjustStreamVolume(ADJUST_RAISE)",
        volume_down: "AudioManager.adjustStreamVolume(ADJUST_LOWER)",
        volume_set: "AudioManager.setStreamVolume()",
        brightness_set: "Settings.System.putInt(SCREEN_BRIGHTNESS)",
        battery_status: "BatteryManager (ACTION_BATTERY_CHANGED)",
        open_wifi_settings: "Settings.ACTION_WIFI_SETTINGS",
        open_bluetooth_settings: "Settings.ACTION_BLUETOOTH_SETTINGS",
        open_display_settings: "Settings.ACTION_DISPLAY_SETTINGS",
        open_settings: "Settings.ACTION_SETTINGS",
      };
      return {
        id,
        name,
        args,
        titleHindi: `फोन कंट्रोल: ${action}${value}`,
        descriptionHindi: "यह असली हार्डवेयर कंट्रोल Android APK में चलता है। ब्राउज़र से सीधे टॉर्च/वॉल्यूम नहीं बदल सकते।",
        androidApiMapping: apiMap[action] || "Official Android System API",
        requiresConfirmation: true,
      };
    }
    case "set_alarm_or_timer": {
      const isTimer = String(args.type) === "timer";
      const label = String(args.label || "NAWAB AI");
      const detail = isTimer
        ? `${String(args.seconds ?? 60)} सेकंड — ${label}`
        : `${String(args.hour ?? 7)}:${String(args.minute ?? 0).padStart(2, "0")} — ${label}`;
      return {
        id,
        name,
        args,
        titleHindi: isTimer ? "टाइमर आदेश तैयार" : "अलार्म आदेश तैयार",
        descriptionHindi: `${detail} (Android APK में घड़ी ऐप खुलेगा)।`,
        androidApiMapping: isTimer ? "AlarmClock.ACTION_SET_TIMER" : "AlarmClock.ACTION_SET_ALARM",
        requiresConfirmation: true,
      };
    }
    default:
      return {
        id,
        name,
        args,
        titleHindi: name,
        descriptionHindi: JSON.stringify(args),
        androidApiMapping: "Android Action Handler",
        requiresConfirmation: true,
      };
  }
}

export function VoiceStudioView({
  darkMode,
  voiceName,
  languageMode,
  allowMemory,
  history,
  preferences,
  onLanguageChange,
  onAppendMessage,
  onClearHistory,
  onSaveNote,
  onSavePreference,
}: VoiceStudioViewProps) {
  const [status, setStatus] = useState<"idle" | "connecting" | "listening" | "speaking">("idle");
  const [audioLevel, setAudioLevel] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [liveUserText, setLiveUserText] = useState("");
  const [liveBotText, setLiveBotText] = useState("");
  const [textInput, setTextInput] = useState("");
  const [isSendingText, setIsSendingText] = useState(false);
  const [pendingActions, setPendingActions] = useState<PendingToolAction[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextStartTimeRef = useRef(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const userDraftRef = useRef("");
  const botDraftRef = useRef("");
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [history, liveUserText, liveBotText]);

  // Mid-session dynamic language switch via Gemini Live sendContextUpdate
  useEffect(() => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "language_mode", languageMode }));
    }
  }, [languageMode]);

  const clearScheduledPlayback = useCallback(() => {
    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch {
        // Ignore already stopped sources
      }
    });
    activeSourcesRef.current.clear();
    nextStartTimeRef.current = outputCtxRef.current ? outputCtxRef.current.currentTime : 0;
  }, []);

  const stopLiveSession = useCallback(() => {
    processorRef.current?.disconnect();
    processorRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    clearScheduledPlayback();
    inputCtxRef.current?.close().catch(() => {});
    inputCtxRef.current = null;
    outputCtxRef.current?.close().catch(() => {});
    outputCtxRef.current = null;
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setStatus("idle");
    setAudioLevel(0);
    setLiveUserText("");
    setLiveBotText("");
    userDraftRef.current = "";
    botDraftRef.current = "";
  }, [clearScheduledPlayback]);

  useEffect(() => () => stopLiveSession(), [stopLiveSession]);

  const playPcmChunk = useCallback((base64Audio: string) => {
    const outCtx = outputCtxRef.current;
    if (!outCtx) return;
    if (outCtx.state === "suspended") outCtx.resume().catch(() => {});
    const buffer = pcm24kBase64ToAudioBuffer(base64Audio, outCtx);
    const source = outCtx.createBufferSource();
    source.buffer = buffer;
    source.connect(outCtx.destination);
    const startAt = Math.max(outCtx.currentTime, nextStartTimeRef.current);
    source.start(startAt);
    nextStartTimeRef.current = startAt + buffer.duration;
    activeSourcesRef.current.add(source);
    setStatus("speaking");
    setAudioLevel(calculateRmsLevel(buffer.getChannelData(0)));
    source.onended = () => {
      activeSourcesRef.current.delete(source);
      if (activeSourcesRef.current.size === 0 && wsRef.current?.readyState === WebSocket.OPEN) {
        setStatus("listening");
      }
    };
  }, []);

  const startLiveSession = useCallback(async () => {
    setErrorMsg(null);
    setStatus("connecting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      inputCtxRef.current = inputCtx;
      outputCtxRef.current = outputCtx;
      nextStartTimeRef.current = outputCtx.currentTime;

      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(
        `${protocol}//${window.location.host}/api/live?voice=${encodeURIComponent(voiceName)}&lang=${encodeURIComponent(languageMode)}`
      );
      wsRef.current = ws;

      ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        if (msg.type === "ready") {
          setStatus("listening");
          if (preferences.length > 0) {
            const prefSummary =
              "उपयोगकर्ता की सहेजी गई पसंद:\n" +
              preferences.map((p) => `- ${p.key}: ${p.value}`).join("\n");
            ws.send(JSON.stringify({ type: "context", preferencesText: prefSummary, languageMode }));
          }
          const source = inputCtx.createMediaStreamSource(stream);
          const processor = inputCtx.createScriptProcessor(4096, 1, 1);
          processorRef.current = processor;
          source.connect(processor);
          processor.connect(inputCtx.destination);
          processor.onaudioprocess = (e) => {
            if (ws.readyState !== WebSocket.OPEN) return;
            const channelData = e.inputBuffer.getChannelData(0);
            if (activeSourcesRef.current.size === 0) setAudioLevel(calculateRmsLevel(channelData));
            ws.send(JSON.stringify({ type: "audio", data: float32ToPcm16Base64(channelData) }));
          };
        } else if (msg.type === "input_transcript" && msg.text) {
          userDraftRef.current += msg.text;
          setLiveUserText(userDraftRef.current);
        } else if (msg.type === "output_transcript" && msg.text) {
          botDraftRef.current += msg.text;
          setLiveBotText(botDraftRef.current);
        } else if (msg.type === "audio" && msg.data) {
          playPcmChunk(msg.data);
        } else if (msg.type === "interrupted") {
          clearScheduledPlayback();
          setStatus("listening");
        } else if (msg.type === "turn_complete") {
          if (userDraftRef.current.trim()) onAppendMessage("user", userDraftRef.current.trim());
          if (botDraftRef.current.trim()) onAppendMessage("assistant", botDraftRef.current.trim());
          userDraftRef.current = "";
          botDraftRef.current = "";
          setLiveUserText("");
          setLiveBotText("");
        } else if (msg.type === "tool_call" && Array.isArray(msg.calls)) {
          for (const call of msg.calls) {
            const args = (call.args || {}) as Record<string, unknown>;
            if (call.name === "save_note_or_reminder") {
              const isRem = String(args.type) === "reminder";
              onSaveNote(String(args.title || "नया नोट"), String(args.content || ""), isRem, args.dueTime ? String(args.dueTime) : undefined);
              onAppendMessage("action", isRem ? `रिमाइंडर सहेज दिया: ${String(args.title || "")}` : `नोट सहेज दिया: ${String(args.title || "")}`);
              ws.send(JSON.stringify({ type: "tool_response", responses: [{ id: call.id, name: call.name, response: { success: true, message: isRem ? "रिमाइंडर सेव हो गया।" : "नोट सेव हो गया।" } }] }));
            } else if (call.name === "save_user_preference") {
              if (!allowMemory) {
                ws.send(JSON.stringify({ type: "tool_response", responses: [{ id: call.id, name: call.name, response: { success: false, message: "मेमोरी अनुमति बंद है।" } }] }));
              } else {
                onSavePreference(String(args.key || "पसंद"), String(args.value || ""));
                onAppendMessage("action", `पसंद सेव की: ${String(args.key)} = ${String(args.value)}`);
                ws.send(JSON.stringify({ type: "tool_response", responses: [{ id: call.id, name: call.name, response: { success: true, message: "तारी पसंद याद रख ली है।" } }] }));
              }
            } else {
              setPendingActions((prev) => [buildToolDescriptor(String(call.id), String(call.name), args), ...prev]);
            }
          }
        } else if (msg.type === "error") {
          setErrorMsg(String(msg.message || "लाइव वॉइस कनेक्शन में दिक्कत आई।"));
          stopLiveSession();
        } else if (msg.type === "closed") {
          stopLiveSession();
        }
      };

      ws.onerror = () => {
        setErrorMsg("WebSocket कनेक्शन फेल हुआ। इंटरनेट चेक करके फिर से ट्राय करो।");
        stopLiveSession();
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      setErrorMsg(
        msg.toLowerCase().includes("permission") || msg.toLowerCase().includes("denied")
          ? "माइक की अनुमति नहीं मिली। ब्राउज़र में माइक चालू करो।"
          : "माइक्रोफ़ोन शुरू नहीं हो पाया।"
      );
      stopLiveSession();
    }
  }, [allowMemory, clearScheduledPlayback, languageMode, onAppendMessage, onSaveNote, onSavePreference, playPcmChunk, preferences, stopLiveSession, voiceName]);

  const handleResolveAction = (action: PendingToolAction, approved: boolean) => {
    const isHardwareOnly =
      action.name === "open_app" ||
      action.name === "control_device" ||
      action.name === "set_alarm_or_timer";
    const message = !approved
      ? `"${action.titleHindi}" रद्द कर दिया गया।`
      : isHardwareOnly
      ? `वेब प्रीव्यू में हार्डवेयर एक्शन (${action.androidApiMapping}) सीधे नहीं चलता। असली फोन कंट्रोल NAWAB AI Android APK में चलता है।`
      : `"${action.titleHindi}" की पुष्टि हो गई।`;
    onAppendMessage("action", message);
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: "tool_response",
          responses: [{ id: action.id, name: action.name, response: { success: approved && !isHardwareOnly, message } }],
        })
      );
    }
    setPendingActions((prev) => prev.filter((item) => item.id !== action.id));
  };

  const handleSendText = async (overrideText?: string) => {
    const text = (overrideText ?? textInput).trim();
    if (!text) return;
    setTextInput("");
    setErrorMsg(null);
    onAppendMessage("user", text);

    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "text", text }));
      return;
    }

    setIsSendingText(true);
    try {
      const resp = await fetch("/api/assistant/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: text, languageMode, preferences }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setErrorMsg(data.error || "जवाब नहीं मिल पाया।");
        onAppendMessage("error", data.error || "जवाब नहीं मिल पाया।");
      } else {
        onAppendMessage("assistant", data.reply);
      }
    } catch {
      const msg = "इंटरनेट बंद है या सर्वर से जुड़ नहीं पाया।";
      setErrorMsg(msg);
      onAppendMessage("error", msg);
    } finally {
      setIsSendingText(false);
    }
  };

  const statusText =
    status === "connecting"
      ? "NAWAB AI जुड़ रहा है..."
      : status === "speaking"
      ? "NAWAB AI बोल ते है — बीच में बोलके रोक सकते हो"
      : status === "listening"
      ? "सुन रहा हूँ — बोलो भाई!"
      : languageMode === "bawa"
      ? "तैयार — माइक दबाके पूछो, क्या कर ते है?"
      : languageMode === "gujarati"
      ? "તૈયાર — વાત કરવા માટે માઇક દબાવો"
      : "तैयार — बोलने के लिए माइक बटन दबाएं";

  return (
    <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
      {/* Left Focal Anchor */}
      <section className="flex flex-col justify-between rounded-2xl border border-[#DFD6C0] bg-white p-6 dark:border-[#2A2417] dark:bg-[#12110E] lg:col-span-5">
        <div>
          <p className="text-xs font-medium text-[#8A6510] dark:text-[#D4AF37]">
            {LANGUAGE_META[languageMode].label} · {voiceName} · छिपी रिकॉर्डिंग बंद
          </p>
          <h1
            className="mt-2 text-2xl font-bold tracking-tight text-[#14120D] dark:text-[#F3EBD6] sm:text-3xl"
            style={{ textWrap: "balance" }}
          >
            सलाम भाई, मैं NAWAB AI हूँ
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#5A523F] dark:text-[#B5A98A]">
            गुजरात की अपनी बावा हिंदी, गुजराती या हिंदी में आराम से बोलो — मने सब समझ में आता है। कॉल या WhatsApp से पहले हमेशा तेरी पुष्टि ली जाती है।
          </p>

          {/* Interactive Language Switcher */}
          <div className="mt-4 flex items-center gap-1 rounded-xl border border-[#E6DEC9] bg-[#F5F1E7] p-1 dark:border-[#2A2417] dark:bg-[#0A0907]">
            {(["bawa", "gujarati", "hindi"] as LanguageMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onLanguageChange(mode)}
                className={`flex-1 whitespace-nowrap rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors ${
                  languageMode === mode
                    ? "bg-[#D4AF37] text-[#0A0803] shadow-sm"
                    : "text-[#5A523F] hover:text-[#14120D] dark:text-[#B5A98A] dark:hover:text-[#F3EBD6]"
                }`}
              >
                {LANGUAGE_META[mode].label}
              </button>
            ))}
          </div>
        </div>

        <div className="my-7 flex flex-col items-center">
          <AudioWaveform
            level={audioLevel}
            active={status === "listening" || status === "speaking"}
            speaking={status === "speaking"}
            darkMode={darkMode}
          />

          <button
            type="button"
            onClick={status === "idle" ? startLiveSession : stopLiveSession}
            aria-label={status === "idle" ? "वॉइस बातचीत शुरू करो" : "वॉइस बातचीत रोको"}
            className={`mt-6 flex h-24 w-24 items-center justify-center rounded-full transition-transform duration-150 focus-visible:outline-none focus-visible:ring-4 active:scale-95 ${
              status === "idle"
                ? "bg-[#9A7418] text-white hover:bg-[#826112] focus-visible:ring-[#D4AF37]/40 dark:bg-[#D4AF37] dark:text-[#090805] dark:hover:bg-[#E0BE4F]"
                : "bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-500/40"
            }`}
          >
            {status === "idle" ? <Mic className="h-10 w-10" /> : <Square className="h-9 w-9 fill-current" />}
          </button>

          <p className="mt-4 text-center text-sm font-medium text-[#2A2418] dark:text-[#E8DFC5]">
            {statusText}
          </p>

          {errorMsg && (
            <div className="mt-4 flex w-full items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>

        <div className="border-t border-[#E6DEC9] pt-4 dark:border-[#2A2417]">
          <p className="text-xs font-medium text-[#6C634E] dark:text-[#A49777]">बोलके या क्लिक करके आज़माओ</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {SAMPLE_BY_MODE[languageMode].slice(0, 3).map((cmd) => (
              <button
                key={cmd}
                type="button"
                onClick={() => handleSendText(cmd)}
                className="rounded-lg border border-[#E2D9C2] bg-[#FAF8F3] px-3 py-1.5 text-left text-xs text-[#2B2518] transition-colors hover:border-[#9A7418] dark:border-[#2F281A] dark:bg-[#0B0A08] dark:text-[#DFD5BC] dark:hover:border-[#D4AF37]"
              >
                {cmd}
              </button>
            ))}
          </div>
          <p className="mt-3 flex items-center gap-1.5 text-xs text-[#6C634E] dark:text-[#968A6E]">
            <Smartphone className="h-3.5 w-3.5 shrink-0" />
            <span>टॉर्च, वॉल्यूम, ब्राइटनेस व डायलर जैसे कंट्रोल Android APK में चलते हैं।</span>
          </p>
        </div>
      </section>

      {/* Right Column: History & Confirmation */}
      <section className="flex min-h-[540px] flex-col rounded-2xl border border-[#DFD6C0] bg-white dark:border-[#2A2417] dark:bg-[#12110E] lg:col-span-7">
        <div className="flex items-center justify-between border-b border-[#E6DEC9] px-5 py-3.5 dark:border-[#2A2417]">
          <div>
            <h2 className="text-base font-semibold text-[#14120D] dark:text-[#F3EBD6]">
              बातचीत इतिहास और आदेश पुष्टि
            </h2>
            <p className="text-xs text-[#6C634E] dark:text-[#A49777]">
              {history.length} संदेश · स्थानीय रूप से सहेजा गया
            </p>
          </div>
          {history.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-medium text-[#5A523F] transition-colors hover:bg-[#F2EDE0] hover:text-red-600 dark:text-[#B5A98A] dark:hover:bg-[#1F1C15] dark:hover:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>साफ़ करो</span>
            </button>
          )}
        </div>

        {pendingActions.length > 0 && (
          <div className="space-y-3 border-b border-[#E6DEC9] bg-[#FBF6E6] p-4 dark:border-[#2A2417] dark:bg-[#1B170D]">
            {pendingActions.map((act) => (
              <div
                key={act.id}
                className="rounded-xl border border-[#D4AF37]/60 bg-white p-4 dark:bg-[#12100B]"
              >
                <h3 className="text-sm font-semibold text-[#14120D] dark:text-[#F3EBD6]">
                  {act.titleHindi}
                </h3>
                <p className="mt-1 text-xs text-[#5A523F] dark:text-[#C5B998]">{act.descriptionHindi}</p>
                <p className="mt-1.5 font-mono text-[11px] text-[#8A6510] dark:text-[#D4AF37]">
                  Android API: {act.androidApiMapping}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {act.webUrl ? (
                    <a
                      href={act.webUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => handleResolveAction(act, true)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#9A7418] px-3.5 py-2 text-xs font-semibold text-white dark:bg-[#D4AF37] dark:text-[#0A0803]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>{act.webActionLabel || "खोलो"}</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleResolveAction(act, true)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#9A7418] px-3.5 py-2 text-xs font-semibold text-white dark:bg-[#D4AF37] dark:text-[#0A0803]"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>समझ गया (APK में चलेगा)</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleResolveAction(act, false)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#D4CAB0] px-3.5 py-2 text-xs font-medium text-[#3D3524] hover:bg-[#F3EEE2] dark:border-[#3A3222] dark:text-[#CFC3A3] dark:hover:bg-[#1E1B13]"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>रद्द करो</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {history.length === 0 && !liveUserText && !liveBotText ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <Volume2 className="h-9 w-9 text-[#C7B992] dark:text-[#4D4430]" />
              <p className="mt-3 text-sm font-medium text-[#3D3524] dark:text-[#DDD2B6]">
                अभी कोई बात नहीं हुई है
              </p>
              <p className="mt-1 max-w-sm text-xs text-[#6C634E] dark:text-[#968A6E]">
                बावा हिंदी में पूछो — "क्या कर ते है?" या "खाना खाया के?" — माइक बटन दबाओ या नीचे लिखो।
              </p>
            </div>
          ) : (
            <>
              {history.map((entry) => {
                const isUser = entry.role === "user";
                const isAction = entry.role === "action";
                const isErr = entry.role === "error";
                return (
                  <div key={entry.id} className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}>
                    <span className="mb-1 text-[11px] font-medium text-[#6C634E] dark:text-[#9E9172]">
                      {isUser ? "तू" : isAction ? "आदेश स्थिति" : isErr ? "त्रुटि" : "NAWAB AI"} ·{" "}
                      <span className="tabular-nums">
                        {new Date(entry.timestamp).toLocaleTimeString("hi-IN", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </span>
                    <div
                      className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                        isUser
                          ? "bg-[#9A7418] text-white dark:bg-[#D4AF37] dark:text-[#0B0905] dark:font-medium"
                          : isAction
                          ? "border border-[#D4AF37]/40 bg-[#FBF6E6] text-[#5C440D] dark:border-[#6B561B] dark:bg-[#1B170C] dark:text-[#EED894]"
                          : isErr
                          ? "border border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                          : "border border-[#E6DEC9] bg-[#FAF8F3] text-[#14120D] dark:border-[#2A2417] dark:bg-[#0B0A08] dark:text-[#F3EBD6]"
                      }`}
                    >
                      {entry.text}
                    </div>
                  </div>
                );
              })}

              {liveUserText && (
                <div className="flex flex-col items-end">
                  <span className="mb-1 text-[11px] text-[#8A6510] dark:text-[#D4AF37]">तू (सुन रहा हूँ...)</span>
                  <div className="max-w-[85%] rounded-2xl bg-[#D4AF37]/90 px-4 py-2.5 text-sm font-medium text-[#0B0905]">
                    {liveUserText}
                  </div>
                </div>
              )}

              {liveBotText && (
                <div className="flex flex-col items-start">
                  <span className="mb-1 text-[11px] text-[#8A6510] dark:text-[#E8C967]">NAWAB AI (बोल ते है...)</span>
                  <div className="max-w-[85%] rounded-2xl border border-[#E6DEC9] bg-[#FAF8F3] px-4 py-2.5 text-sm text-[#14120D] dark:border-[#2A2417] dark:bg-[#0B0A08] dark:text-[#F3EBD6]">
                    {liveBotText}
                  </div>
                </div>
              )}

              {isSendingText && (
                <p className="text-xs text-[#8A6510] dark:text-[#C5B998]">NAWAB AI सोच रहा है...</p>
              )}
              <div ref={transcriptEndRef} />
            </>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendText();
          }}
          className="flex items-center gap-2 border-t border-[#E6DEC9] p-3 dark:border-[#2A2417]"
        >
          <input
            type="text"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder="बावा हिंदी, गुजराती या हिंदी में लिखो..."
            className="min-h-[44px] flex-1 rounded-xl border border-[#E2D9C2] bg-[#FAF8F3] px-4 text-sm text-[#14120D] placeholder:text-[#8E8267] focus:border-[#D4AF37] focus:outline-none dark:border-[#2F281A] dark:bg-[#0B0A08] dark:text-[#F3EBD6] dark:placeholder:text-[#756A50]"
          />
          <button
            type="submit"
            disabled={!textInput.trim() || isSendingText}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#9A7418] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#826112] disabled:opacity-50 dark:bg-[#D4AF37] dark:text-[#0A0803] dark:hover:bg-[#E0BE4F]"
          >
            <Send className="h-4 w-4" />
            <span>भेजो</span>
          </button>
        </form>
      </section>
    </div>
  );
}
