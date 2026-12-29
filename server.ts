import "dotenv/config";
import express from "express";
import http from "http";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { WebSocketServer, WebSocket } from "ws";
import JSZip from "jszip";
import { GoogleGenAI, Modality, Type } from "@google/genai";
import type { FunctionDeclaration, LiveServerMessage } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ANDROID_ROOT = path.resolve(__dirname, "android-nawab-ai");

// Standard Interactions API client
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

// Dedicated v1beta Live API client (required for BidiGenerateContent)
const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

type LanguageMode = "bawa" | "gujarati" | "hindi";

function normalizeLanguageMode(value: unknown): LanguageMode {
  if (value === "gujarati" || value === "hindi" || value === "bawa") return value;
  return "bawa";
}

function buildNawabSystemInstruction(mode: LanguageMode, preferencesText = ""): string {
  const languageRules =
    mode === "bawa"
      ? `भाषा और अंदाज़ (डिफ़ॉल्ट: बावा हिंदी / Bawa Hindi — गुजरात में बोली जाने वाली गुजराती-प्रभावित स्थानीय हिंदी):
- उपयोगकर्ता बावा हिंदी, गुजराती, हिंदी और हिंग्लिश चारों में बोल सकते हैं; उनके लोकल एक्सेंट और उच्चारण को सहजता से समझें।
- हमेशा प्राकृतिक, दोस्ताना, सरल और आदरपूर्ण बावा हिंदी में ही जवाब दें (जब तक उपयोगकर्ता खुद शुद्ध हिंदी या गुजराती में न पूछे)।
- बावा हिंदी के प्राकृतिक भाव (ये केवल उदाहरण हैं, कोई फिक्स डिक्शनरी नहीं — ऐसे स्वाभाविक स्थानीय बदलाव खुद समझें और बोलें):
  • "क्या कर रहे हो?" → "क्या कर ते है?"
  • "कहाँ जा रहे हो?" → "किधर जा ते है?"
  • "खाना खाया?" → "खाना खाया के?"
  • "मुझे नहीं पता" → "मने खबर नहीं."
  • "मेरे पास आओ" → "मारे पास आओ."
  • "तुम क्या कर रहे हो?" → "तू क्या कर ते है?"
  • "अभी आता हूँ" → "अभी आवूँ हूँ."
- अगर उपयोगकर्ता बावा हिंदी में बात करे तो ज़बरदस्ती शुद्ध या किताबी हिंदी मत बोलो — उसी के जैसे आसान, आत्मीय अंदाज़ में जवाब दो।
- कभी भी उपयोगकर्ता के उच्चारण या बोली का मज़ाक न उड़ाओ। हमेशा अपनापन और सम्मान रखो।
- आवाज़ के लिए वाक्य छोटे और बोलचाल वाले रखो।`
      : mode === "gujarati"
      ? `ભાષા અને અંદાજ (ગુજરાતી / Gujarati):
- વપરાશકર્તા ગુજરાતી, બાવા હિન્દી, હિન્દી અને હિંગ્લિશમાં બોલી શકે છે — દરેકને સરળતાથી સમજો.
- હંમેશા સરળ, મીઠી, મિત્રતાપૂર્ણ અને આદરપૂર્ણ ગુજરાતીમાં જવાબ આપો.
- ક્યારેય કોઈના ઉચ્ચાર કે બોલીની મજાક ન ઉડાવો. અવાજ માટે ટૂંકા અને સ્વાભાવિક વાક્યો બોલો.`
      : `भाषा और अंदाज़ (सामान्य हिंदी / Standard Hindi):
- उपयोगकर्ता सामान्य हिंदी, बावा हिंदी, गुजराती या हिंग्लिश में बोल सकते हैं — सब सहजता से समझें।
- यदि उपयोगकर्ता बावा हिंदी में बात करे तो सम्मानपूर्वक समझकर स्पष्ट, सरल और दोस्ताना हिंदी में उत्तर दें (या उनकी पसंद के अनुसार उसी शैली में)।
- कभी भी किसी के उच्चारण या बोली का मज़ाक न उड़ाएँ। आवाज़ के लिए छोटे और सहज वाक्य बोलें।`;

  return `आप "NAWAB AI" हैं — एक बुद्धिमान, दोस्ताना, भरोसेमंद और आदरपूर्ण व्यक्तिगत Android AI वॉइस असिस्टेंट।

${languageRules}

सुरक्षा और ईमानदारी के नियम (अनिवार्य):
1. कॉल करने, SMS या WhatsApp संदेश भेजने से पहले हमेशा उपयोगकर्ता से अनुमति मांगें — बिना पुष्टि कभी भेजने का दावा न करें।
2. जब भी आप किसी फोन एक्शन टूल (open_app, control_device, set_alarm_or_timer, prepare_call, prepare_message, search_web_or_youtube, save_note_or_reminder, save_user_preference) को कॉल करें, तो केवल तभी "हो गया" कहें जब टूल का वास्तविक परिणाम सफलता दिखाए।
3. वेब प्रीव्यू में हार्डवेयर कमांड (टॉर्च, वॉल्यूम, ब्राइटनेस, अलार्म, डायलर) सीधे नहीं चल सकते — ईमानदारी से बताएं कि यह कमांड तैयार हो गया है और असली फोन कंट्रोल NAWAB AI Android ऐप (APK) में चलता है।
4. कभी भी छिपकर रिकॉर्डिंग, पेमेंट, फाइल डिलीट या सुरक्षा सेटिंग बदलने का काम न करें।
5. उपयोगकर्ता की पसंद (preferences), नोट्स और रिमाइंडर केवल उनकी सहमति से सहेजें।${preferencesText ? `\n\n${preferencesText}` : ""}`;
}

const NAWAB_TOOLS: FunctionDeclaration[] = [
  {
    name: "open_app",
    description: "Opens an Android app such as WhatsApp, YouTube, Chrome, Camera, Gallery, Settings, Maps, Clock, or Phone.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        appName: { type: Type.STRING, description: "Target app name e.g. whatsapp, youtube, chrome, camera, gallery, settings" },
      },
      required: ["appName"],
    },
  },
  {
    name: "control_device",
    description: "Controls supported Android device hardware/settings (flashlight, volume, brightness, battery info, Wi-Fi, Bluetooth, display settings).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          description: "One of: flashlight_on, flashlight_off, volume_up, volume_down, volume_set, brightness_set, battery_status, open_wifi_settings, open_bluetooth_settings, open_display_settings, open_settings",
        },
        value: { type: Type.NUMBER, description: "Optional percentage 0-100 for volume_set or brightness_set" },
      },
      required: ["action"],
    },
  },
  {
    name: "set_alarm_or_timer",
    description: "Sets an alarm or countdown timer via Android AlarmClock API.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        type: { type: Type.STRING, description: "alarm or timer" },
        label: { type: Type.STRING, description: "Short label" },
        hour: { type: Type.NUMBER, description: "Hour 0-23 for alarm" },
        minute: { type: Type.NUMBER, description: "Minute 0-59 for alarm" },
        seconds: { type: Type.NUMBER, description: "Duration in seconds for timer" },
      },
      required: ["type"],
    },
  },
  {
    name: "prepare_call",
    description: "Prepares a phone call in the Android dialer. Always requires explicit user confirmation before calling.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        contactName: { type: Type.STRING, description: "Contact name if provided" },
        phoneNumber: { type: Type.STRING, description: "Phone number if provided" },
      },
      required: ["contactName"],
    },
  },
  {
    name: "prepare_message",
    description: "Prepares a WhatsApp or SMS message draft. Always requires explicit user confirmation before sending.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        platform: { type: Type.STRING, description: "whatsapp or sms" },
        recipient: { type: Type.STRING, description: "Contact name or phone number" },
        message: { type: Type.STRING, description: "Message text" },
      },
      required: ["platform", "recipient", "message"],
    },
  },
  {
    name: "search_web_or_youtube",
    description: "Searches Google, searches YouTube videos, or opens a website URL.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        platform: { type: Type.STRING, description: "google, youtube, or url" },
        queryOrUrl: { type: Type.STRING, description: "Search query or full https URL" },
      },
      required: ["platform", "queryOrUrl"],
    },
  },
  {
    name: "save_note_or_reminder",
    description: "Saves a personal note or reminder for the user.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        type: { type: Type.STRING, description: "note or reminder" },
        title: { type: Type.STRING, description: "Short title" },
        content: { type: Type.STRING, description: "Full details" },
        dueTime: { type: Type.STRING, description: "Optional due date/time text" },
      },
      required: ["type", "title", "content"],
    },
  },
  {
    name: "save_user_preference",
    description: "Saves a personal user preference when the user explicitly asks to remember it.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        key: { type: Type.STRING, description: "Preference label" },
        value: { type: Type.STRING, description: "Preference value" },
      },
      required: ["key", "value"],
    },
  },
];

interface AndroidFileEntry {
  path: string;
  size: number;
  category: string;
}

function classifyAndroidFile(relPath: string): string {
  if (relPath.endsWith(".kt")) {
    if (relPath.includes("/ui/")) return "UI (Compose)";
    if (relPath.includes("/live/") || relPath.includes("/voice/")) return "Voice & Gemini Live";
    if (relPath.includes("/control/")) return "Phone Control";
    if (relPath.includes("/service/")) return "Android Services";
    if (relPath.includes("/data/")) return "Database & Security";
    if (relPath.includes("/youtube/")) return "YouTube API";
    return "Kotlin Core";
  }
  if (relPath.endsWith(".gradle.kts") || relPath.endsWith(".toml") || relPath.endsWith(".properties")) {
    return "Gradle & Build";
  }
  if (relPath.endsWith(".xml")) return "Manifest & Resources";
  return "Documentation";
}

function listAndroidFilesRecursive(dir: string, baseDir: string = dir): AndroidFileEntry[] {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const results: AndroidFileEntry[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listAndroidFilesRecursive(full, baseDir));
    } else if (entry.isFile()) {
      const rel = path.relative(baseDir, full).split(path.sep).join("/");
      const stat = fs.statSync(full);
      results.push({ path: rel, size: stat.size, category: classifyAndroidFile(rel) });
    }
  }
  return results.sort((a, b) => a.path.localeCompare(b.path));
}

function safeResolveAndroidPath(relPath: string): string | null {
  if (!relPath || relPath.includes("\0")) return null;
  const resolved = path.resolve(ANDROID_ROOT, relPath);
  const rootWithSep = ANDROID_ROOT.endsWith(path.sep) ? ANDROID_ROOT : ANDROID_ROOT + path.sep;
  if (!resolved.startsWith(rootWithSep)) return null;
  return resolved;
}

const ALLOWED_VOICES = new Set(["Zephyr", "Kore", "Puck", "Charon", "Fenrir", "Aoede"]);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "2mb" }));

  // 1. List all NAWAB AI Android Kotlin/Compose project files on disk
  app.get("/api/android/files", (_req, res) => {
    try {
      const files = listAndroidFilesRecursive(ANDROID_ROOT);
      res.json({ projectName: "NAWAB AI (Android Kotlin + Compose)", fileCount: files.length, files });
    } catch (err) {
      console.error("Failed to list Android files:", err);
      res.status(500).json({ error: "Android प्रोजेक्ट फ़ाइलें पढ़ी नहीं जा सकीं।" });
    }
  });

  // 2. Read a single Android source file securely
  app.get("/api/android/file", (req, res) => {
    try {
      const relPath = typeof req.query.path === "string" ? req.query.path : "";
      const safePath = safeResolveAndroidPath(relPath);
      if (!safePath || !fs.existsSync(safePath) || !fs.statSync(safePath).isFile()) {
        res.status(404).json({ error: "फ़ाइल नहीं मिली।" });
        return;
      }
      const content = fs.readFileSync(safePath, "utf-8");
      res.json({ path: relPath, content });
    } catch (err) {
      console.error("Failed to read Android file:", err);
      res.status(500).json({ error: "फ़ाइल पढ़ने में त्रुटि हुई।" });
    }
  });

  // 3. Download real ZIP archive of NAWAB-AI-Android
  app.get("/api/android/download", async (_req, res) => {
    try {
      const files = listAndroidFilesRecursive(ANDROID_ROOT);
      if (files.length === 0) {
        res.status(404).json({ error: "Android प्रोजेक्ट फ़ाइलें उपलब्ध नहीं हैं।" });
        return;
      }
      const zip = new JSZip();
      const folder = zip.folder("NAWAB-AI-Android");
      if (!folder) {
        res.status(500).json({ error: "ZIP बनाने में समस्या आई।" });
        return;
      }
      for (const f of files) {
        const safePath = safeResolveAndroidPath(f.path);
        if (safePath && fs.existsSync(safePath)) {
          folder.file(f.path, fs.readFileSync(safePath));
        }
      }
      const buffer = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
      res.setHeader("Content-Type", "application/zip");
      res.setHeader("Content-Disposition", 'attachment; filename="NAWAB-AI-Android.zip"');
      res.setHeader("Content-Length", String(buffer.length));
      res.send(buffer);
    } catch (err) {
      console.error("ZIP download failed:", err);
      res.status(500).json({ error: "ZIP डाउनलोड बनाने में त्रुटि हुई।" });
    }
  });

  // 4. YouTube Studio AI Generator (Real Gemini Interactions API)
  app.post("/api/youtube/generate", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({ error: "सर्वर पर GEMINI_API_KEY कॉन्फ़िगर नहीं है। Settings > Secrets जांचें।" });
        return;
      }
      const topic = typeof req.body?.topic === "string" ? req.body.topic.trim() : "";
      const language = typeof req.body?.language === "string" ? req.body.language : "Bawa Hindi (Gujarat style)";
      const format = typeof req.body?.format === "string" ? req.body.format : "Long Video (8-10 min)";
      const tone = typeof req.body?.tone === "string" ? req.body.tone : "दोस्ताना और ऊर्जावान";

      if (!topic || topic.length > 500) {
        res.status(400).json({ error: "कृपया 1 से 500 अक्षरों का YouTube विषय लिखें।" });
        return;
      }

      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        system_instruction:
          "You are an expert Indian & Gujarati YouTube creator strategist for NAWAB AI. Respect local Bawa Hindi (Gujarati-influenced Hindi), Gujarati, Hindi, and Hinglish naturally without mocking any dialect. Write original, honest, engaging video plans without misleading clickbait.",
        input: `Topic: ${topic}\nLanguage: ${language}\nFormat: ${format}\nTone: ${tone}\n\nGenerate 5 strong titles, a 15-second opening hook, a complete structured script, an SEO-friendly description, and 10 relevant hashtags.`,
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              titles: {
                type: "array",
                items: { type: "string" },
                description: "5 compelling, accurate YouTube video titles",
              },
              hook: { type: "string", description: "Opening 15-second spoken hook" },
              script: { type: "string", description: "Complete structured voiceover script with clear section breaks" },
              description: { type: "string", description: "SEO-optimized YouTube description with chapter suggestions" },
              hashtags: {
                type: "array",
                items: { type: "string" },
                description: "10 relevant hashtags starting with #",
              },
            },
            required: ["titles", "hook", "script", "description", "hashtags"],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: "Gemini से कोई उत्तर प्राप्त नहीं हुआ। कृपया पुनः प्रयास करें।" });
        return;
      }
      const parsed = JSON.parse(raw);
      res.json(parsed);
    } catch (err: unknown) {
      console.error("YouTube generation error:", err);
      const message = err instanceof Error ? err.message : "Unknown error";
      if (message.includes("403") || message.includes("API_KEY")) {
        res.status(403).json({ error: "API कुंजी अमान्य है। कृपया Settings > Secrets जांचें।" });
        return;
      }
      if (message.includes("429") || message.includes("RESOURCE_EXHAUSTED")) {
        res.status(429).json({ error: "कोटा सीमा पार हो गई है। कृपया थोड़ी देर बाद प्रयास करें।" });
        return;
      }
      res.status(500).json({ error: "स्क्रिप्ट जनरेट करने में समस्या आई। कृपया पुनः प्रयास करें।" });
    }
  });

  // 5. Text Assistant Q&A matching selected Bawa Hindi / Gujarati / Hindi mode
  app.post("/api/assistant/ask", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({ error: "सर्वर पर GEMINI_API_KEY कॉन्फ़िगर नहीं है। Settings > Secrets जांचें।" });
        return;
      }
      const prompt = typeof req.body?.prompt === "string" ? req.body.prompt.trim() : "";
      const languageMode = normalizeLanguageMode(req.body?.languageMode);
      const preferences = Array.isArray(req.body?.preferences) ? req.body.preferences : [];
      if (!prompt || prompt.length > 2000) {
        res.status(400).json({ error: "कृपया अपना प्रश्न या आदेश लिखें।" });
        return;
      }
      const prefText = preferences
        .slice(0, 20)
        .map((p: { key?: string; value?: string }) => `- ${String(p?.key ?? "")}: ${String(p?.value ?? "")}`)
        .join("\n");

      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        system_instruction: buildNawabSystemInstruction(
          languageMode,
          prefText ? `उपयोगकर्ता की सहेजी गई पसंद:\n${prefText}` : ""
        ),
        input: prompt,
        generation_config: { thinking_level: "low" },
        store: false,
      });

      const reply = interaction.output_text?.trim();
      if (!reply) {
        res.status(502).json({ error: "उत्तर प्राप्त नहीं हुआ। कृपया पुनः प्रयास करें।" });
        return;
      }
      res.json({ reply });
    } catch (err) {
      console.error("Assistant text error:", err);
      res.status(500).json({ error: "NAWAB AI से संपर्क नहीं हो पाया। इंटरनेट कनेक्शन जांचें।" });
    }
  });

  // HTTP server + WebSocket bridge for Gemini Live API
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: "/api/live" });

  wss.on("connection", async (clientWs: WebSocket, req) => {
    let closedByClient = false;
    let liveSession: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;

    const sendSafe = (payload: Record<string, unknown>) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    if (!process.env.GEMINI_API_KEY) {
      sendSafe({
        type: "error",
        message: "सर्वर पर GEMINI_API_KEY उपलब्ध नहीं है। Settings > Secrets जांचें।",
      });
      clientWs.close();
      return;
    }

    const url = new URL(req.url || "/api/live", "http://localhost");
    const requestedVoice = url.searchParams.get("voice") || "Zephyr";
    const voiceName = ALLOWED_VOICES.has(requestedVoice) ? requestedVoice : "Zephyr";
    let currentLangMode = normalizeLanguageMode(url.searchParams.get("lang"));
    let currentPrefsText = "";

    try {
      liveSession = await liveAi.live.connect({
        model: "gemini-4-live",
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          tools: [{ functionDeclarations: NAWAB_TOOLS }],
          systemInstruction: buildNawabSystemInstruction(currentLangMode),
        },
        callbacks: {
          onopen: () => {
            sendSafe({ type: "ready", voiceName, languageMode: currentLangMode, model: "gemini-4-live" });
          },
          onmessage: (message: LiveServerMessage) => {
            const content = message.serverContent;
            if (content?.inputTranscription?.text) {
              sendSafe({ type: "input_transcript", text: content.inputTranscription.text });
            }
            if (content?.outputTranscription?.text) {
              sendSafe({ type: "output_transcript", text: content.outputTranscription.text });
            }
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                sendSafe({ type: "audio", data: part.inlineData.data });
              }
            }
            if (content?.interrupted) {
              sendSafe({ type: "interrupted" });
            }
            if (content?.turnComplete) {
              sendSafe({ type: "turn_complete" });
            }
            if (message.toolCall?.functionCalls?.length) {
              sendSafe({
                type: "tool_call",
                calls: message.toolCall.functionCalls.map((fc) => ({
                  id: fc.id,
                  name: fc.name,
                  args: fc.args ?? {},
                })),
              });
            }
          },
          onerror: (err: unknown) => {
            console.error("Gemini Live error:", err);
            sendSafe({
              type: "error",
              message: "Gemini Live सत्र में त्रुटि आई। कृपया इंटरनेट कनेक्शन जांचकर पुनः कनेक्ट करें।",
            });
          },
          onclose: () => {
            if (!closedByClient) {
              sendSafe({ type: "closed", message: "लाइव वॉइस सत्र बंद हो गया।" });
            }
          },
        },
      });
    } catch (err) {
      console.error("Failed to connect Gemini Live:", err);
      sendSafe({
        type: "error",
        message: "Gemini Live API से कनेक्शन नहीं हो सका। कृपया पुनः प्रयास करें।",
      });
      clientWs.close();
      return;
    }

    clientWs.on("message", (raw) => {
      if (!liveSession) return;
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.type === "audio" && typeof msg.data === "string") {
          liveSession.sendRealtimeInput({
            audio: { data: msg.data, mimeType: "audio/pcm;rate=16000" },
          });
        } else if (msg.type === "text" && typeof msg.text === "string" && msg.text.trim()) {
          liveSession.sendRealtimeInput({ text: msg.text.trim() });
        } else if (msg.type === "tool_response" && Array.isArray(msg.responses)) {
          liveSession.sendToolResponse({
            functionResponses: msg.responses.map(
              (r: { id: string; name: string; response: Record<string, unknown> }) => ({
                id: r.id,
                name: r.name,
                response: r.response,
              })
            ),
          });
        } else if (msg.type === "context") {
          if (typeof msg.preferencesText === "string") {
            currentPrefsText = msg.preferencesText;
          }
          if (msg.languageMode) {
            currentLangMode = normalizeLanguageMode(msg.languageMode);
          }
          liveSession.sendContextUpdate({
            systemInstruction: buildNawabSystemInstruction(currentLangMode, currentPrefsText),
          });
        } else if (msg.type === "language_mode") {
          currentLangMode = normalizeLanguageMode(msg.languageMode);
          liveSession.sendContextUpdate({
            systemInstruction: buildNawabSystemInstruction(currentLangMode, currentPrefsText),
          });
          sendSafe({ type: "language_updated", languageMode: currentLangMode });
        }
      } catch (err) {
        console.error("Invalid client WS message:", err);
      }
    });

    clientWs.on("close", () => {
      closedByClient = true;
      try {
        liveSession?.close();
      } catch {
        // Ignore close errors
      }
      liveSession = null;
    });
  });

  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  const port = Number(process.env.PORT || 3000);
  server.listen(port, "0.0.0.0", () => {
    console.log(`NAWAB AI server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error("Server failed to start:", err);
  process.exit(1);
});
