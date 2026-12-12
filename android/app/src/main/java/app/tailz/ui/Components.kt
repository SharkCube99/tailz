package app.tailz.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.tailz.Sentiment
import coil.compose.AsyncImage

@Composable
fun Logo(size: Int = 24) {
    Text(
        buildAnnotatedString {
            append("tail")
            withStyle(SpanStyle(color = Tz.VioletLight)) { append("z") }
        },
        fontSize = size.sp,
        fontWeight = FontWeight.Black,
    )
}

@Composable
fun TokenLogo(url: String?, symbol: String, size: Int = 40) {
    val m = Modifier.size(size.dp).clip(CircleShape).background(Tz.Surface2)
    if (url != null) {
        AsyncImage(model = url, contentDescription = null, contentScale = ContentScale.Crop, modifier = m)
    } else {
        Box(m.background(Tz.Violet.copy(alpha = 0.3f)), contentAlignment = Alignment.Center) {
            Text(symbol.take(2), fontSize = (size / 3).sp, fontWeight = FontWeight.Bold)
        }
    }
}

@Composable
fun Sparkline(points: List<Double>, modifier: Modifier = Modifier) {
    if (points.size < 2) {
        Box(modifier, contentAlignment = Alignment.Center) { Text("no chart data", color = Tz.Faint, fontSize = 12.sp) }
        return
    }
    val up = points.last() >= points.first()
    val color = if (up) Tz.Up else Tz.Down
    Canvas(modifier) {
        val min = points.min()
        val max = points.max()
        val span = (max - min).takeIf { it > 0 } ?: 1.0
        val pad = 4.dp.toPx()
        fun pt(i: Int) = Offset(
            x = size.width * i / (points.size - 1),
            y = (pad + (1 - (points[i] - min) / span) * (size.height - pad * 2)).toFloat(),
        )
        val line = Path().apply {
            moveTo(pt(0).x, pt(0).y)
            for (i in 1 until points.size) lineTo(pt(i).x, pt(i).y)
        }
        val fill = Path().apply {
            addPath(line)
            lineTo(size.width, size.height)
            lineTo(0f, size.height)
            close()
        }
        drawPath(fill, Brush.verticalGradient(listOf(color.copy(alpha = 0.35f), color.copy(alpha = 0f))))
        drawPath(line, color, style = Stroke(width = 2.dp.toPx(), cap = StrokeCap.Round, join = StrokeJoin.Round))
    }
}

/** Green/red split bar with "crowd N% up". */
@Composable
fun CrowdBar(s: Sentiment?, modifier: Modifier = Modifier) {
    if (s == null || s.total == 0) {
        Text("no crowd yet", color = Tz.Faint, fontSize = 11.sp, modifier = modifier)
        return
    }
    val pct = Math.round(s.up * 100.0 / s.total).toInt()
    Row(modifier, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        Box(
            Modifier.width(48.dp).height(6.dp).clip(RoundedCornerShape(50)).background(Tz.Down.copy(alpha = 0.7f)),
        ) {
            Box(Modifier.fillMaxHeight().width((48 * pct / 100).dp).background(Tz.Up))
        }
        Text("crowd $pct% up", color = Tz.Muted, fontSize = 11.sp)
    }
}

@Composable
fun Badge(text: String, fg: androidx.compose.ui.graphics.Color, bg: androidx.compose.ui.graphics.Color) {
    Text(
        text,
        color = fg,
        fontSize = 11.sp,
        fontWeight = FontWeight.Bold,
        modifier = Modifier.clip(RoundedCornerShape(50)).background(bg).padding(horizontal = 8.dp, vertical = 2.dp),
    )
}
