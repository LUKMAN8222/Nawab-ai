package com.nawab.ai.live

import android.util.Base64
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.TimeUnit

data class LiveToolCall(
    val id: String,
    val name: String,
    val args: JSONObject
)

interface GeminiLiveListener {
    fun onReady()
    fun onAudioChunk24k(pcmBytes: ByteArray)
    fun onInputTranscript(text: String)
    fun onOutputTranscript(text: String)
    fun onInterrupted()
    fun onTurnComplete()
    fun onToolCall(calls: List<LiveToolCall>)
    fun onError(messageHindi: String)
    fun onClosed()
}

class GeminiLiveClient(
    private val apiKey: String,
    private val model: String = "models/gemini-4-live",
    private val voiceName: String = "Zephyr",
    private val systemInstruction: String,
    private val listener: GeminiLiveListener
) {
    private val httpClient = OkHttpClient.Builder()
        .readTimeout(0, TimeUnit.MILLISECONDS)
        .pingInterval(20, TimeUnit.SECONDS)
        .build()

    private var webSocket: WebSocket? = null
    @Volatile
    private var isConnected = false

    fun connect() {
        if (apiKey.isBlank()) {
            listener.onError("GEMINI_API_KEY मने मिली नहीं। कृपया local.properties में कुंजी डालकर ऐप फिर बिल्ड करो।")
            return
        }
        val url = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=$apiKey"
        val request = Request.Builder().url(url).build()

        webSocket = httpClient.newWebSocket(request, object : WebSocketListener() {
            override fun onOpen(webSocket: WebSocket, response: Response) {
                isConnected = true
                sendSetupMessage(webSocket)
            }

            override fun onMessage(webSocket: WebSocket, text: String) {
                handleServerJson(text)
            }

            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                isConnected = false
                val msg = when {
                    t.message?.contains("Unable to resolve host", ignoreCase = true) == true ->
                        "इंटरनेट बंद है भाई। डेटा या Wi-Fi चालू करो।"
                    response?.code == 403 || response?.code == 400 ->
                        "API कुंजी काम नहीं कर ते है (${response.code})। local.properties चेक करो।"
                    else ->
                        "Gemini Live कनेक्शन में दिक्कत आई: ${t.localizedMessage ?: "अज्ञात समस्या"}"
                }
                listener.onError(msg)
            }

            override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
                isConnected = false
                listener.onClosed()
            }
        })
    }

    private fun sendSetupMessage(ws: WebSocket) {
        val setup = JSONObject()
            .put("model", model)
            .put(
                "generationConfig",
                JSONObject()
                    .put("responseModalities", JSONArray().put("AUDIO"))
                    .put(
                        "speechConfig",
                        JSONObject().put(
                            "voiceConfig",
                            JSONObject().put(
                                "prebuiltVoiceConfig",
                                JSONObject().put("voiceName", voiceName)
                            )
                        )
                    )
            )
            .put("inputAudioTranscription", JSONObject())
            .put("outputAudioTranscription", JSONObject())
            .put(
                "systemInstruction",
                JSONObject().put(
                    "parts",
                    JSONArray().put(JSONObject().put("text", systemInstruction))
                )
            )
            .put("tools", JSONArray().put(JSONObject().put("functionDeclarations", buildToolDeclarations())))

        ws.send(JSONObject().put("setup", setup).toString())
    }

    private fun buildToolDeclarations(): JSONArray = JSONArray()
        .put(fnDecl("open_app", "Launch WhatsApp, YouTube, Chrome, Camera, Gallery, Settings, Maps, or Dialer.", JSONObject().put("appName", JSONObject().put("type", "STRING")), listOf("appName")))
        .put(fnDecl("control_device", "Control flashlight, volume, brightness, battery info, Wi-Fi, Bluetooth, display settings, or read notifications.", JSONObject().put("action", JSONObject().put("type", "STRING")).put("value", JSONObject().put("type", "NUMBER")), listOf("action")))
        .put(fnDecl("set_alarm_or_timer", "Set alarm or countdown timer via AlarmClock API.", JSONObject().put("type", JSONObject().put("type", "STRING")).put("label", JSONObject().put("type", "STRING")).put("hour", JSONObject().put("type", "NUMBER")).put("minute", JSONObject().put("type", "NUMBER")).put("seconds", JSONObject().put("type", "NUMBER")), listOf("type")))
        .put(fnDecl("prepare_call", "Find contact and prepare dialer. Always confirm first.", JSONObject().put("contactName", JSONObject().put("type", "STRING")).put("phoneNumber", JSONObject().put("type", "STRING")), listOf("contactName")))
        .put(fnDecl("prepare_message", "Prepare WhatsApp or SMS draft. Always confirm first.", JSONObject().put("platform", JSONObject().put("type", "STRING")).put("recipient", JSONObject().put("type", "STRING")).put("message", JSONObject().put("type", "STRING")), listOf("platform", "recipient", "message")))
        .put(fnDecl("search_web_or_youtube", "Search Google, search YouTube, or open website URL.", JSONObject().put("platform", JSONObject().put("type", "STRING")).put("queryOrUrl", JSONObject().put("type", "STRING")), listOf("platform", "queryOrUrl")))
        .put(fnDecl("save_note_or_reminder", "Save a note or reminder in Room DB.", JSONObject().put("type", JSONObject().put("type", "STRING")).put("title", JSONObject().put("type", "STRING")).put("content", JSONObject().put("type", "STRING")).put("dueTime", JSONObject().put("type", "STRING")), listOf("type", "title", "content")))
        .put(fnDecl("save_user_preference", "Save user preference only with consent.", JSONObject().put("key", JSONObject().put("type", "STRING")).put("value", JSONObject().put("type", "STRING")), listOf("key", "value")))

    private fun fnDecl(name: String, desc: String, props: JSONObject, required: List<String>): JSONObject {
        val req = JSONArray().apply { required.forEach { put(it) } }
        return JSONObject()
            .put("name", name)
            .put("description", desc)
            .put("parameters", JSONObject().put("type", "OBJECT").put("properties", props).put("required", req))
    }

    fun sendPcmAudio16k(pcmBytes: ByteArray) {
        if (!isConnected) return
        val base64 = Base64.encodeToString(pcmBytes, Base64.NO_WRAP)
        val payload = JSONObject().put(
            "realtimeInput",
            JSONObject().put("audio", JSONObject().put("mimeType", "audio/pcm;rate=16000").put("data", base64))
        )
        webSocket?.send(payload.toString())
    }

    fun sendTextMessage(text: String) {
        if (!isConnected) return
        webSocket?.send(JSONObject().put("realtimeInput", JSONObject().put("text", text)).toString())
    }

    fun sendToolResponse(callId: String, name: String, result: JSONObject) {
        if (!isConnected) return
        val fnResp = JSONObject().put("id", callId).put("name", name).put("response", result)
        webSocket?.send(JSONObject().put("toolResponse", JSONObject().put("functionResponses", JSONArray().put(fnResp))).toString())
    }

    private fun handleServerJson(raw: String) {
        try {
            val json = JSONObject(raw)
            if (json.has("setupComplete")) {
                listener.onReady()
                return
            }
            json.optJSONObject("serverContent")?.let { content ->
                if (content.optBoolean("interrupted", false)) listener.onInterrupted()
                content.optJSONObject("inputTranscription")?.optString("text")?.takeIf { it.isNotBlank() }?.let {
                    listener.onInputTranscript(it)
                }
                content.optJSONObject("outputTranscription")?.optString("text")?.takeIf { it.isNotBlank() }?.let {
                    listener.onOutputTranscript(it)
                }
                content.optJSONObject("modelTurn")?.optJSONArray("parts")?.let { parts ->
                    for (i in 0 until parts.length()) {
                        val b64 = parts.getJSONObject(i).optJSONObject("inlineData")?.optString("data")
                        if (!b64.isNullOrEmpty()) listener.onAudioChunk24k(Base64.decode(b64, Base64.DEFAULT))
                    }
                }
                if (content.optBoolean("turnComplete", false)) listener.onTurnComplete()
            }
            json.optJSONObject("toolCall")?.optJSONArray("functionCalls")?.let { arr ->
                val calls = (0 until arr.length()).map { i ->
                    val obj = arr.getJSONObject(i)
                    LiveToolCall(obj.optString("id"), obj.optString("name"), obj.optJSONObject("args") ?: JSONObject())
                }
                if (calls.isNotEmpty()) listener.onToolCall(calls)
            }
        } catch (e: Exception) {
            listener.onError("सर्वर जवाब पढ़ने में दिक्कत आई: ${e.localizedMessage}")
        }
    }

    fun disconnect() {
        isConnected = false
        webSocket?.close(1000, "User stopped")
        webSocket = null
    }
}
