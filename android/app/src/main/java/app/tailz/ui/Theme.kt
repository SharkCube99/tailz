package app.tailz.ui

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

object Tz {
    val Bg = Color(0xFF09090B)
    val Surface = Color(0xFF18181B)
    val Surface2 = Color(0xFF27272A)
    val Violet = Color(0xFF8B5CF6)
    val VioletLight = Color(0xFFA78BFA)
    val Up = Color(0xFF34D399)
    val Down = Color(0xFFFB7185)
    val Amber = Color(0xFFFBBF24)
    val Muted = Color(0x99FFFFFF)
    val Faint = Color(0x59FFFFFF)
    val Line = Color(0x1AFFFFFF)
}

@Composable
fun TailzTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = darkColorScheme(
            primary = Tz.Violet,
            onPrimary = Color.White,
            background = Tz.Bg,
            onBackground = Color.White,
            surface = Tz.Surface,
            onSurface = Color.White,
            surfaceVariant = Tz.Surface2,
            onSurfaceVariant = Tz.Muted,
        ),
        content = content,
    )
}
