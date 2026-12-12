package app.tailz.ui

import android.app.Activity
import android.content.Intent
import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.tailz.AppUpdate
import app.tailz.BuildConfig

/** Blocking screen shown instead of the app when this install is older than the minimum version. */
@Composable
fun UpdateRequired(update: AppUpdate) {
    val ctx = LocalContext.current
    // Back leaves the app; there is no way past this screen without updating.
    BackHandler { (ctx as? Activity)?.finish() }
    // Shown outside the Scaffold, so set the default text color explicitly (otherwise it is black).
    CompositionLocalProvider(LocalContentColor provides Color.White) {
    Box(Modifier.fillMaxSize().background(Tz.Bg).padding(24.dp), contentAlignment = Alignment.Center) {
        Column(
            Modifier.fillMaxWidth().clip(RoundedCornerShape(28.dp)).background(Tz.Surface)
                .border(1.dp, Tz.Line, RoundedCornerShape(28.dp)).padding(24.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Logo(30)
            Text("⬆️", fontSize = 40.sp, modifier = Modifier.padding(top = 4.dp))
            Text("Update required", fontSize = 22.sp, fontWeight = FontWeight.Black)
            Text(
                "Tailz ${update.latestVersionName} is out. Update to keep playing. You have ${BuildConfig.VERSION_NAME}.",
                color = Tz.Muted,
                fontSize = 14.sp,
                textAlign = TextAlign.Center,
            )
            if (update.notes.isNotBlank()) {
                Text(
                    update.notes,
                    fontSize = 13.sp,
                    color = Tz.Muted,
                    modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(Tz.Line).padding(12.dp),
                )
            }
            Spacer(Modifier.height(6.dp))
            Button(
                onClick = { ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(update.apkUrl))) },
                colors = ButtonDefaults.buttonColors(containerColor = Tz.Violet),
                shape = RoundedCornerShape(50),
                modifier = Modifier.fillMaxWidth().height(52.dp),
            ) { Text("Download update", fontWeight = FontWeight.Bold, fontSize = 16.sp) }
            Text(
                "Open the downloaded file and tap Update. Your wallet and calls stay as they are.",
                color = Tz.Faint,
                fontSize = 11.sp,
                textAlign = TextAlign.Center,
            )
        }
    }
    }
}
