package com.nawab.ai

import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import android.os.Build
import com.nawab.ai.data.NawabDatabase
import com.nawab.ai.data.SecureStore

class NawabApplication : Application() {

    lateinit var database: NawabDatabase
        private set

    lateinit var secureStore: SecureStore
        private set

    override fun onCreate() {
        super.onCreate()
        database = NawabDatabase.getInstance(this)
        secureStore = SecureStore(this)
        createNotificationChannels()
    }

    private fun createNotificationChannels() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                VOICE_CHANNEL_ID,
                getString(R.string.notification_channel_voice_name),
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = getString(R.string.notification_channel_voice_desc)
                setShowBadge(false)
            }
            val manager = getSystemService(NotificationManager::class.java)
            manager.createNotificationChannel(channel)
        }
    }

    companion object {
        const val VOICE_CHANNEL_ID = "nawab_voice_channel"
    }
}
