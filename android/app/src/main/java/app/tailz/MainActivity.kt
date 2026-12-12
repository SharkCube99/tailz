package app.tailz

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.tailz.ui.LeaderboardScreen
import app.tailz.ui.Logo
import app.tailz.ui.PlayScreen
import app.tailz.ui.ResultsScreen
import app.tailz.ui.TailzTheme
import app.tailz.ui.UpdateRequired
import app.tailz.ui.Tz
import coil.Coil
import coil.ImageLoader
import com.solana.mobilewalletadapter.clientlib.ActivityResultSender
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    /** Bumped on every resume so the update check re-runs when the player comes back to the app. */
    private val resumeTick = mutableIntStateOf(0)

    override fun onResume() {
        super.onResume()
        resumeTick.intValue++
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(android.graphics.Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.dark(android.graphics.Color.TRANSPARENT),
        )
        // Must be created before the activity is STARTED (it registers an activity-result launcher).
        val sender = ActivityResultSender(this)
        Coil.setImageLoader(ImageLoader.Builder(applicationContext).okHttpClient { Api.http }.crossfade(true).build())
        val wallet = WalletManager(applicationContext)
        setContent {
            TailzTheme {
                var update by remember { mutableStateOf<AppUpdate?>(null) }
                LaunchedEffect(resumeTick.intValue) { Api.appUpdate()?.let { update = it } }
                val u = update
                if (u != null && u.required) UpdateRequired(u) else TailzApp(sender, wallet)
            }
        }
    }
}

private data class Tab(val label: String, val icon: String)

private val TABS = listOf(Tab("Play", "🃏"), Tab("Results", "📊"), Tab("Leaderboard", "🏆"))

@Composable
private fun TailzApp(sender: ActivityResultSender, wallet: WalletManager) {
    val scope = rememberCoroutineScope()
    val ctx = androidx.compose.ui.platform.LocalContext.current
    val state = remember { TailzState(ctx.applicationContext, wallet, scope) }
    var tab by remember { mutableIntStateOf(0) }

    Scaffold(
        containerColor = Tz.Bg,
        topBar = { TopBar(sender, wallet, onWalletChanged = { state.loadDeck() }) },
        bottomBar = {
            NavigationBar(containerColor = Tz.Bg, tonalElevation = 0.dp) {
                TABS.forEachIndexed { i, t ->
                    NavigationBarItem(
                        selected = tab == i,
                        onClick = { tab = i },
                        icon = { Text(t.icon, fontSize = 20.sp) },
                        label = { Text(t.label, fontSize = 11.sp, fontWeight = FontWeight.SemiBold) },
                        colors = NavigationBarItemDefaults.colors(
                            selectedTextColor = Color.White,
                            unselectedTextColor = Tz.Faint,
                            indicatorColor = Tz.Violet.copy(alpha = 0.25f),
                        ),
                    )
                }
            }
        },
    ) { padding ->
        Box(Modifier.fillMaxSize().padding(padding)) {
            when (tab) {
                0 -> PlayScreen(state, sender, onSeeResults = { tab = 1 })
                1 -> ResultsScreen(wallet, sender)
                else -> LeaderboardScreen(wallet.address)
            }
        }
    }
}

@Composable
private fun TopBar(sender: ActivityResultSender, wallet: WalletManager, onWalletChanged: () -> Unit) {
    val scope = rememberCoroutineScope()
    var menu by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    Column(Modifier.fillMaxWidth().background(Tz.Bg).statusBarsPadding()) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
            Logo(26)
            Box(Modifier.weight(1f))
            val address = wallet.address
            Box {
                Text(
                    when {
                        busy -> "Connecting…"
                        address != null -> Fmt.short(address)
                        else -> "Connect wallet"
                    },
                    color = Color.White,
                    fontWeight = FontWeight.Bold,
                    fontSize = 13.sp,
                    modifier = Modifier.clip(RoundedCornerShape(50)).background(Tz.Violet)
                        .clickable(enabled = !busy) {
                            if (address != null) {
                                menu = true
                            } else {
                                busy = true
                                error = null
                                scope.launch {
                                    error = runCatching { wallet.connect(sender) }.exceptionOrNull()?.message
                                    busy = false
                                    if (error == null) onWalletChanged()
                                }
                            }
                        }
                        .padding(horizontal = 14.dp, vertical = 9.dp),
                )
                DropdownMenu(expanded = menu, onDismissRequest = { menu = false }) {
                    DropdownMenuItem(text = { Text("Disconnect") }, onClick = {
                        menu = false
                        wallet.disconnect()
                        onWalletChanged()
                    })
                }
            }
        }
        error?.let { Text(it, color = Tz.Down, fontSize = 12.sp, modifier = Modifier.padding(horizontal = 16.dp, vertical = 2.dp)) }
    }
}
