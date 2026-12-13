package app.tailz.ui

import android.content.Intent
import android.net.Uri
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.foundation.layout.offset
import app.tailz.Card
import app.tailz.Fmt
import app.tailz.Stage
import app.tailz.TailzState
import com.solana.mobilewalletadapter.clientlib.ActivityResultSender
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlin.math.abs
import kotlin.math.roundToInt

private val SOURCE = mapOf("trending" to "🔥 Trending", "new" to "🌱 Fresh", "volume" to "📈 Volume")

@Composable
fun PlayScreen(state: TailzState, sender: ActivityResultSender, onSeeResults: () -> Unit) {
    LaunchedEffect(Unit) { if (state.deck == null) state.loadDeck() }
    val deck = state.deck

    when {
        state.deckError != null && deck == null -> Centered {
            Text("Couldn't load today's deck", fontWeight = FontWeight.Bold)
            Text(state.deckError ?: "", color = Tz.Muted, fontSize = 13.sp, textAlign = TextAlign.Center)
            Spacer(Modifier.height(16.dp))
            Button(onClick = { state.loadDeck() }) { Text("Try again") }
        }
        deck == null -> Centered {
            CircularProgressIndicator(color = Tz.VioletLight)
            Spacer(Modifier.height(12.dp))
            Text("Digging through the long tail…", color = Tz.Muted, fontSize = 13.sp)
        }
        deck.cards.isNotEmpty() && state.openCards.isEmpty() -> LockedIn(state, onSeeResults)
        state.remaining.isEmpty() && state.picks.isNotEmpty() -> Summary(state, sender)
        else -> Swiping(state)
    }
}

@Composable
private fun Centered(content: @Composable () -> Unit) {
    Column(
        Modifier.fillMaxSize().padding(24.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) { content() }
}

@Composable
private fun Progress(state: TailzState) {
    val cards = state.openCards
    Row(horizontalArrangement = Arrangement.spacedBy(5.dp)) {
        cards.forEach { c ->
            val dir = state.picks.firstOrNull { it.first == c.mint }?.second
            Box(
                Modifier.width(22.dp).height(7.dp).clip(RoundedCornerShape(50))
                    .background(if (dir == "UP") Tz.Up else if (dir == "DOWN") Tz.Down else Tz.Line),
            )
        }
    }
}

@Composable
private fun Swiping(state: TailzState) {
    val remaining = state.remaining
    val top = remaining.firstOrNull() ?: return
    val scope = rememberCoroutineScope()
    val offsetX = remember(top.mint) { Animatable(0f) }

    Box(Modifier.fillMaxSize()) {
        Column(Modifier.fillMaxSize().padding(horizontal = 16.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Spacer(Modifier.height(4.dp))
            Text("DECK · ${state.deck?.date}", color = Tz.Faint, fontSize = 12.sp, letterSpacing = 2.sp, fontWeight = FontWeight.SemiBold)
            Spacer(Modifier.height(10.dp))
            Progress(state)
            Spacer(Modifier.height(14.dp))

            BoxWithConstraints(Modifier.fillMaxWidth().weight(1f)) {
                val widthPx = with(LocalDensity.current) { maxWidth.toPx() }
                val threshold = widthPx * 0.28f
                fun fling(dir: String) = scope.launch {
                    offsetX.animateTo(if (dir == "UP") widthPx * 1.5f else -widthPx * 1.5f, tween(240))
                    state.swipe(top, dir)
                }
                // next card peeking behind
                remaining.getOrNull(1)?.let { next ->
                    SwipeCardView(next, Modifier.fillMaxSize().padding(top = 14.dp).graphicsLayer { scaleX = 0.95f; scaleY = 0.95f; alpha = 0.6f }, 0f)
                }
                SwipeCardView(
                    top,
                    Modifier.fillMaxSize()
                        .offset { IntOffset(offsetX.value.roundToInt(), 0) }
                        .graphicsLayer { rotationZ = offsetX.value / widthPx * 18f }
                        .pointerInput(top.mint) {
                            detectHorizontalDragGestures(
                                onDragEnd = {
                                    when {
                                        offsetX.value > threshold -> fling("UP")
                                        offsetX.value < -threshold -> fling("DOWN")
                                        else -> scope.launch { offsetX.animateTo(0f, spring()) }
                                    }
                                },
                                onHorizontalDrag = { change, amount ->
                                    change.consume()
                                    scope.launch { offsetX.snapTo(offsetX.value + amount) }
                                },
                            )
                        },
                    offsetX.value / threshold,
                )
            }

            Spacer(Modifier.height(18.dp))
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(28.dp)) {
                RoundButton("↓", Tz.Down, 64) { scope.launch { offsetX.animateTo(-widthGuess, tween(240)); state.swipe(top, "DOWN") } }
                RoundButton("↺", Tz.Muted, 44, enabled = state.picks.isNotEmpty()) { state.undo() }
                RoundButton("↑", Tz.Up, 64) { scope.launch { offsetX.animateTo(widthGuess, tween(240)); state.swipe(top, "UP") } }
            }
            Text("Swipe right = up · left = down", color = Tz.Faint, fontSize = 11.sp, modifier = Modifier.padding(top = 10.dp, bottom = 8.dp))
        }
        ToastHost(state, Modifier.align(Alignment.BottomCenter).padding(bottom = 120.dp))
    }
}

private const val widthGuess = 1600f

@Composable
private fun RoundButton(label: String, color: Color, size: Int, enabled: Boolean = true, onClick: () -> Unit) {
    OutlinedButton(
        onClick = onClick,
        enabled = enabled,
        shape = CircleShape,
        border = BorderStroke(2.dp, color.copy(alpha = if (enabled) 0.7f else 0.2f)),
        contentPadding = androidx.compose.foundation.layout.PaddingValues(0.dp),
        modifier = Modifier.size(size.dp),
    ) { Text(label, color = color, fontSize = (size / 3).sp, fontWeight = FontWeight.Bold) }
}

@Composable
private fun SwipeCardView(card: Card, modifier: Modifier, drag: Float) {
    val change = card.priceChange24h
    Box(
        modifier.clip(RoundedCornerShape(28.dp))
            .background(Brush.verticalGradient(listOf(Tz.Surface2, Tz.Surface)))
            .border(
                BorderStroke(if (abs(drag) > 0.2f) 2.dp else 1.dp, when {
                    drag > 0.2f -> Tz.Up.copy(alpha = drag.coerceAtMost(1f))
                    drag < -0.2f -> Tz.Down.copy(alpha = (-drag).coerceAtMost(1f))
                    else -> Tz.Line
                }),
                RoundedCornerShape(28.dp),
            )
            .padding(20.dp),
    ) {
        Column(Modifier.fillMaxSize()) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                TokenLogo(card.imageUrl, card.symbol, 48)
                Spacer(Modifier.width(12.dp))
                Column(Modifier.weight(1f)) {
                    Text("\$${card.symbol}", fontSize = 24.sp, fontWeight = FontWeight.Black, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    Text(card.name, color = Tz.Muted, fontSize = 13.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
                Text(
                    SOURCE[card.source] ?: card.source,
                    fontSize = 11.sp,
                    color = Tz.Muted,
                    modifier = Modifier.clip(RoundedCornerShape(50)).background(Tz.Line).padding(horizontal = 8.dp, vertical = 3.dp),
                )
            }
            Spacer(Modifier.height(18.dp))
            Row(verticalAlignment = Alignment.Bottom) {
                Text(Fmt.usdPrice(card.priceUsd), fontSize = 30.sp, fontWeight = FontWeight.Black, modifier = Modifier.weight(1f))
                Text(
                    "${Fmt.pct(change)} 24h",
                    color = if ((change ?: 0.0) >= 0) Tz.Up else Tz.Down,
                    fontWeight = FontWeight.Bold,
                    fontSize = 15.sp,
                )
            }
            Sparkline(card.sparkline, Modifier.fillMaxWidth().weight(1f).padding(vertical = 14.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                val (capLabel, capValue) = Fmt.capStat(card.marketCapUsd, card.fdvUsd)
                Stat(capLabel, capValue, Modifier.weight(1f))
                Stat("LIQUIDITY", Fmt.usdCompact(card.liquidityUsd), Modifier.weight(1f))
                Stat("VOL 24H", Fmt.usdCompact(card.volume24hUsd), Modifier.weight(1f))
                Stat("POOL AGE", Fmt.age(card.poolCreatedAt), Modifier.weight(1f))
            }
            Spacer(Modifier.height(16.dp))
            Text(
                "Will \$${card.symbol} go up or down in the next 24h?",
                fontWeight = FontWeight.Bold,
                fontSize = 17.sp,
                textAlign = TextAlign.Center,
                modifier = Modifier.fillMaxWidth(),
            )
        }
        // swipe stamps
        Text(
            "UP ↑", color = Tz.Up, fontWeight = FontWeight.Black, fontSize = 22.sp,
            modifier = Modifier.align(Alignment.TopEnd).rotate(12f).alpha(drag.coerceIn(0f, 1f))
                .border(3.dp, Tz.Up, RoundedCornerShape(10.dp)).padding(horizontal = 10.dp, vertical = 2.dp),
        )
        Text(
            "DOWN ↓", color = Tz.Down, fontWeight = FontWeight.Black, fontSize = 22.sp,
            modifier = Modifier.align(Alignment.TopStart).rotate(-12f).alpha((-drag).coerceIn(0f, 1f))
                .border(3.dp, Tz.Down, RoundedCornerShape(10.dp)).padding(horizontal = 10.dp, vertical = 2.dp),
        )
    }
}

@Composable
private fun Stat(label: String, value: String, modifier: Modifier) {
    Column(
        modifier.clip(RoundedCornerShape(14.dp)).background(Tz.Line).padding(vertical = 10.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(label, color = Tz.Faint, fontSize = 9.sp, letterSpacing = 0.5.sp, maxLines = 1)
        Text(value, fontWeight = FontWeight.Bold, fontSize = 14.sp, maxLines = 1)
    }
}

@Composable
private fun ToastHost(state: TailzState, modifier: Modifier) {
    val t = state.toast
    LaunchedEffect(t?.id) {
        if (t != null) {
            delay(2200)
            if (state.toast?.id == t.id) state.toast = null
        }
    }
    AnimatedVisibility(t != null, modifier = modifier, enter = fadeIn() + slideInVertically { it / 2 }, exit = fadeOut()) {
        val toast = state.toast ?: return@AnimatedVisibility
        Text(
            "👥 ${toast.text}",
            color = if (toast.agree) Color.White else Color(0xFF18181B),
            fontWeight = FontWeight.SemiBold,
            fontSize = 14.sp,
            textAlign = TextAlign.Center,
            modifier = Modifier.padding(horizontal = 24.dp).clip(RoundedCornerShape(18.dp))
                .background(if (toast.agree) Tz.Surface2 else Tz.Amber).padding(horizontal = 16.dp, vertical = 10.dp),
        )
    }
}

@Composable
private fun Summary(state: TailzState, sender: ActivityResultSender) {
    val deck = state.deck ?: return
    val ordered = deck.cards.mapNotNull { c -> state.picks.firstOrNull { it.first == c.mint }?.let { c to it.second } }
    val busy = state.stage != Stage.Idle
    Column(Modifier.fillMaxSize().padding(16.dp)) {
        Text("Your calls", fontSize = 22.sp, fontWeight = FontWeight.Black)
        Text("Calls settle 24h after you sign.", color = Tz.Muted, fontSize = 13.sp)
        Spacer(Modifier.height(12.dp))
        LazyColumn(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            items(ordered, key = { it.first.mint }) { (card, dir) ->
                Row(
                    Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(Tz.Line).padding(12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    TokenLogo(card.imageUrl, card.symbol, 34)
                    Spacer(Modifier.width(10.dp))
                    Column(Modifier.weight(1f)) {
                        Text("\$${card.symbol}", fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        CrowdBar(deck.sentiment[card.mint], Modifier.padding(top = 3.dp))
                    }
                    Text(if (dir == "UP") "↑ up" else "↓ down", color = if (dir == "UP") Tz.Up else Tz.Down, fontWeight = FontWeight.Bold)
                }
            }
        }
        state.lockError?.let { Text(it, color = Tz.Down, fontSize = 13.sp, modifier = Modifier.padding(top = 10.dp)) }
        Spacer(Modifier.height(12.dp))
        Button(
            onClick = { state.lockIn(sender) },
            enabled = !busy,
            colors = ButtonDefaults.buttonColors(containerColor = Tz.Violet),
            modifier = Modifier.fillMaxWidth().height(56.dp),
            shape = RoundedCornerShape(50),
        ) {
            if (busy) {
                CircularProgressIndicator(Modifier.size(18.dp), color = Color.White, strokeWidth = 2.dp)
                Spacer(Modifier.width(10.dp))
            }
            Text(
                if (!busy && state.wallet.address == null) "Connect wallet & lock in" else state.stage.label,
                fontWeight = FontWeight.Bold,
                fontSize = 16.sp,
            )
        }
        TextButton(onClick = { state.undo() }, enabled = !busy, modifier = Modifier.align(Alignment.CenterHorizontally)) {
            Text("Undo last swipe", color = Tz.Muted)
        }
        Text(
            "One signature writes all ${ordered.size} calls onchain (Solana memo). Network fee ≈ 0.00001 SOL. Game only, no money staked.",
            color = Tz.Faint,
            fontSize = 11.sp,
            textAlign = TextAlign.Center,
            modifier = Modifier.fillMaxWidth(),
        )
    }
}

@Composable
private fun LockedIn(state: TailzState, onSeeResults: () -> Unit) {
    val ctx = LocalContext.current
    val sig = state.lockedSignature
    val wallet = state.wallet.address
    Centered {
        Text("🔒", fontSize = 40.sp)
        Text("You're locked in for today", fontSize = 22.sp, fontWeight = FontWeight.Black, modifier = Modifier.padding(top = 8.dp))
        Text("Calls settle 24h after signing. New deck at 00:00 UTC.", color = Tz.Muted, fontSize = 13.sp, textAlign = TextAlign.Center, modifier = Modifier.padding(top = 6.dp))
        if (sig != null) {
            TextButton(onClick = { ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://solscan.io/tx/$sig"))) }) {
                Text("✓ Signed onchain · view on Solscan ↗", color = Tz.Up, fontWeight = FontWeight.SemiBold)
            }
        }
        Spacer(Modifier.height(16.dp))
        Button(onClick = onSeeResults, colors = ButtonDefaults.buttonColors(containerColor = Tz.Violet), shape = RoundedCornerShape(50)) {
            Text("See my calls", fontWeight = FontWeight.Bold)
        }
        if (wallet != null) {
            OutlinedButton(
                onClick = {
                    val text = "Locked in my calls on today's Tailz deck. Up or down on long-tail Solana tokens, signed onchain."
                    val url = "${app.tailz.BuildConfig.API_BASE}/profile/$wallet"
                    val intent = "https://x.com/intent/post?text=${Uri.encode(text)}&url=${Uri.encode(url)}"
                    ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(intent)))
                },
                shape = RoundedCornerShape(50),
                modifier = Modifier.padding(top = 10.dp),
            ) { Text("Share on X", color = Color.White) }
        }
    }
}
