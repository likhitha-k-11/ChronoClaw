package com.chronoclaw.companion

import android.app.AppOpsManager
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.provider.Settings
import androidx.appcompat.app.AppCompatActivity
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.*
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.Calendar

/**
 * ChronoClaw Android Companion
 * --------------------------------
 * Fills the gaps that OpenClaw cannot cover from desktop:
 *   - Real app usage statistics via UsageStatsManager
 *   - App switching frequency detection
 *   - Deep work state from keyboard inactivity (approximation)
 *
 * Posts signals to the ChronoClaw Python bridge every 5 minutes.
 * Runs as a foreground service for continuous monitoring.
 *
 * Permissions required (add to AndroidManifest.xml):
 *   <uses-permission android:name="android.permission.PACKAGE_USAGE_STATS"
 *       tools:ignore="ProtectedPermissions"/>
 *   <uses-permission android:name="android.permission.FOREGROUND_SERVICE"/>
 *   <uses-permission android:name="android.permission.INTERNET"/>
 */
class MainActivity : AppCompatActivity() {

    private val bridgeUrl = "http://192.168.1.100:5050"  // Update to your bridge IP

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        if (!hasUsagePermission()) {
            requestUsagePermission()
        } else {
            startMonitoringService()
        }
    }

    private fun hasUsagePermission(): Boolean {
        val appOps = getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
        val mode = appOps.checkOpNoThrow(
            AppOpsManager.OPSTR_GET_USAGE_STATS,
            android.os.Process.myUid(),
            packageName
        )
        return mode == AppOpsManager.MODE_ALLOWED
    }

    private fun requestUsagePermission() {
        startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS))
    }

    private fun startMonitoringService() {
        val intent = Intent(this, MonitoringService::class.java)
        intent.putExtra("bridge_url", bridgeUrl)
        startForegroundService(intent)
    }
}


/**
 * Core monitoring logic — collects UsageStats and posts to bridge.
 * In a real app this lives in a Service, shown here as standalone logic.
 */
object AppMonitor {

    fun collectAndPost(context: Context, bridgeUrl: String) {
        val usageStats = getUsageStats(context) ?: return
        val appSwitches = countAppSwitches(context)
        val activeApp = usageStats.firstOrNull()?.packageName ?: "unknown"
        val activityType = classifyActivity(activeApp, usageStats)

        // Post activity to bridge
        postActivity(
            bridgeUrl    = bridgeUrl,
            type         = activityType,
            appName      = activeApp,
            durationS    = usageStats.firstOrNull()?.totalTimeInForeground?.div(1000)?.toInt() ?: 0,
            appSwitches  = appSwitches,
        )

        // Detect deep work proxy: < 3 app switches in 10 minutes
        val deepWork = appSwitches < 3
        postDeepWork(bridgeUrl, deepWork)
    }


    private fun getUsageStats(context: Context): List<android.app.usage.UsageStats>? {
        val usm = context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
        val now = System.currentTimeMillis()
        val tenMinAgo = now - (10 * 60 * 1000)
        val stats = usm.queryUsageStats(
            UsageStatsManager.INTERVAL_DAILY, tenMinAgo, now
        )
        return stats?.filter { it.totalTimeInForeground > 0 }
                     ?.sortedByDescending { it.totalTimeInForeground }
    }


    private fun countAppSwitches(context: Context): Int {
        val usm = context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
        val now = System.currentTimeMillis()
        val tenMinAgo = now - (10 * 60 * 1000)
        val events = usm.queryEvents(tenMinAgo, now)
        val event = android.app.usage.UsageEvents.Event()
        var switches = 0
        while (events.hasNextEvent()) {
            events.getNextEvent(event)
            if (event.eventType == android.app.usage.UsageEvents.Event.MOVE_TO_FOREGROUND) {
                switches++
            }
        }
        return switches
    }


    private val DISTRACTION_PACKAGES = setOf(
        "com.instagram.android",
        "com.twitter.android",
        "com.facebook.katana",
        "com.zhiliaoapp.musically",   // TikTok
        "com.snapchat.android",
        "com.reddit.frontpage",
        "com.google.android.youtube",
    )

    private val STUDY_PACKAGES = setOf(
        "com.google.android.apps.docs",
        "com.microsoft.office.word",
        "com.microsoft.office.excel",
        "com.adobe.reader",
        "com.ankiapp.ankidroid",
        "com.duolingo",
        "org.khanacademy.android",
    )

    private fun classifyActivity(
        packageName: String,
        stats: List<android.app.usage.UsageStats>
    ): String {
        if (DISTRACTION_PACKAGES.any { packageName.contains(it) }) return "distraction"
        if (STUDY_PACKAGES.any { packageName.contains(it) })       return "study"
        return "idle"
    }


    private fun postActivity(
        bridgeUrl: String,
        type: String,
        appName: String,
        durationS: Int,
        appSwitches: Int,
    ) {
        val body = JSONObject().apply {
            put("type",         type)
            put("app_name",     appName)
            put("duration_s",   durationS)
            put("source",       "android")
            put("app_switches", appSwitches)
        }
        httpPost("$bridgeUrl/activity", body.toString())
    }


    private fun postDeepWork(bridgeUrl: String, active: Boolean) {
        val body = JSONObject().apply { put("active", active) }
        httpPost("$bridgeUrl/deep_work", body.toString())
    }


    private fun httpPost(url: String, body: String) {
        try {
            val conn = URL(url).openConnection() as HttpURLConnection
            conn.requestMethod = "POST"
            conn.setRequestProperty("Content-Type", "application/json")
            conn.doOutput = true
            conn.connectTimeout = 3000
            conn.readTimeout = 3000
            conn.outputStream.use { it.write(body.toByteArray()) }
            conn.responseCode  // trigger the request
            conn.disconnect()
        } catch (_: Exception) {
            // Silent fail — bridge may not be running
        }
    }
}
