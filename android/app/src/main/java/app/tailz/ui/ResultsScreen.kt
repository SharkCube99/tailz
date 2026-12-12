package app.tailz.ui

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.tailz.Api
import app.tailz.BuildConfig
import app.tailz.Fmt
import app.tailz.Profile
import app.tailz.ProfileCall
import app.tailz.WalletManager
import com.solana.mobilewalletadapter.clientlib.ActivityResultSender
import kotlinx.coroutines.launch

@Composable
fun ResultsScreen(wallet: WalletManager, sender: ActivityResultSender) {
    val address = wallet.address
    val scope = rememberCoroutineScope()
    var profile by remember(address) { mutableStateOf<Profile?>(null) }
    var error by remember(address) { mutableStateOf<String?>(null) }
    var reload by remember { mutableIntStateOf(0) }
    var connectError by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(address, reload) {
        if (address == null) return@LaunchedEffect
        error = null
        try {
            profile = Api.profile(address)
        } catch (e: Exception) {
            error = e.message ?: "Couldn't load your calls"
        }
    }

    if (address == null) {
        Column(Modifier.fillMaxSize().padding(24.dp), verticalArrangement = Arrangement.Center, horizontalAlignment = Alignment.CenterHorizontally) {
            Text("Connect a wallet to see your calls", fontSize = 20.sp, fontWeight = FontWeight.Black, textAlign = TextAlign.Center)
            Spacer(Modifier.height(20.dp))
            Button(
                onClick = { scope.launch { connectError = runCatching { wallet.connect(sender) }.exceptionOrNull()?.message } },
                colors = ButtonDefaults.buttonColors(containerColor = Tz.Violet),
                shape = RoundedCornerShape(50),
            ) { Text("Connect wallet", fontWeight = FontWeight.Bold) }
            connectError?.let { Text(it, color = Tz.Down, fontSize = 13.sp, modifier = Modifier.padding(top = 12.dp), textAlign = TextAlign.Center) }
        }
        return
    }

    val p = profile
    when {
        error != null && p == null -> Column(Modifier.fillMaxSize(), verticalArrangement = Arrangement.Center, horizontalAlignment = Alignment.CenterHorizontally) {
            Text(error ?: "", color = Tz.Down)
            OutlinedButton(onClick = { reload++ }, modifier = Modifier.padding(top = 12.dp)) { Text("Retry", color = Color.White) }
        }
        p == null -> Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = Tz.VioletLight) }
        else -> {
            val open = p.calls.filter { it.status == "OPEN" }
            val settled = p.calls.filter { it.status != "OPEN" }
            LazyColumn(Modifier.fillMaxSize().padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                item { StatsHeader(p, onRefresh = { reload++ }) }
                if (p.calls.isEmpty()) item {
                    Text("No calls yet. Swipe today's deck and lock in.", color = Tz.Muted, modifier = Modifier.fillMaxWidth().padding(24.dp), textAlign = TextAlign.Center)
                }
                if (open.isNotEmpty()) item { SectionLabel("OPEN · ${open.size}") }
                items(open, key = { "o" + it.txSignature + it.mint }) { CallRow(it) }
                if (settled.isNotEmpty()) item { SectionLabel("SETTLED · ${settled.size}") }
                items(settled, key = { "s" + it.txSignature + it.mint }) { CallRow(it) }
                item { Spacer(Modifier.height(16.dp)) }
            }
        }
    }
}

@Composable
private fun SectionLabel(text: String) {
    Text(text, color = Tz.Faint, fontSize = 12.sp, letterSpacing = 2.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(top = 12.dp, bottom = 2.dp))
}

@Composable
private fun StatsHeader(p: Profile, onRefresh: () -> Unit) {
    val ctx = LocalContext.current
    Column(
        Modifier.fillMaxWidth().padding(top = 8.dp).clip(RoundedCornerShape(24.dp))
            .background(Brush.linearGradient(listOf(Tz.Violet.copy(alpha = 0.25f), Tz.Surface)))
            .border(1.dp, Tz.Line, RoundedCornerShape(24.dp)).padding(18.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text("ALPHA SCORE", color = Tz.Muted, fontSize = 12.sp, letterSpacing = 2.sp, fontWeight = FontWeight.SemiBold)
                Text("${p.totalPoints}", fontSize = 44.sp, fontWeight = FontWeight.Black)
            }
            Text(
                Fmt.short(p.wallet) + " ↻",
                color = Tz.Muted,
                fontSize = 12.sp,
                modifier = Modifier.clip(RoundedCornerShape(50)).background(Tz.Line).clickable { onRefresh() }.padding(horizontal = 10.dp, vertical = 4.dp),
            )
        }
        Spacer(Modifier.height(12.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            MiniStat("WIN RATE", p.winRate?.let { "${Math.round(it * 100)}%" } ?: "—", Modifier.weight(1f))
            MiniStat("STREAK", "${p.currentStreak} 🔥", Modifier.weight(1f))
            MiniStat("W / L", "${p.wins}/${p.losses}", Modifier.weight(1f))
        }
        Spacer(Modifier.height(12.dp))
        OutlinedButton(
            onClick = {
                val settled = p.wins + p.losses
                val text = if (settled == 0) "I'm swiping the Solana long tail on Tailz. Up or down in 24h? Calls signed onchain."
                else "My Tailz Alpha Score: ${p.totalPoints} (${p.wins}W/${p.losses}L, ${Math.round(p.wins * 100.0 / settled)}% hit rate). Can you read the Solana long tail better?"
                val url = "${BuildConfig.API_BASE}/profile/${p.wallet}"
                ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://x.com/intent/post?text=${Uri.encode(text)}&url=${Uri.encode(url)}")))
            },
            shape = RoundedCornerShape(50),
            modifier = Modifier.fillMaxWidth(),
        ) { Text("Share on X", color = Color.White, fontWeight = FontWeight.Bold) }
    }
}

@Composable
private fun MiniStat(label: String, value: String, modifier: Modifier) {
    Column(modifier.clip(RoundedCornerShape(14.dp)).background(Color(0x33000000)).padding(vertical = 10.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Text(label, color = Tz.Faint, fontSize = 10.sp, letterSpacing = 1.sp)
        Text(value, fontWeight = FontWeight.Black, fontSize = 18.sp)
    }
}

@Composable
private fun CallRow(c: ProfileCall) {
    val ctx = LocalContext.current
    val label = if (c.rugged) "RUGGED" else c.status
    val (fg, bg) = when (label) {
        "WIN" -> Tz.Up to Tz.Up.copy(alpha = 0.15f)
        "LOSS" -> Tz.Down to Tz.Down.copy(alpha = 0.15f)
        "RUGGED" -> Tz.Amber to Tz.Amber.copy(alpha = 0.15f)
        else -> Tz.Muted to Tz.Line
    }
    Row(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(Tz.Line)
            .clickable { ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://solscan.io/tx/${c.txSignature}"))) }
            .padding(12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        TokenLogo(c.imageUrl, c.symbol, 36)
        Spacer(Modifier.width(10.dp))
        Column(Modifier.weight(1f)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text("\$${c.symbol}", fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f, fill = false))
                Spacer(Modifier.width(6.dp))
                Text(if (c.direction == "UP") "↑ up" else "↓ down", color = if (c.direction == "UP") Tz.Up else Tz.Down, fontSize = 12.sp)
            }
            Text(
                if (c.status == "OPEN") "at ${Fmt.usdPrice(c.priceAtCall)} · ${Fmt.until(c.settleAt)}"
                else c.tokenReturn?.let { "${Fmt.pct(it * 100)} in 24h" } ?: "no price",
                color = Tz.Muted,
                fontSize = 12.sp,
            )
            CrowdBar(c.crowd, Modifier.padding(top = 3.dp))
        }
        Column(horizontalAlignment = Alignment.End) {
            Badge(label, fg, bg)
            Text(if (c.status == "OPEN") "tx ↗" else "+${c.points}", color = Tz.Muted, fontSize = 12.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(top = 4.dp))
        }
    }
}
