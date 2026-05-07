package com.chronoclaw.companion

import android.app.*
import android.content.Context
import android.content.Intent
import android.os.IBinder
import androidx.core.app.NotificationCompat
import kotlinx.coroutines.*

/**
 * ChronoClaw Monitoring Service
 * --------------------------------
 * Runs as a foreground service to survive Android's background process
 * killer. Posts usage stats to the Python bridge every 5 minutes.
 */
class MonitoringService : Service() {

    private val scope = CoroutineScope(Dispatchers.IO + SupervisorJob())
    private lateinit var bridgeUrl: String

    companion object {
        const val CHANNEL_ID      = "chronoclaw_monitor"
        const val NOTIFICATION_ID = 1001
        const val POLL_INTERVAL_MS = 5 * 60 * 1000L  // 5 minutes
    }

    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        bridgeUrl = intent?.getStringExtra("bridge_url") ?: "http://127.0.0.1:5050"
        startForeground(NOTIFICATION_ID, buildNotification())
        startPolling()
        return START_STICKY  // restart if killed
    }

    private fun startPolling() {
        scope.launch {
            while (isActive) {
                try {
                    AppMonitor.collectAndPost(applicationContext, bridgeUrl)
                } catch (_: Exception) { }
                delay(POLL_INTERVAL_MS)
            }
        }
    }

    private fun createNotificationChannel() {
        val channel = NotificationChannel(
            CHANNEL_ID,
            "ChronoClaw Monitor",
            NotificationManager.IMPORTANCE_LOW
        ).apply {
            description = "Running in background to track focus"
            setShowBadge(false)
        }
        getSystemService(NotificationManager::class.java)
            .createNotificationChannel(channel)
    }

    private fun buildNotification(): Notification {
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("ChronoClaw active")
            .setContentText("Monitoring focus in background")
            .setSmallIcon(android.R.drawable.ic_menu_compass)
            .setOngoing(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .build()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onDestroy() {
        scope.cancel()
        super.onDestroy()
    }
}
