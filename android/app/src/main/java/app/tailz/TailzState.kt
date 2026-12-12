package app.tailz

import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.solana.mobilewalletadapter.clientlib.ActivityResultSender
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject

enum class Stage(val label: String) {
    Idle("Lock in my calls"),
    Connecting("Connecting wallet…"),
    Preparing("Preparing transaction…"),
    Signing("Approve in your wallet…"),
    Recording("Recording your calls…"),
}

data class CrowdToast(val id: Long, val text: String, val agree: Boolean)

/** All Play-tab state: today's deck, local swipes (persisted until signed) and the lock-in flow. */
class TailzState(context: Context, val wallet: WalletManager, private val scope: CoroutineScope) {
    private val prefs = context.getSharedPreferences("tailz", Context.MODE_PRIVATE)

    var deck by mutableStateOf<Deck?>(null)
        private set
    var deckError by mutableStateOf<String?>(null)
        private set

    /** Swiped (not yet signed) picks in swipe order: mint to "UP" / "DOWN". */
    val picks = mutableStateListOf<Pair<String, String>>()

    var toast by mutableStateOf<CrowdToast?>(null)
    var stage by mutableStateOf(Stage.Idle)
        private set
    var lockError by mutableStateOf<String?>(null)
        private set
    var lockedSignature by mutableStateOf<String?>(null)
        private set

    val openCards: List<Card> get() = deck?.cards?.filter { it.mint !in (deck?.called ?: emptyMap()) } ?: emptyList()
    val remaining: List<Card> get() = openCards.filter { c -> picks.none { it.first == c.mint } }

    fun loadDeck() {
        deckError = null
        scope.launch {
            try {
                val d = Api.deck(wallet.address)
                deck = d
                restorePicks(d)
            } catch (e: Exception) {
                deckError = e.message ?: "Couldn't load today's deck"
            }
        }
    }

    private fun key(date: String) = "picks:$date"

    private fun restorePicks(d: Deck) {
        picks.clear()
        val raw = prefs.getString(key(d.date), null) ?: return
        runCatching {
            val arr = JSONArray(raw)
            val valid = d.cards.map { it.mint }.toSet() - d.called.keys
            for (i in 0 until arr.length()) {
                val o = arr.getJSONObject(i)
                val mint = o.getString("m")
                if (mint in valid) picks.add(mint to o.getString("d"))
            }
        }
    }

    private fun savePicks() {
        val d = deck ?: return
        val arr = JSONArray().apply { picks.forEach { (m, dir) -> put(JSONObject().put("m", m).put("d", dir)) } }
        prefs.edit().putString(key(d.date), arr.toString()).apply()
    }

    fun swipe(card: Card, dir: String) {
        if (picks.any { it.first == card.mint }) return
        picks.add(card.mint to dir)
        savePicks()
        val s = deck?.sentiment?.get(card.mint)
        val n = s?.total ?: 0
        val same = if (dir == "UP") s?.up ?: 0 else s?.down ?: 0
        toast = CrowdToast(System.nanoTime(), Fmt.crowdMessage(card.symbol, dir, s), n == 0 || same * 2 >= n)
    }

    fun undo() {
        if (stage != Stage.Idle || picks.isEmpty()) return
        picks.removeAt(picks.lastIndex)
        savePicks()
        lockError = null
    }

    fun lockIn(sender: ActivityResultSender) {
        val d = deck ?: return
        if (stage != Stage.Idle) return
        lockError = null
        scope.launch {
            try {
                val account = wallet.address ?: run {
                    stage = Stage.Connecting
                    wallet.connect(sender)
                }
                stage = Stage.Preparing
                // Keep deck order, like the web app.
                val ordered = d.cards.mapNotNull { c -> picks.firstOrNull { it.first == c.mint } }
                val tx = Api.lockInTx(account, ordered)
                stage = Stage.Signing
                val sig = wallet.signAndSend(sender, tx.transaction, account)
                stage = Stage.Recording
                Api.submit(sig, account)
                lockedSignature = sig
                prefs.edit().remove(key(d.date)).apply()
                picks.clear()
                deck = Api.deck(account)
            } catch (e: ApiException) {
                lockError = if (e.status == 409) "Some of these were already locked in. Pull to refresh." else e.message
            } catch (e: Exception) {
                lockError = e.message ?: "Something went wrong"
            } finally {
                stage = Stage.Idle
            }
        }
    }
}
