package com.nawab.ai.data

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey

class SecureStore(context: Context) {

    private val prefs: SharedPreferences = run {
        val masterKey = MasterKey.Builder(context)
            .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
            .build()
        EncryptedSharedPreferences.create(
            context,
            "nawab_secure_prefs",
            masterKey,
            EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
            EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
        )
    }

    var darkMode: Boolean
        get() = prefs.getBoolean("dark_mode", true)
        set(value) = prefs.edit().putBoolean("dark_mode", value).apply()

    var languageMode: LanguageMode
        get() = LanguageMode.fromCode(prefs.getString("language_mode", LanguageMode.BAWA_HINDI.code))
        set(value) = prefs.edit().putString("language_mode", value.code).apply()

    var selectedVoice: String
        get() = prefs.getString("selected_voice", "Zephyr") ?: "Zephyr"
        set(value) = prefs.edit().putString("selected_voice", value).apply()

    var allowMemorySave: Boolean
        get() = prefs.getBoolean("allow_memory_save", true)
        set(value) = prefs.edit().putBoolean("allow_memory_save", value).apply()

    var keepForegroundNotification: Boolean
        get() = prefs.getBoolean("keep_foreground_service", false)
        set(value) = prefs.edit().putBoolean("keep_foreground_service", value).apply()
}
