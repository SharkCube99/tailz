package app.tailz.ui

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
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.tailz.Api
import app.tailz.Fmt
import app.tailz.LeaderEntry

private val MEDALS = listOf("🥇", "🥈", "🥉")

@Composable
fun LeaderboardScreen(me: String?) {
    var daily by remember { mutableStateOf(false) }
    var entries by remember(daily) { mutableStateOf<List<LeaderEntry>?>(null) }
    var error by remember(daily) { mutableStateOf<String?>(null) }

    LaunchedEffect(daily) {
        try {
            entries = Api.leaderboard(daily)
        } catch (e: Exception) {
            error = e.message ?: "Couldn't load the leaderboard"
        }
    }

    Column(Modifier.fillMaxSize().padding(horizontal = 16.dp)) {
        Text("Leaderboard", fontSize = 24.sp, fontWeight = FontWeight.Black, modifier = Modifier.padding(top = 8.dp))
        Text("Ranked by Alpha Score: points from correct calls.", color = Tz.Muted, fontSize = 13.sp)
        Spacer(Modifier.height(12.dp))
        Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(50)).background(Tz.Line).padding(4.dp)) {
            listOf(false to "All-time", true to "Today").forEach { (d, label) ->
                Text(
                    label,
                    fontWeight = FontWeight.SemiBold,
                    textAlign = TextAlign.Center,
                    color = if (daily == d) androidx.compose.ui.graphics.Color.White else Tz.Muted,
                    modifier = Modifier.weight(1f).clip(RoundedCornerShape(50))
                        .background(if (daily == d) Tz.Violet else androidx.compose.ui.graphics.Color.Transparent)
                        .clickable { daily = d }.padding(vertical = 9.dp),
                )
            }
        }
        Spacer(Modifier.height(12.dp))
        val list = entries
        when {
            error != null -> Text(error ?: "", color = Tz.Down, modifier = Modifier.padding(24.dp))
            list == null -> Box(Modifier.fillMaxWidth().padding(48.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = Tz.VioletLight) }
            list.isEmpty() -> Column(Modifier.fillMaxWidth().padding(top = 48.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                Text("🏆", fontSize = 36.sp)
                Text("No settled calls ${if (daily) "today" else "yet"}", fontWeight = FontWeight.Bold, modifier = Modifier.padding(top = 8.dp))
                Text("Calls settle 24h after lock-in. Be the first on the board.", color = Tz.Muted, fontSize = 13.sp, textAlign = TextAlign.Center)
            }
            else -> LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                itemsIndexed(list, key = { _, e -> e.wallet }) { i, e ->
                    val isMe = e.wallet == me
                    val settled = e.wins + e.losses
                    Row(
                        Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp))
                            .background(if (isMe) Tz.Violet.copy(alpha = 0.15f) else Tz.Line)
                            .then(if (isMe) Modifier.border(1.dp, Tz.Violet.copy(alpha = 0.6f), RoundedCornerShape(16.dp)) else Modifier)
                            .padding(horizontal = 14.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(MEDALS.getOrNull(i) ?: "${i + 1}", fontSize = 18.sp, fontWeight = FontWeight.Black, color = Tz.Muted, textAlign = TextAlign.Center, modifier = Modifier.width(32.dp))
                        Spacer(Modifier.width(8.dp))
                        Column(Modifier.weight(1f)) {
                            Text(Fmt.short(e.wallet) + if (isMe) "  (you)" else "", fontFamily = FontFamily.Monospace, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                            Text(
                                "${e.wins}W / ${e.losses}L" + (if (settled > 0) " · ${Math.round(e.wins * 100.0 / settled)}%" else "") + (e.streak?.takeIf { it > 0 }?.let { " · $it🔥" } ?: ""),
                                color = Tz.Muted,
                                fontSize = 12.sp,
                            )
                        }
                        Text("${e.points}", fontSize = 20.sp, fontWeight = FontWeight.Black)
                    }
                }
            }
        }
    }
}
