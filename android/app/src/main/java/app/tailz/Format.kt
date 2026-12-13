package app.tailz

import java.time.Duration
import java.time.Instant
import java.util.Locale
import kotlin.math.abs
import kotlin.math.floor
import kotlin.math.log10
import kotlin.math.max
import kotlin.math.min

object Fmt {
    /** Market cap stat: CoinGecko market cap, or FDV (labelled as such) when market cap is unknown. */
    fun capStat(marketCapUsd: Double?, fdvUsd: Double?): Pair<String, String> = when {
        marketCapUsd != null && marketCapUsd > 0 -> "MCAP" to usdCompact(marketCapUsd)
        fdvUsd != null && fdvUsd > 0 -> "FDV" to usdCompact(fdvUsd)
        else -> "MCAP" to "—"
    }

    fun usdCompact(n: Double?): String {
        if (n == null || n.isNaN()) return "—"
        val a = abs(n)
        return when {
            a >= 1e9 -> String.format(Locale.US, "$%.1fB", n / 1e9)
            a >= 1e6 -> String.format(Locale.US, "$%.1fM", n / 1e6)
            a >= 1e3 -> String.format(Locale.US, "$%.1fK", n / 1e3)
            else -> String.format(Locale.US, "$%.0f", n)
        }
    }

    /** ~4 significant digits for anything from $1000 down to $0.00000001. */
    fun usdPrice(n: Double?): String {
        if (n == null || n.isNaN() || n <= 0) return "—"
        if (n >= 1) return String.format(Locale.US, "$%,.4f", n).trimEnd('0').trimEnd('.')
        val digits = min(12, max(4, -floor(log10(n)).toInt() + 3))
        return "$" + String.format(Locale.US, "%.${digits}f", n).trimEnd('0')
    }

    fun pct(n: Double?, digits: Int = 1): String {
        if (n == null || n.isNaN()) return "—"
        return (if (n > 0) "+" else "") + String.format(Locale.US, "%.${digits}f%%", n)
    }

    fun age(iso: String?): String {
        val t = iso?.let { runCatching { Instant.parse(it) }.getOrNull() } ?: return "—"
        val h = Duration.between(t, Instant.now()).toHours()
        return when {
            h < 48 -> "${h}h"
            h < 24 * 60 -> "${h / 24}d"
            else -> "${h / 24 / 30}mo"
        }
    }

    fun until(iso: String): String {
        val t = runCatching { Instant.parse(iso) }.getOrNull() ?: return ""
        val m = Duration.between(Instant.now(), t).toMinutes()
        return if (m <= 0) "settling…" else "settles in ${m / 60}h ${m % 60}m"
    }

    fun short(addr: String) = if (addr.length <= 9) addr else "${addr.take(4)}…${addr.takeLast(4)}"

    fun crowdMessage(symbol: String, dir: String, s: Sentiment?): String {
        val n = s?.total ?: 0
        if (s == null || n == 0) return "You're the first to call \$$symbol"
        val same = if (dir == "UP") s.up else s.down
        val word = if (dir == "UP") "up" else "down"
        val other = if (dir == "UP") "down" else "up"
        if (n == 1) return if (same == 1) "1 other player also said $word" else "Contrarian! 1 other player said $other"
        val p = Math.round(same * 100.0 / n)
        return if (p >= 50) "$p% of $n players agree with you" else "Contrarian! ${n - same} of $n players said $other"
    }
}
