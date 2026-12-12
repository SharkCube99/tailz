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

class WalletException(message: String) : Exception(message)

/** Solana Mobile Wallet Adapter wrapper: connect, and sign + send a server-built transaction. */
class WalletManager(context: Context) {
    private val prefs = context.getSharedPreferences("tailz", Context.MODE_PRIVATE)

    private val adapter = MobileWalletAdapter(
        connectionIdentity = ConnectionIdentity(
            identityUri = Uri.parse(BuildConfig.API_BASE),
            iconUri = Uri.parse("favicon.ico"), // relative to identityUri, per the MWA spec
            identityName = "Tailz",
        ),
    ).apply {
        blockchain = Solana.Mainnet
        authToken = prefs.getString(KEY_TOKEN, null)
    }

    /** Base58 address of the connected wallet, or null. */
    var address by mutableStateOf(prefs.getString(KEY_ADDRESS, null))
        private set

    private fun remember(pubkey: ByteArray): String {
        val addr = Base58.encode(pubkey)
        address = addr
        prefs.edit().putString(KEY_ADDRESS, addr).putString(KEY_TOKEN, adapter.authToken).apply()
        return addr
    }

    suspend fun connect(sender: ActivityResultSender): String =
        when (val r = adapter.connect(sender)) {
            is TransactionResult.Success -> remember(r.authResult.accounts.first().publicKey)
            is TransactionResult.NoWalletFound -> throw WalletException("No Solana wallet app found. Install Phantom or Solflare, then try again.")
            is TransactionResult.Failure -> throw WalletException(r.message.ifBlank { "Wallet connection failed" })
        }

    /** Asks the wallet to sign and send [tx]. Returns the base58 signature. */
    suspend fun signAndSend(sender: ActivityResultSender, tx: ByteArray, expectedAddress: String): String {
        val r = adapter.transact(sender) { auth ->
            val addr = Base58.encode(auth.accounts.first().publicKey)
            if (addr != expectedAddress) throw WalletException("The wallet switched accounts. Please try again.")
            signAndSendTransactions(arrayOf(tx)).signatures.first()
        }
        return when (r) {
            is TransactionResult.Success -> {
                prefs.edit().putString(KEY_TOKEN, adapter.authToken).apply()
                Base58.encode(r.payload)
            }
            is TransactionResult.NoWalletFound -> throw WalletException("No Solana wallet app found.")
            is TransactionResult.Failure -> throw WalletException(friendly(r.message, r.e))
        }
    }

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
            else -> message.ifBlank { "The wallet couldn't send the transaction." }
        }
    }

    companion object {
        private const val KEY_ADDRESS = "wallet_address"
        private const val KEY_TOKEN = "wallet_auth_token"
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
