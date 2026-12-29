package com.nawab.ai.control

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraManager
import android.media.AudioManager
import android.net.Uri
import android.os.BatteryManager
import android.provider.AlarmClock
import android.provider.ContactsContract
import android.provider.MediaStore
import android.provider.Settings
import androidx.core.content.ContextCompat
import com.nawab.ai.service.NawabNotificationListener
import java.net.URLEncoder

data class ActionResult(
    val success: Boolean,
    val messageHindi: String,
    val detail: String = ""
)

data class ContactMatch(
    val name: String,
    val phoneNumber: String
)

class PhoneActionExecutor(private val context: Context) {

    fun openApp(rawName: String): ActionResult {
        val name = rawName.trim().lowercase()
        val packageMap = mapOf(
            "youtube" to "com.google.android.youtube",
            "यूट्यूब" to "com.google.android.youtube",
            "whatsapp" to "com.whatsapp",
            "व्हाट्सएप" to "com.whatsapp",
            "chrome" to "com.android.chrome",
            "क्रोम" to "com.android.chrome",
            "maps" to "com.google.android.apps.maps",
            "मैप्स" to "com.google.android.apps.maps",
            "gallery" to "com.google.android.apps.photos",
            "गैलरी" to "com.google.android.apps.photos",
            "photos" to "com.google.android.apps.photos"
        )
        return try {
            when {
                name in listOf("settings", "सेटिंग्स", "सेटिंग") -> {
                    launch(Intent(Settings.ACTION_SETTINGS))
                    ActionResult(true, "सेटिंग्स खोल दी है।")
                }
                name in listOf("camera", "कैमरा") -> {
                    launch(Intent(MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA))
                    ActionResult(true, "कैमरा खोल दिया है।")
                }
                name in listOf("dialer", "phone", "फोन", "डायलर") -> {
                    launch(Intent(Intent.ACTION_DIAL))
                    ActionResult(true, "फोन डायलर खोल दिया है।")
                }
                packageMap.containsKey(name) -> {
                    val intent = context.packageManager.getLaunchIntentForPackage(packageMap.getValue(name))
                    if (intent != null) {
                        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                        context.startActivity(intent)
                        ActionResult(true, "$rawName खोल दिया है।")
                    } else {
                        ActionResult(false, "तारे फोन में $rawName ऐप मिला नहीं।")
                    }
                }
                else -> ActionResult(false, "मने $rawName ऐप मिला नहीं।")
            }
        } catch (e: Exception) {
            ActionResult(false, "$rawName खुल नहीं पाया: ${e.localizedMessage}")
        }
    }

    fun setFlashlight(enabled: Boolean): ActionResult {
        return try {
            val cm = context.getSystemService(Context.CAMERA_SERVICE) as CameraManager
            val camId = cm.cameraIdList.firstOrNull { id ->
                cm.getCameraCharacteristics(id).get(CameraCharacteristics.FLASH_INFO_AVAILABLE) == true
            } ?: return ActionResult(false, "इस फोन में फ्लैशलाइट नहीं है।")
            cm.setTorchMode(camId, enabled)
            ActionResult(true, if (enabled) "टॉर्च चालू कर दी है।" else "टॉर्च बंद कर दी है।")
        } catch (e: SecurityException) {
            ActionResult(false, "टॉर्च के लिए कैमरा अनुमति चाहिए।")
        } catch (e: Exception) {
            ActionResult(false, "टॉर्च में दिक्कत आई: ${e.localizedMessage}")
        }
    }

    fun adjustVolume(action: String, percentage: Int?): ActionResult {
        return try {
            val audio = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
            val max = audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC)
            when (action) {
                "volume_up" -> {
                    audio.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_RAISE, AudioManager.FLAG_SHOW_UI)
                    ActionResult(true, "आवाज़ बढ़ा दी है।")
                }
                "volume_down" -> {
                    audio.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_LOWER, AudioManager.FLAG_SHOW_UI)
                    ActionResult(true, "आवाज़ कम कर दी है।")
                }
                "volume_set" -> {
                    val pct = (percentage ?: 50).coerceIn(0, 100)
                    audio.setStreamVolume(AudioManager.STREAM_MUSIC, ((pct / 100f) * max).toInt(), AudioManager.FLAG_SHOW_UI)
                    ActionResult(true, "वॉल्यूम $pct% कर दिया है।")
                }
                else -> ActionResult(false, "ये वॉल्यूम आदेश समझ नहीं आया।")
            }
        } catch (e: Exception) {
            ActionResult(false, "वॉल्यूम बदल नहीं पाया: ${e.localizedMessage}")
        }
    }

    fun setBrightness(percentage: Int): ActionResult {
        if (!Settings.System.canWrite(context)) {
            context.startActivity(
                Intent(Settings.ACTION_MANAGE_WRITE_SETTINGS).apply {
                    data = Uri.parse("package:${context.packageName}")
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
            )
            return ActionResult(false, "ब्राइटनेस बदलने के लिए पहले 'Modify System Settings' की अनुमति दे। सेटिंग खोल दी है।")
        }
        return try {
            val pct = percentage.coerceIn(5, 100)
            val value = ((pct / 100f) * 255).toInt().coerceIn(10, 255)
            Settings.System.putInt(context.contentResolver, Settings.System.SCREEN_BRIGHTNESS, value)
            ActionResult(true, "स्क्रीन की ब्राइटनेस $pct% कर दी है।")
        } catch (e: Exception) {
            ActionResult(false, "ब्राइटनेस बदल नहीं पाई: ${e.localizedMessage}")
        }
    }

    fun getBatteryStatus(): ActionResult {
        return try {
            val intent = context.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
            val level = intent?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) ?: -1
            val scale = intent?.getIntExtra(BatteryManager.EXTRA_SCALE, -1) ?: -1
            val status = intent?.getIntExtra(BatteryManager.EXTRA_STATUS, -1) ?: -1
            if (level < 0 || scale <= 0) return ActionResult(false, "बैटरी का लेवल अभी मने पता नहीं चला।")
            val pct = (level * 100) / scale
            val charging = status == BatteryManager.BATTERY_STATUS_CHARGING || status == BatteryManager.BATTERY_STATUS_FULL
            ActionResult(true, "बैटरी $pct% है ${if (charging) "और चार्ज हो ते है" else "और चार्जिंग बंद है"}।", "battery=$pct%")
        } catch (e: Exception) {
            ActionResult(false, "बैटरी चेक में दिक्कत आई: ${e.localizedMessage}")
        }
    }

    fun setAlarm(hour: Int, minute: Int, label: String): ActionResult {
        return try {
            launch(
                Intent(AlarmClock.ACTION_SET_ALARM).apply {
                    putExtra(AlarmClock.EXTRA_HOUR, hour.coerceIn(0, 23))
                    putExtra(AlarmClock.EXTRA_MINUTES, minute.coerceIn(0, 59))
                    putExtra(AlarmClock.EXTRA_MESSAGE, label.ifBlank { "NAWAB AI अलार्म" })
                    putExtra(AlarmClock.EXTRA_SKIP_UI, false)
                }
            )
            ActionResult(true, "$hour:${minute.toString().padStart(2, '0')} का अलार्म घड़ी ऐप में खोल दिया है।")
        } catch (e: Exception) {
            ActionResult(false, "अलार्म लग नहीं पाया: ${e.localizedMessage}")
        }
    }

    fun setTimer(seconds: Int, label: String): ActionResult {
        return try {
            launch(
                Intent(AlarmClock.ACTION_SET_TIMER).apply {
                    putExtra(AlarmClock.EXTRA_LENGTH, seconds.coerceAtLeast(1))
                    putExtra(AlarmClock.EXTRA_MESSAGE, label.ifBlank { "NAWAB AI टाइमर" })
                    putExtra(AlarmClock.EXTRA_SKIP_UI, false)
                }
            )
            ActionResult(true, "$seconds सेकंड का टाइमर खोल दिया है।")
        } catch (e: Exception) {
            ActionResult(false, "टाइमर लग नहीं पाया: ${e.localizedMessage}")
        }
    }

    fun openSystemSettings(action: String): ActionResult {
        return try {
            val target = when (action) {
                "open_wifi_settings" -> Settings.ACTION_WIFI_SETTINGS
                "open_bluetooth_settings" -> Settings.ACTION_BLUETOOTH_SETTINGS
                "open_display_settings" -> Settings.ACTION_DISPLAY_SETTINGS
                else -> Settings.ACTION_SETTINGS
            }
            launch(Intent(target))
            ActionResult(true, "सेटिंग पेज खोल दिया है।")
        } catch (e: Exception) {
            ActionResult(false, "सेटिंग खुल नहीं पाई: ${e.localizedMessage}")
        }
    }

    fun findContacts(query: String): List<ContactMatch> {
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.READ_CONTACTS) != PackageManager.PERMISSION_GRANTED) {
            return emptyList()
        }
        val list = mutableListOf<ContactMatch>()
        val cursor = context.contentResolver.query(
            ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
            arrayOf(ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME, ContactsContract.CommonDataKinds.Phone.NUMBER),
            "${ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME} LIKE ?",
            arrayOf("%$query%"),
            null
        )
        cursor?.use {
            val nIdx = it.getColumnIndex(ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME)
            val pIdx = it.getColumnIndex(ContactsContract.CommonDataKinds.Phone.NUMBER)
            while (it.moveToNext() && list.size < 5) {
                val n = if (nIdx >= 0) it.getString(nIdx) else ""
                val p = if (pIdx >= 0) it.getString(pIdx) else ""
                if (n.isNotBlank() && p.isNotBlank()) list.add(ContactMatch(n, p))
            }
        }
        return list
    }

    fun openDialer(phoneNumber: String): ActionResult = try {
        launch(Intent(Intent.ACTION_DIAL, Uri.parse("tel:${Uri.encode(phoneNumber)}")))
        ActionResult(true, "$phoneNumber का डायलर खोल दिया है। खुद देखके कॉल दबाओ।")
    } catch (e: Exception) {
        ActionResult(false, "डायलर खुल नहीं पाया: ${e.localizedMessage}")
    }

    fun openSmsDraft(phoneNumber: String, message: String): ActionResult = try {
        launch(Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:${Uri.encode(phoneNumber)}")).apply { putExtra("sms_body", message) })
        ActionResult(true, "SMS ड्राफ्ट तैयार है। देखके Send दबाओ।")
    } catch (e: Exception) {
        ActionResult(false, "SMS खुल नहीं पाया: ${e.localizedMessage}")
    }

    fun openWhatsAppDraft(phoneNumber: String, message: String): ActionResult {
        val digits = phoneNumber.replace(Regex("[^0-9+]"), "")
        val encoded = URLEncoder.encode(message, "UTF-8")
        val uri = if (digits.isNotBlank()) Uri.parse("https://api.whatsapp.com/send?phone=$digits&text=$encoded")
        else Uri.parse("https://api.whatsapp.com/send?text=$encoded")
        return try {
            launch(Intent(Intent.ACTION_VIEW, uri).apply { setPackage("com.whatsapp") })
            ActionResult(true, "WhatsApp में संदेश लिखके तैयार है। खुद Send दबाओ।")
        } catch (_: Exception) {
            try {
                launch(Intent(Intent.ACTION_VIEW, uri))
                ActionResult(true, "ब्राउज़र में WhatsApp लिंक खोल दिया है।")
            } catch (e: Exception) {
                ActionResult(false, "WhatsApp खुल नहीं पाया: ${e.localizedMessage}")
            }
        }
    }

    fun searchWebOrYouTube(platform: String, queryOrUrl: String): ActionResult = try {
        val uri = when (platform.lowercase()) {
            "youtube" -> Uri.parse("https://www.youtube.com/results?search_query=${URLEncoder.encode(queryOrUrl, "UTF-8")}")
            "url" -> Uri.parse(if (queryOrUrl.startsWith("http")) queryOrUrl else "https://$queryOrUrl")
            else -> Uri.parse("https://www.google.com/search?q=${URLEncoder.encode(queryOrUrl, "UTF-8")}")
        }
        launch(Intent(Intent.ACTION_VIEW, uri))
        ActionResult(true, "$platform पर '$queryOrUrl' खोल दिया है।")
    } catch (e: Exception) {
        ActionResult(false, "खोल नहीं पाया: ${e.localizedMessage}")
    }

    fun readRecentNotificationsSummary(): ActionResult {
        val list = NawabNotificationListener.recentNotifications.value
        if (list.isEmpty()) return ActionResult(false, "मने कोई नई सूचना मिली नहीं, या Notification Access चालू नहीं है।")
        val summary = list.take(5).joinToString(" | ") { "${it.appName}: ${it.title} — ${it.text}" }
        return ActionResult(true, "ताज़ी सूचनाएँ: $summary", summary)
    }

    private fun launch(intent: Intent) {
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
    }
}
