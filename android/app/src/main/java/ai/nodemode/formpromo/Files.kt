package ai.nodemode.formpromo

import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream

object Files {
    private const val NAME_MAX = 120
    private const val MEDIA_CAP = 4L shl 30
    private const val TEMPLATE_CAP = 256L shl 20
    private val unsafe = Regex("[^A-Za-z0-9 ._()-]")
    const val TEMPLATE = "fptemplate"
    val OPENED = setOf(
        TEMPLATE,
        "png", "jpg", "jpeg", "webp", "gif", "tif", "tiff", "bmp", "svg",
        "mp4", "mov", "m4v", "webm", "mkv",
        "wav", "aif", "aiff", "mp3", "flac", "m4a", "ogg",
        "ttf", "otf", "woff", "woff2", "srt", "vtt",
    )
    private val ENDINGS = mapOf(
        "application/x-formpromo-template" to TEMPLATE,
        "image/png" to "png",
        "image/jpeg" to "jpg",
        "image/webp" to "webp",
        "image/gif" to "gif",
        "image/tiff" to "tif",
        "image/bmp" to "bmp",
        "image/svg+xml" to "svg",
        "video/mp4" to "mp4",
        "video/quicktime" to "mov",
        "video/x-m4v" to "m4v",
        "video/webm" to "webm",
        "video/x-matroska" to "mkv",
        "audio/wav" to "wav",
        "audio/x-wav" to "wav",
        "audio/aiff" to "aiff",
        "audio/mpeg" to "mp3",
        "audio/flac" to "flac",
        "audio/mp4" to "m4a",
        "audio/ogg" to "ogg",
    )

    fun home(context: Context): File = File(context.filesDir, "FormPromo").canonicalFile.apply { mkdirs() }

    fun inside(context: Context, path: String): File? {
        val file = runCatching { File(path).canonicalFile }.getOrNull() ?: return null
        val root = context.filesDir.canonicalFile
        return file.takeIf { (it.isFile || it.isDirectory) && it.path.startsWith(root.path + File.separator) }
    }

    fun displayName(context: Context, uri: Uri): String? = runCatching {
        context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
            if (cursor.moveToFirst()) cursor.getString(0) else null
        }
    }.getOrNull() ?: uri.lastPathSegment?.substringAfterLast('/')

    fun bringIn(context: Context, uri: Uri, mime: String?): File? = runCatching {
        if (uri.scheme != "content") return null
        val given = displayName(context, uri)?.let { unsafe.replace(it, "_").trim('.', ' ') }.orEmpty()
        val typed = given.substringAfterLast('.', "").lowercase()
        val ending = if (typed in OPENED) typed else ENDINGS[mime?.lowercase()] ?: return null
        val cap = if (ending == TEMPLATE) TEMPLATE_CAP else MEDIA_CAP
        val stem = given.ifEmpty { "Shared.$ending" }.take(NAME_MAX)
        val name = if (stem.lowercase().endsWith(".$ending")) stem else "$stem.$ending"
        val inbox = File(home(context), "Inbox").apply { mkdirs() }
        var target = File(inbox, name)
        var n = 2
        while (target.exists()) target = File(inbox, "${name.removeSuffix(".$ending")} ($n).$ending").also { n++ }
        val copied = context.contentResolver.openInputStream(uri)?.use { input ->
            FileOutputStream(target).use { out ->
                val buffer = ByteArray(1 shl 16)
                var total = 0L
                while (true) {
                    val read = input.read(buffer)
                    if (read < 0) break
                    total += read
                    if (total > cap) return@use false
                    out.write(buffer, 0, read)
                }
                true
            }
        }
        if (copied != true) {
            target.delete()
            return null
        }
        target
    }.getOrNull()

    fun copyOut(context: Context, file: File, uri: Uri): Boolean = runCatching {
        context.contentResolver.openOutputStream(uri, "wt")?.use { out -> FileInputStream(file).use { it.copyTo(out) } } != null
    }.getOrDefault(false)
}
