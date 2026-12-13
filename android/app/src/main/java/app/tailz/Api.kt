package app.tailz

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.TimeUnit

data class Card(
    val position: Int,
    val mint: String,
    val symbol: String,
    val name: String,
    val imageUrl: String?,
    val priceUsd: Double?,
    val liquidityUsd: Double?,
    val volume24hUsd: Double?,
    /** CoinGecko market cap; null when unknown (show fdvUsd then). */
    val marketCapUsd: Double?,
    val fdvUsd: Double?,
    val priceChange24h: Double?,
    val poolCreatedAt: String?,
    val source: String,
    val sparkline: List<Double>,
)

data class Sentiment(val up: Int, val down: Int) {
    val total get() = up + down
}

data class Deck(
    val date: String,
    val cards: List<Card>,
    val called: Map<String, String>,
    val sentiment: Map<String, Sentiment>,
)

data class ProfileCall(
    val mint: String,
    val symbol: String,
    val imageUrl: String?,
    val direction: String,
    val status: String,
    val priceAtCall: Double?,
    val tokenReturn: Double?,
    val points: Int,
    val rugged: Boolean,
    val txSignature: String,
    val settleAt: String,
    val crowd: Sentiment?,
)

data class Profile(
    val wallet: String,
    val totalPoints: Int,
    val wins: Int,
    val losses: Int,
    val currentStreak: Int,
    val bestStreak: Int,
    val winRate: Double?,
    val calls: List<ProfileCall>,
)

data class LeaderEntry(val wallet: String, val points: Int, val wins: Int, val losses: Int, val streak: Int?)

data class LockInTx(val deckDate: String, val transaction: ByteArray)

data class AppUpdate(val latestVersionName: String, val minVersionCode: Int, val notes: String, val apkUrl: String) {
    val required get() = BuildConfig.VERSION_CODE < minVersionCode
}

class ApiException(message: String, val status: Int) : Exception(message)

/** Client for the Tailz web API (same backend as the website). */
object Api {
    private val base = BuildConfig.API_BASE
    private val json = "application/json".toMediaType()
    /** Shared client (also used by Coil). Some image hosts reject OkHttp's default user agent. */
    val http: OkHttpClient = OkHttpClient.Builder()
        .addInterceptor { chain ->
            chain.proceed(chain.request().newBuilder().header("User-Agent", "Tailz-Android/${BuildConfig.VERSION_NAME}").build())
        }
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(45, TimeUnit.SECONDS)
        .build()

    private suspend fun call(path: String, body: JSONObject? = null): JSONObject = withContext(Dispatchers.IO) {
        val req = Request.Builder().url(base + path).apply {
            if (body != null) post(body.toString().toRequestBody(json))
        }.build()
        http.newCall(req).execute().use { res ->
            val text = res.body?.string().orEmpty()
            val obj = runCatching { JSONObject(text) }.getOrNull()
            if (!res.isSuccessful) {
                throw ApiException(obj?.optString("error")?.takeIf { it.isNotBlank() } ?: "HTTP ${res.code}", res.code)
            }
            obj ?: throw ApiException("Bad response", res.code)
        }
    }

    /** Latest published app version; null if the check fails (fail open: the app needs the network anyway). */
    suspend fun appUpdate(): AppUpdate? = runCatching {
        val o = call("/api/app/version")
        AppUpdate(o.getString("latestVersionName"), o.getInt("minVersionCode"), o.optString("notes"), o.getString("apkUrl"))
    }.getOrNull()

    suspend fun deck(wallet: String?): Deck {
        val o = call("/api/deck" + (wallet?.let { "?wallet=$it" } ?: ""))
        val cards = o.getJSONArray("cards").objects().map { c ->
            Card(
                position = c.getInt("position"),
                mint = c.getString("mint"),
                symbol = c.getString("symbol"),
                name = c.optString("name"),
                imageUrl = c.str("imageUrl"),
                priceUsd = c.dbl("priceUsd"),
                liquidityUsd = c.dbl("liquidityUsd"),
                volume24hUsd = c.dbl("volume24hUsd"),
                marketCapUsd = c.dbl("marketCapUsd"),
                fdvUsd = c.dbl("fdvUsd"),
                priceChange24h = c.dbl("priceChange24h"),
                poolCreatedAt = c.str("poolCreatedAt"),
                source = c.optString("source"),
                sparkline = c.optJSONArray("sparkline")?.let { a -> (0 until a.length()).map { a.getDouble(it) } } ?: emptyList(),
            )
        }
        val called = o.optJSONObject("called")?.let { m -> m.keys().asSequence().associateWith { m.getString(it) } } ?: emptyMap()
        val sentiment = o.optJSONObject("sentiment")?.let { m ->
            m.keys().asSequence().associateWith { k -> m.getJSONObject(k).let { Sentiment(it.optInt("up"), it.optInt("down")) } }
        } ?: emptyMap()
        return Deck(o.getString("deckDate"), cards, called, sentiment)
    }

    suspend fun lockInTx(account: String, picks: List<Pair<String, String>>): LockInTx {
        val calls = JSONArray().apply { picks.forEach { (mint, dir) -> put(JSONObject().put("mint", mint).put("direction", dir)) } }
        val o = call("/api/tx/lockin", JSONObject().put("account", account).put("calls", calls))
        return LockInTx(o.getString("deckDate"), android.util.Base64.decode(o.getString("transaction"), android.util.Base64.DEFAULT))
    }

    /** Records a signed lock-in. The server verifies it onchain; retry briefly if the RPC hasn't seen it yet. */
    suspend fun submit(signature: String, wallet: String) {
        val body = JSONObject().put("signature", signature).put("wallet", wallet)
        for (attempt in 0 until 4) {
            try {
                call("/api/calls/submit", body)
                return
            } catch (e: ApiException) {
                if (e.status == 409) return // already recorded
                if (e.status != 404 || attempt == 3) throw e
                delay(3000)
            }
        }
    }

    suspend fun profile(wallet: String): Profile {
        val o = call("/api/me?wallet=$wallet")
        val calls = o.getJSONArray("calls").objects().map { c ->
            ProfileCall(
                mint = c.getString("mint"),
                symbol = c.optString("symbol"),
                imageUrl = c.str("imageUrl"),
                direction = c.getString("direction"),
                status = c.getString("status"),
                priceAtCall = c.dbl("priceAtCall"),
                tokenReturn = c.dbl("tokenReturn"),
                points = c.optInt("points"),
                rugged = c.optBoolean("rugged"),
                txSignature = c.optString("txSignature"),
                settleAt = c.optString("settleAt"),
                crowd = c.optJSONObject("crowd")?.let { Sentiment(it.optInt("up"), it.optInt("down")) },
            )
        }
        return Profile(
            wallet = o.getString("wallet"),
            totalPoints = o.optInt("totalPoints"),
            wins = o.optInt("wins"),
            losses = o.optInt("losses"),
            currentStreak = o.optInt("currentStreak"),
            bestStreak = o.optInt("bestStreak"),
            winRate = o.dbl("winRate"),
            calls = calls,
        )
    }

    suspend fun leaderboard(daily: Boolean): List<LeaderEntry> {
        val o = call("/api/leaderboard?range=" + if (daily) "daily" else "all")
        return o.getJSONArray("entries").objects().map {
            LeaderEntry(it.getString("wallet"), it.optInt("points"), it.optInt("wins"), it.optInt("losses"), if (it.isNull("streak")) null else it.optInt("streak"))
        }
    }
}

private fun JSONArray.objects(): List<JSONObject> = (0 until length()).map { getJSONObject(it) }
private fun JSONObject.str(k: String): String? = if (!has(k) || isNull(k)) null else optString(k)
private fun JSONObject.dbl(k: String): Double? = if (!has(k) || isNull(k)) null else optDouble(k).takeIf { !it.isNaN() }
