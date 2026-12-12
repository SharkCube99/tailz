package app.tailz

import android.content.Context
import android.net.Uri
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.solana.mobilewalletadapter.clientlib.ActivityResultSender
import com.solana.mobilewalletadapter.clientlib.ConnectionIdentity
import com.solana.mobilewalletadapter.clientlib.MobileWalletAdapter
import com.solana.mobilewalletadapter.clientlib.Solana
import com.solana.mobilewalletadapter.clientlib.TransactionResult
import kotlinx.coroutines.delay

class WalletException(message: String) : Exception(message)

/** Solana Mobile Wallet Adapter wrapper: connect, and sign + send a server-built transaction. */
class WalletManager(context: Context) {
    private val prefs = context.getSharedPreferences("tailz", Context.MODE_PRIVATE)

    private val adapter = MobileWalletAdapter(
        connectionIdentity = ConnectionIdentity(
            identityUri = Uri.parse(BuildConfig.WALLET_IDENTITY_URI), // verified via its assetlinks.json
            iconUri = Uri.parse("favicon.ico"), // relative to identityUri, per the MWA spec
            identityName = "Tailz",
        ),
    ).apply {
        blockchain = Solana.Mainnet
        // A token issued under a different identity URI isn't valid for this one; start a fresh authorization.
        authToken = if (prefs.getString(KEY_IDENTITY, null) == BuildConfig.WALLET_IDENTITY_URI) prefs.getString(KEY_TOKEN, null) else null
    }

    /** Base58 address of the connected wallet, or null. */
    var address by mutableStateOf(prefs.getString(KEY_ADDRESS, null))
        private set

    private fun remember(pubkey: ByteArray): String {
        val addr = Base58.encode(pubkey)
        address = addr
        prefs.edit().putString(KEY_ADDRESS, addr).putString(KEY_TOKEN, adapter.authToken)
            .putString(KEY_IDENTITY, BuildConfig.WALLET_IDENTITY_URI).apply()
        return addr
    }

    suspend fun connect(sender: ActivityResultSender): String =
        when (val r = adapter.connect(sender)) {
            is TransactionResult.Success -> remember(r.authResult.accounts.first().publicKey)
            is TransactionResult.NoWalletFound -> throw WalletException("No Solana wallet app found. Install Phantom or Solflare, then try again.")
            is TransactionResult.Failure -> throw WalletException(r.message.ifBlank { "Wallet connection failed" })
        }

    /**
     * Connects (or reconnects), builds the transaction with [build] for the wallet's account, and signs + sends it,
     * all in ONE wallet session. Opening a second session right after the first (connect, then sign) often fails
     * with "Failed establishing local association" because the wallet is still closing the first one.
     * Returns (address, base58 signature). Errors thrown by [build] (e.g. ApiException) are rethrown as is.
     */
    suspend fun lockIn(sender: ActivityResultSender, build: suspend (String) -> ByteArray): Pair<String, String> {
        var attempt = 0
        while (true) {
            var buildError: Exception? = null
            val r = adapter.transact(sender) { auth ->
                val pubkey = auth.accounts.first().publicKey
                val tx = try {
                    build(Base58.encode(pubkey))
                } catch (e: Exception) {
                    buildError = e
                    return@transact null
                }
                pubkey to signAndSendTransactions(arrayOf(tx)).signatures.first()
            }
            buildError?.let { throw it }
            when (r) {
                is TransactionResult.Success -> {
                    val (pubkey, sig) = r.payload ?: throw WalletException("The wallet didn't return a signature.")
                    return remember(pubkey) to Base58.encode(sig)
                }
                is TransactionResult.NoWalletFound -> throw WalletException("No Solana wallet app found. Install Phantom or Solflare, then try again.")
                is TransactionResult.Failure -> {
                    // Nothing was signed if the session never came up, so one quiet retry is safe.
                    if (attempt == 0 && isAssociationFailure(r.message)) {
                        attempt++
                        delay(1500)
                        continue
                    }
                    throw WalletException(friendly(r.message, r.e))
                }
            }
        }
    }

    private fun isAssociationFailure(message: String) =
        message.contains("establishing local association", true) || message.contains("waiting for local association", true) ||
            message.contains("association intent", true)

    fun disconnect() {
        adapter.authToken = null
        address = null
        prefs.edit().remove(KEY_ADDRESS).remove(KEY_TOKEN).apply()
    }

    private fun friendly(message: String, e: Exception): String {
        val inner = generateSequence<Throwable>(e) { it.cause }.mapNotNull { it.message }.joinToString(" ")
        return when {
            inner.contains("declined", true) || inner.contains("not signed", true) || inner.contains("rejected", true) -> "You declined in the wallet."
            inner.contains("insufficient", true) -> "Not enough SOL for the network fee (about 0.00001 SOL)."
            isAssociationFailure(message) -> "Couldn't reach your wallet. Open Phantom once, come back to Tailz and tap Lock in again."
            message.contains("cancelled", true) -> "The wallet closed before connecting. Tap Lock in to try again."
            else -> message.ifBlank { "The wallet couldn't send the transaction." }
        }
    }

    companion object {
        private const val KEY_ADDRESS = "wallet_address"
        private const val KEY_TOKEN = "wallet_auth_token"
        private const val KEY_IDENTITY = "wallet_identity_uri"
    }
}

object Base58 {
    private const val ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"

    fun encode(input: ByteArray): String {
        if (input.isEmpty()) return ""
        var zeros = 0
        while (zeros < input.size && input[zeros].toInt() == 0) zeros++
        val bytes = input.copyOf()
        val out = CharArray(bytes.size * 2)
        var pos = out.size
        var start = zeros
        while (start < bytes.size) {
            var rem = 0
            for (i in start until bytes.size) {
                val num = (rem shl 8) or (bytes[i].toInt() and 0xff)
                bytes[i] = (num / 58).toByte()
                rem = num % 58
            }
            out[--pos] = ALPHABET[rem]
            while (start < bytes.size && bytes[start].toInt() == 0) start++
        }
        while (pos < out.size && out[pos] == ALPHABET[0]) pos++
        repeat(zeros) { out[--pos] = ALPHABET[0] }
        return String(out, pos, out.size - pos)
    }
}
