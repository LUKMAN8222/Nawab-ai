package com.nawab.ai.youtube

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

class YouTubeStudioHelper(private val client: OkHttpClient = OkHttpClient()) {
    suspend fun uploadVideo(
        accessToken: String,
        videoFile: File,
        title: String,
        description: String,
        tags: List<String>,
        privacyStatus: String = "private"
    ): Result<String> = withContext(Dispatchers.IO) {
        try {
            if (!videoFile.exists()) return@withContext Result.failure(IllegalArgumentException("वीडियो फ़ाइल मिली नहीं।"))
            val metadata = JSONObject()
                .put("snippet", JSONObject().put("title", title.take(100)).put("description", description).put("tags", JSONArray(tags)).put("categoryId", "22"))
                .put("status", JSONObject().put("privacyStatus", privacyStatus))
            val initReq = Request.Builder()
                .url("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status")
                .addHeader("Authorization", "Bearer $accessToken")
                .addHeader("X-Upload-Content-Length", videoFile.length().toString())
                .addHeader("X-Upload-Content-Type", "video/*")
                .post(metadata.toString().toRequestBody("application/json; charset=UTF-8".toMediaType()))
                .build()
            val uploadUrl = client.newCall(initReq).execute().use { resp ->
                if (!resp.isSuccessful) return@withContext Result.failure(Exception("अपलोड शुरू नहीं हुआ: HTTP ${resp.code}"))
                resp.header("Location") ?: return@withContext Result.failure(Exception("Upload Location header नहीं मिला।"))
            }
            val putReq = Request.Builder()
                .url(uploadUrl)
                .addHeader("Authorization", "Bearer $accessToken")
                .put(videoFile.readBytes().toRequestBody("video/*".toMediaType()))
                .build()
            client.newCall(putReq).execute().use { resp ->
                val body = resp.body?.string().orEmpty()
                if (!resp.isSuccessful) return@withContext Result.failure(Exception("अपलोड फेल हुआ: HTTP ${resp.code}"))
                Result.success("https://youtube.com/watch?v=${JSONObject(body).optString("id")}")
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }
}
