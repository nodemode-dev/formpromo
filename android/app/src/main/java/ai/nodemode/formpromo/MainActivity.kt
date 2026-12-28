package ai.nodemode.formpromo

import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Color
import android.hardware.input.InputManager
import android.net.Uri
import android.os.Bundle
import android.util.Log
import android.view.InputDevice
import android.view.View
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.ScriptHandler
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

class MainActivity : AppCompatActivity() {
    private companion object {
        var windows = 0
    }

    private class Saving(val file: File, val answer: (String) -> Unit)

    private lateinit var root: FrameLayout
    private var web: WebView? = null
    private var origin: String? = null
    private var shown = false
    private var loaded = false
    private val incoming = mutableListOf<JSONObject>()
    private val io = Executors.newSingleThreadExecutor()
    private var choosing: ValueCallback<Array<Uri>>? = null
    private var saving: String? = null
    private var savingFile: Saving? = null
    private var savingFolder: Saving? = null
    private var render: FilmRender? = null
    private var told = ""
    private var platform: ScriptHandler? = null
    private var asking: String? = null

    private val gone: () -> Unit = {
        if (!isDestroyed) {
            shut()
            say(getString(R.string.engine_stopped))
        }
    }

    private val allow = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        asking?.let { done(it, if (granted) "yes" else "") }
        asking = null
    }

    private val devices = object : InputManager.InputDeviceListener {
        override fun onInputDeviceAdded(deviceId: Int) = reform()
        override fun onInputDeviceRemoved(deviceId: Int) = reform()
        override fun onInputDeviceChanged(deviceId: Int) = reform()
    }

    private val chooser = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        val callback = choosing ?: return@registerForActivityResult
        choosing = null
        val data = result.data
        val clips = data?.clipData
        val picked = when {
            result.resultCode != RESULT_OK -> null
            clips != null -> Array(clips.itemCount) { clips.getItemAt(it).uri }
            data?.data != null -> arrayOf(data.data!!)
            else -> null
        }
        callback.onReceiveValue(picked)
    }

    private val saver = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        val url = saving ?: return@registerForActivityResult
        saving = null
        val uri = result.data?.data
        if (result.resultCode != RESULT_OK || uri == null) return@registerForActivityResult
        io.execute {
            val ok = runCatching {
                val link = URL(url).openConnection() as HttpURLConnection
                try {
                    link.inputStream.use { input -> contentResolver.openOutputStream(uri, "wt")?.use { out -> input.copyTo(out) } } != null
                } finally {
                    link.disconnect()
                }
            }.getOrDefault(false)
            val label = if (ok) Files.displayName(this, uri).orEmpty() else ""
            runOnUiThread { Toast.makeText(this, if (ok) getString(R.string.saved, label) else getString(R.string.save_failed), Toast.LENGTH_LONG).show() }
        }
    }

    private val fileSaver = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        val job = savingFile ?: return@registerForActivityResult
        savingFile = null
        val uri = result.data?.data
        if (result.resultCode != RESULT_OK || uri == null) {
            job.answer("")
            return@registerForActivityResult
        }
        io.execute {
            val ok = Files.copyOut(this, job.file, uri)
            val label = if (ok) Files.displayName(this, uri) ?: job.file.name else ""
            runOnUiThread {
                if (!ok) saveFailed()
                job.answer(label)
            }
        }
    }

    private val folderSaver = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        val job = savingFolder ?: return@registerForActivityResult
        savingFolder = null
        val tree = result.data?.data
        if (result.resultCode != RESULT_OK || tree == null) {
            job.answer("")
            return@registerForActivityResult
        }
        io.execute {
            val got = Files.copyTree(this, job.file, tree)
            val said = JSONObject().put("files", got.done).put("of", got.of).put("name", got.name).toString()
            runOnUiThread { job.answer(said) }
        }
    }

    private fun saveFailed() = Toast.makeText(this, R.string.save_failed, Toast.LENGTH_LONG).show()

    private fun saveFile(file: File, name: String, mime: String, answer: (String) -> Unit) {
        savingFile?.answer?.invoke("")
        savingFile = Saving(file, answer)
        val ask = Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(mime).putExtra(Intent.EXTRA_TITLE, name)
        try {
            fileSaver.launch(ask)
        } catch (_: ActivityNotFoundException) {
            savingFile = null
            saveFailed()
            answer("")
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        windows++
        WebView.enableSlowWholeDocumentDraw()
        root = FrameLayout(this).apply { setBackgroundColor(Color.BLACK) }
        setContentView(root)
        ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime())
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            WindowInsetsCompat.CONSUMED
        }
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                val view = web
                if (view != null && view.canGoBack()) view.goBack() else moveTaskToBack(true)
            }
        })
        (application as FormpromoApp).engine.onGone = gone
        take(intent)
        begin()
    }

    private fun shut() {
        render?.cancel()
        web?.let {
            root.removeView(it)
            it.destroy()
        }
        web = null
        loaded = false
        shown = false
    }

    private fun begin() {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            say(getString(R.string.webview_old), false)
            return
        }
        val engine = (application as FormpromoApp).engine
        engine.whenReady { result ->
            if (isDestroyed) return@whenReady
            result.onSuccess { address ->
                engine.windowScript { kept ->
                    if (isDestroyed) return@windowScript
                    engine.claim { code ->
                        if (isDestroyed) return@claim
                        if (code != null) open(address, code, kept) else say(getString(R.string.engine_failed, getString(R.string.no_claim)))
                    }
                }
            }.onFailure {
                say(if (it is SecretKeyError) it.message.orEmpty() else getString(R.string.engine_failed, it.message ?: it.javaClass.simpleName))
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        take(intent)
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        reform()
    }

    override fun onStart() {
        super.onStart()
        (getSystemService(INPUT_SERVICE) as InputManager).registerInputDeviceListener(devices, null)
        web?.onResume()
        reform()
    }

    override fun onResume() {
        super.onResume()
        web?.evaluateJavascript("window.dispatchEvent(new CustomEvent('form-resume'));", null)
    }

    override fun onStop() {
        web?.onPause()
        (getSystemService(INPUT_SERVICE) as InputManager).unregisterInputDeviceListener(devices)
        super.onStop()
    }

    private fun pointer(): Boolean = InputDevice.getDeviceIds().any { id ->
        InputDevice.getDevice(id)?.let {
            !it.isVirtual && !it.supportsSource(InputDevice.SOURCE_TOUCHSCREEN) && !it.supportsSource(InputDevice.SOURCE_STYLUS) &&
                (it.supportsSource(InputDevice.SOURCE_MOUSE) || it.supportsSource(InputDevice.SOURCE_TOUCHPAD))
        } == true
    }

    private fun keyboard(): Boolean = resources.configuration.keyboard == Configuration.KEYBOARD_QWERTY &&
        resources.configuration.hardKeyboardHidden != Configuration.HARDKEYBOARDHIDDEN_YES

    private fun formFactor(): String {
        val wide = resources.configuration.screenWidthDp
        return when {
            wide >= 1024 && pointer() -> "desktop"
            wide >= 600 -> "tablet"
            else -> "phone"
        }
    }

    private fun platformScript(): String =
        "window.__FORM_PLATFORM__ = Object.freeze({os: \"android\", form: \"${formFactor()}\", keyboard: ${keyboard()}});"

    private fun reform() {
        val view = web ?: return
        val here = origin ?: return
        val now = platformScript()
        if (now == told) return
        told = now
        platform?.remove()
        platform = WebViewCompat.addDocumentStartJavaScript(view, now, setOf(here))
        view.evaluateJavascript("${now}window.dispatchEvent(new CustomEvent('form-platform'));", null)
    }

    override fun onDestroy() {
        val engine = (application as FormpromoApp).engine
        if (engine.onGone === gone) engine.onGone = null
        shut()
        windows--
        if (isFinishing && windows == 0) engine.stop()
        super.onDestroy()
    }

    private fun say(text: String, again: Boolean = true) {
        val gap = (24 * resources.displayMetrics.density).toInt()
        val column = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(gap, gap, gap, gap)
        }
        column.addView(TextView(this).apply {
            setTextColor(Color.rgb(237, 237, 237))
            textSize = 16f
            setTextIsSelectable(true)
            this.text = text
        })
        if (again) column.addView(Button(this).apply {
            setText(R.string.try_again)
            setOnClickListener {
                isEnabled = false
                begin()
            }
        }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = gap })
        root.removeAllViews()
        root.addView(ScrollView(this).apply { addView(column) })
    }

    private fun shared(intent: Intent): List<Uri> = when (intent.action) {
        Intent.ACTION_VIEW -> listOfNotNull(intent.data)
        Intent.ACTION_SEND -> listOfNotNull(intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java))
        Intent.ACTION_SEND_MULTIPLE -> intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM, Uri::class.java).orEmpty()
        else -> emptyList()
    }

    private fun take(intent: Intent?) {
        if (intent == null) return
        val uris = shared(intent)
        if (uris.isEmpty()) return
        val type = intent.type
        intent.action = Intent.ACTION_MAIN
        if (uris.any { it.scheme != "content" }) {
            Toast.makeText(this, R.string.open_failed, Toast.LENGTH_LONG).show()
            return
        }
        io.execute {
            val items = uris.mapNotNull { uri -> Files.bringIn(this, uri, type ?: contentResolver.getType(uri))?.let { JSONObject().put("path", it.path).put("name", it.name) } }
            runOnUiThread {
                when {
                    items.size < uris.size && items.isEmpty() -> Toast.makeText(this, R.string.open_failed, Toast.LENGTH_LONG).show()
                    loaded -> hand(items)
                    else -> incoming.addAll(items)
                }
                if (items.isNotEmpty() && items.size < uris.size) Toast.makeText(this, R.string.open_failed, Toast.LENGTH_LONG).show()
            }
        }
    }

    private fun hand(items: List<JSONObject>) {
        val list = JSONArray(items).toString()
        web?.evaluateJavascript("(function f(n){if(window.formpromoOpenFiles)window.formpromoOpenFiles($list);else if(n<60)setTimeout(function(){f(n+1)},250)})(0)", null)
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun open(address: Engine.Address, code: String, kept: String) {
        origin = address.origin
        val view = WebView(this)
        web = view
        view.setBackgroundColor(Color.BLACK)
        view.visibility = View.INVISIBLE
        view.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = true
            setSupportMultipleWindows(false)
            setSupportZoom(false)
            builtInZoomControls = false
            displayZoomControls = false
            textZoom = 100
            mediaPlaybackRequiresUserGesture = true
            userAgentString = "$userAgentString FormPromo-Android/${BuildConfig.VERSION_NAME}"
        }
        if (kept.isNotEmpty()) WebViewCompat.addDocumentStartJavaScript(view, kept, setOf(address.origin))
        told = platformScript()
        platform = WebViewCompat.addDocumentStartJavaScript(view, told, setOf(address.origin))
        view.addJavascriptInterface(Bridge(), "FormpromoAndroid")
        view.setDownloadListener { url, _, disposition, mime, _ ->
            if (!ours(Uri.parse(url))) {
                Log.w("FormPromo", "a download nobody handles: $mime ${url.substringBefore(':').take(20)}")
                Toast.makeText(this, R.string.download_unhandled, Toast.LENGTH_LONG).show()
                return@setDownloadListener
            }
            saving = url
            val ask = Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType(mime?.takeIf { it.isNotBlank() } ?: "application/octet-stream")
                .putExtra(Intent.EXTRA_TITLE, URLUtil.guessFileName(url, disposition, mime))
            try {
                saver.launch(ask)
            } catch (_: ActivityNotFoundException) {
                saving = null
                saveFailed()
            }
        }
        view.webViewClient = object : WebViewClient() {
            private var broken = false

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                if (ours(request.url)) return false
                runCatching { startActivity(Intent(Intent.ACTION_VIEW, request.url).addCategory(Intent.CATEGORY_BROWSABLE)) }
                return true
            }

            override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                if (!request.isForMainFrame || broken) return
                broken = true
                val why = error.description.toString()
                root.post {
                    if (web === view) {
                        shut()
                        say(getString(R.string.window_failed, why))
                    }
                }
            }

            override fun onPageFinished(view: WebView, url: String?) {
                if (broken || !ours(Uri.parse(url ?: ""))) return
                loaded = true
                if (!shown) {
                    shown = true
                    view.visibility = View.VISIBLE
                }
                if (incoming.isNotEmpty()) {
                    hand(incoming.toList())
                    incoming.clear()
                }
            }

            override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                root.removeView(view)
                view.destroy()
                web = null
                loaded = false
                shown = false
                recreate()
                return true
            }
        }
        view.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
                choosing?.onReceiveValue(null)
                choosing = callback
                val types = params.acceptTypes.flatMap { it.split(',') }.map { it.trim() }.filter { it.contains('/') }
                val pick = Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).apply {
                    type = types.singleOrNull() ?: "*/*"
                    if (types.size > 1) putExtra(Intent.EXTRA_MIME_TYPES, types.toTypedArray())
                    putExtra(Intent.EXTRA_ALLOW_MULTIPLE, params.mode == FileChooserParams.MODE_OPEN_MULTIPLE)
                }
                return try {
                    chooser.launch(pick)
                    true
                } catch (_: ActivityNotFoundException) {
                    choosing = null
                    false
                }
            }
        }
        root.removeAllViews()
        root.addView(view, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        view.loadUrl("${address.origin}/#claim=$code")
    }

    private fun ours(uri: Uri): Boolean {
        val here = origin?.let { Uri.parse(it) } ?: return false
        return uri.scheme == "http" && uri.host == here.host && uri.port == here.port
    }

    private fun done(token: String, label: String) {
        web?.evaluateJavascript("window.__formpromoAndroidDone && window.__formpromoAndroidDone(${JSONObject.quote(token)}, ${JSONObject.quote(label)})", null)
    }

    private fun onOurs(token: String, action: () -> Unit) {
        runOnUiThread {
            val view = web
            if (view == null || !ours(Uri.parse(view.url ?: ""))) {
                done(token, "")
                return@runOnUiThread
            }
            action()
        }
    }

    inner class Bridge {
        @JavascriptInterface
        fun reopen(token: String) = onOurs(token) {
            shut()
            begin()
        }

        @JavascriptInterface
        fun save(token: String, path: String, name: String, mime: String) = onOurs(token) {
            val file = Files.inside(this@MainActivity, path)?.takeIf { it.isFile }
            if (file == null) {
                saveFailed()
                done(token, "")
                return@onOurs
            }
            val given = Files.saveName(name, file.name)
            val type = if (given.contains('.')) Files.mimeOf(given) else mime.ifBlank { "application/octet-stream" }
            saveFile(file, given, type) { done(token, it) }
        }

        @JavascriptInterface
        fun saveFolder(token: String, path: String) = onOurs(token) {
            val folder = Files.inside(this@MainActivity, path)?.takeIf { it.isDirectory }
            if (folder == null) {
                saveFailed()
                done(token, "")
                return@onOurs
            }
            savingFolder?.answer?.invoke("")
            savingFolder = Saving(folder) { done(token, it) }
            try {
                folderSaver.launch(Intent(Intent.ACTION_OPEN_DOCUMENT_TREE))
            } catch (_: ActivityNotFoundException) {
                savingFolder = null
                saveFailed()
                done(token, "")
            }
        }

        @JavascriptInterface
        fun termuxProbe(token: String) = onOurs(token) {
            Termux.probe(this@MainActivity) { state -> done(token, state.json()) }
        }

        @JavascriptInterface
        fun termuxAllow(token: String) = onOurs(token) {
            asking?.let { done(it, "") }
            asking = token
            allow.launch(Termux.PERMISSION)
        }

        @JavascriptInterface
        fun termuxStart(token: String, id: String) = onOurs(token) {
            done(token, if (Termux.start(this@MainActivity, id)) "ok" else "")
        }

        @JavascriptInterface
        fun renderFilm(token: String, spec: String) = onOurs(token) {
            val said = runCatching { JSONObject(spec) }.getOrNull()
            val url = said?.optString("url").orEmpty()
            val bed = said?.optString("bed").orEmpty()
            val name = said?.optString("name").orEmpty().replace(Regex("[^A-Za-z0-9 ._()-]"), "_").take(120)
            val job = if (said == null || !ours(Uri.parse(url)) || (bed.isNotEmpty() && !ours(Uri.parse(bed))) || !name.endsWith(".mp4")) null
            else FilmRender.Job(url, bed, said.optInt("width"), said.optInt("height"), said.optInt("fps"), said.optInt("frames"), name)
            if (job == null || job.width !in 16..4096 || job.height !in 16..4096 || job.fps !in 1..120 || job.frames !in 1..36_000 || render != null) {
                done(token, JSONObject().put("ok", false).put("said", if (render != null) "A film is already rendering." else "That film cannot be rendered here.").toString())
                return@onOurs
            }
            render = FilmRender(this@MainActivity, root, job,
                { at, all -> web?.evaluateJavascript("window.__formpromoRenderProgress && window.__formpromoRenderProgress($at, $all)", null) },
                { file, why ->
                    render = null
                    if (file != null) saveFile(file, file.name, "video/mp4") { label ->
                        done(token, JSONObject().put("ok", true).put("name", file.name).put("saved", label).toString())
                    } else done(token, JSONObject().put("ok", false).put("said", why).toString())
                }).also { it.start() }
        }

        @JavascriptInterface
        fun renderCancel(token: String) = onOurs(token) {
            render?.cancel()
            done(token, "")
        }
    }
}
