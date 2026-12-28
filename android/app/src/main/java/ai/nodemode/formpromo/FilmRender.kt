package ai.nodemode.formpromo

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.os.Handler
import android.os.Looper
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import java.io.File
import java.io.OutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.nio.ByteBuffer
import java.util.concurrent.Executors

class FilmRender(
    private val context: Context,
    private val host: FrameLayout,
    private val job: Job,
    private val progress: (Int, Int) -> Unit,
    private val finished: (File?, String) -> Unit,
) {
    data class Job(val url: String, val bed: String, val width: Int, val height: Int, val fps: Int, val frames: Int, val name: String)

    private companion object {
        const val LOAD_MS = 60_000L
    }

    private val main = Handler(Looper.getMainLooper())
    private val io = Executors.newSingleThreadExecutor()
    private var view: WebView? = null
    private var ffmpeg: Process? = null
    private var input: OutputStream? = null
    private var bitmap: Bitmap? = null
    private var pixels: ByteBuffer? = null
    private var frame = 0
    private var over = false
    private lateinit var out: File

    fun start() {
        val program = File(context.applicationInfo.nativeLibraryDir, "libffmpeg.so")
        if (!program.isFile) {
            finish(null, "FFmpeg is not in this build of FormPromo for Android, so the film cannot be encoded here.")
            return
        }
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.VISUAL_STATE_CALLBACK)) {
            finish(null, "This Android System WebView cannot tell when a frame is drawn; update it from the Play Store.")
            return
        }
        io.execute {
            val failed = runCatching { open(program) }.exceptionOrNull()
            main.post { if (failed != null) finish(null, "FFmpeg did not start: ${failed.message}") else load() }
        }
    }

    fun cancel() = finish(null, "Cancelled.")

    private fun encoder(program: File): List<String> {
        val listed = runCatching {
            ProcessBuilder(program.path, "-hide_banner", "-encoders").redirectErrorStream(true).start().inputStream.bufferedReader().readText()
        }.getOrDefault("")
        return if (Regex("\\bh264_mediacodec\\b").containsMatchIn(listed)) listOf("-c:v", "h264_mediacodec", "-b:v", "16M") else listOf("-c:v", "mpeg4", "-q:v", "2")
    }

    private fun open(program: File) {
        val folder = File(File(context.filesDir, "FormPromo"), "Renders").apply { mkdirs() }
        out = File(folder, job.name)
        val bed = job.bed.takeIf { it.isNotBlank() }?.let { fetch(it, File(context.cacheDir, "render-bed")) }
        val cmd = mutableListOf(program.path, "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", "${job.width}x${job.height}",
            "-framerate", job.fps.toString(), "-i", "-")
        if (bed != null) cmd += listOf("-i", bed.path, "-map", "0:v", "-map", "1:a")
        cmd += encoder(program)
        cmd += listOf("-pix_fmt", "yuv420p")
        if (bed != null) cmd += listOf("-c:a", "aac", "-b:a", "256k", "-t", "%.4f".format(job.frames.toDouble() / job.fps))
        cmd += listOf("-movflags", "+faststart", out.path)
        val started = ProcessBuilder(cmd).redirectErrorStream(true).redirectOutput(File(context.cacheDir, "render-ffmpeg.log")).start()
        ffmpeg = started
        input = started.outputStream.buffered(1 shl 20)
    }

    private fun fetch(url: String, target: File): File {
        val link = URL(url).openConnection() as HttpURLConnection
        try {
            link.inputStream.use { from -> target.outputStream().use { from.copyTo(it) } }
        } finally {
            link.disconnect()
        }
        return target
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun load() {
        if (over) return
        val page = WebView(context)
        view = page
        page.setBackgroundColor(Color.BLACK)
        page.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            mediaPlaybackRequiresUserGesture = false
            textZoom = 100
            setSupportZoom(false)
        }
        page.isVerticalScrollBarEnabled = false
        page.isHorizontalScrollBarEnabled = false
        page.addJavascriptInterface(Steps(), "FormpromoRender")
        page.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView, url: String?) {
                if (over || frame != 0) return
                view.evaluateJavascript(
                    "document.documentElement.style.zoom=String(1/devicePixelRatio);document.documentElement.style.overflow='hidden';" +
                        "window.__fpSeek=function(f){Promise.resolve(window.filmReady).then(function(){return window.seekToFrame(f)})" +
                        ".then(function(){FormpromoRender.seeked(f)},function(e){FormpromoRender.failed(String(e))})};" +
                        "(function w(n){if(window.seekToFrame)window.__fpSeek(0);else if(n<240)setTimeout(function(){w(n+1)},250);else FormpromoRender.failed('the film page did not load')})(0)",
                    null,
                )
            }

            override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                finish(null, "The film page stopped: Android closed it.")
                return true
            }
        }
        host.addView(page, 0, FrameLayout.LayoutParams(job.width, job.height))
        page.visibility = View.VISIBLE
        bitmap = Bitmap.createBitmap(job.width, job.height, Bitmap.Config.ARGB_8888)
        pixels = ByteBuffer.allocate(job.width * job.height * 4)
        main.postDelayed({ if (!over && frame == 0) finish(null, "The film page did not load within a minute.") }, LOAD_MS)
        page.loadUrl(job.url)
    }

    private fun capture(f: Int) {
        val page = view ?: return
        if (over || f != frame) return
        WebViewCompat.postVisualStateCallback(page, f.toLong()) {
            if (over) return@postVisualStateCallback
            val image = bitmap ?: return@postVisualStateCallback
            val buffer = pixels ?: return@postVisualStateCallback
            image.eraseColor(Color.BLACK)
            page.draw(Canvas(image))
            buffer.rewind()
            image.copyPixelsToBuffer(buffer)
            val bytes = buffer.array()
            if (io.isShutdown) return@postVisualStateCallback
            io.execute {
                val wrote = runCatching { input?.write(bytes) }.isSuccess
                main.post {
                    if (!wrote) {
                        finish(null, "FFmpeg stopped while the film was being written.")
                        return@post
                    }
                    frame += 1
                    progress(frame, job.frames)
                    if (frame >= job.frames) close() else page.evaluateJavascript("window.__fpSeek($frame)", null)
                }
            }
        }
    }

    private fun close() {
        io.execute {
            val code = runCatching {
                input?.close()
                ffmpeg?.waitFor() ?: -1
            }.getOrDefault(-1)
            main.post {
                if (code == 0 && out.isFile) finish(out, "") else finish(null, "FFmpeg could not write the film (exit $code).")
            }
        }
    }

    private fun finish(file: File?, said: String) {
        if (over) return
        over = true
        if (file == null) {
            runCatching { input?.close() }
            ffmpeg?.destroy()
        }
        view?.let {
            host.removeView(it)
            it.destroy()
        }
        view = null
        bitmap?.recycle()
        bitmap = null
        io.shutdown()
        finished(file, said)
    }

    inner class Steps {
        @JavascriptInterface
        fun seeked(f: Int) {
            main.post { capture(f) }
        }

        @JavascriptInterface
        fun failed(why: String) {
            main.post { finish(null, "The film page stopped: $why") }
        }
    }
}
