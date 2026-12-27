package com.powerpdf.editor

import android.app.Activity
import android.content.ClipData
import android.content.ContentResolver
import android.content.Intent
import android.net.Uri
import android.provider.DocumentsContract
import android.util.Base64
import androidx.activity.result.ActivityResult
import androidx.core.content.FileProvider
import androidx.webkit.WebMessageCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import java.io.File
import java.io.IOException
import java.io.OutputStream
import java.util.UUID
import java.util.concurrent.Executors

@CapacitorPlugin(name = "DocumentExport")
class DocumentExport : Plugin() {
    private data class Request(val name: String, val mime: String, val size: Int)
    private data class Transfer(
        val request: Request,
        val stream: OutputStream,
        val uri: Uri? = null,
        val file: File? = null,
        var written: Int = 0,
    )

    private val io = Executors.newSingleThreadExecutor()
    private var transfer: Transfer? = null
    private var picker: Request? = null
    private var sharing = false
    @Volatile private var binary = false
    private val shareDirectory get() = File(context.cacheDir, "exports")

    override fun load() {
        io.execute { clearExpiredShares() }
        bridge.executeOnMainThread {
            binary = WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER) &&
                WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_ARRAY_BUFFER)
            if (binary) {
                WebViewCompat.addWebMessageListener(bridge.webView, "PowerPdfExport", setOf("https://localhost")) {
                    _, message, _, mainFrame, reply ->
                    if (!io.isShutdown && mainFrame && message.type == WebMessageCompat.TYPE_ARRAY_BUFFER) {
                        val data = message.arrayBuffer
                        io.execute {
                            val response = if (write(data)) "ok" else "error"
                            bridge.executeOnMainThread { reply.postMessage(response) }
                        }
                    }
                }
            }
        }
    }

    @PluginMethod
    fun begin(call: PluginCall) {
        val mime = call.getString("mime") ?: ""
        val extension = extensions[mime]
        val size = call.getInt("size") ?: 0
        val mode = call.getString("mode")
        if (extension == null || size !in 1..maxBytes || (mode != "save" && mode != "share")) {
            call.reject("Choose a supported result no larger than 96 MiB.")
            return
        }
        val name = call.getString("name").orEmpty().take(512)
        val stem = name.substringBeforeLast('.', name).replace(unsafeName, "_").trim(' ', '.').take(96)
        val request = Request("${stem.ifBlank { "powerpdf" }}.$extension", mime, size)
        io.execute {
            if (transfer != null || picker != null || sharing) {
                call.reject("Finish the current export first.")
            } else if (mode == "save") {
                picker = request
                val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = request.mime
                    putExtra(Intent.EXTRA_TITLE, request.name)
                }
                bridge.executeOnMainThread {
                    try {
                        startActivityForResult(call, intent, "selectedDestination")
                    } catch (_: Exception) {
                        io.execute { picker = null }
                        call.reject("Android could not open a save location.")
                    }
                }
            } else {
                startShare(call, request)
            }
        }
    }

    @ActivityCallback
    private fun selectedDestination(call: PluginCall?, result: ActivityResult) {
        io.execute {
            val request = picker
            picker = null
            if (call == null || request == null) return@execute
            val uri = result.data?.data
            if (result.resultCode != Activity.RESULT_OK || uri == null) {
                call.resolve(JSObject().apply { put("cancelled", true) })
                return@execute
            }
            if (uri.scheme != ContentResolver.SCHEME_CONTENT) {
                call.reject("Choose a location from the Android document picker.")
                return@execute
            }
            try {
                val stream = context.contentResolver.openOutputStream(uri, "w") ?: throw IOException()
                transfer = Transfer(request, stream, uri = uri)
                call.resolve(capabilities())
            } catch (_: Exception) {
                deleteDocument(uri)
                call.reject("Android could not open the chosen destination.")
            }
        }
    }

    private fun startShare(call: PluginCall, request: Request) {
        clearExpiredShares()
        val retained = shareDirectory.listFiles().orEmpty().sumOf { it.length() }
        if (retained + request.size > 2L * maxBytes) {
            call.reject("The temporary share cache is full. Save the result instead or try again later.")
            return
        }
        val file = File(shareDirectory, "${UUID.randomUUID()}.${request.name.substringAfterLast('.')}")
        try {
            shareDirectory.mkdirs()
            transfer = Transfer(request, file.outputStream(), file = file)
            call.resolve(capabilities())
        } catch (_: IOException) {
            file.delete()
            call.reject("Android could not prepare a temporary share file.")
        }
    }

    @PluginMethod
    fun append(call: PluginCall) {
        val data = call.getString("data").orEmpty()
        if (data.length > 4 * ((chunkBytes + 2) / 3)) {
            call.reject("The export chunk is too large.")
            return
        }
        io.execute {
            val decoded = runCatching { Base64.decode(data, Base64.NO_WRAP) }.getOrNull()
            if (decoded != null && write(decoded)) call.resolve()
            else call.reject("Android could not write the export.")
        }
    }

    private fun write(data: ByteArray): Boolean {
        val current = transfer ?: return false
        if (data.size !in 1..chunkBytes || data.size > current.request.size - current.written) return false
        return try {
            current.stream.write(data)
            current.written += data.size
            true
        } catch (_: IOException) {
            discard()
            false
        }
    }

    @PluginMethod
    fun finish(call: PluginCall) {
        io.execute {
            val current = transfer
            if (current == null || current.written != current.request.size) {
                discard()
                call.reject("The export was incomplete.")
                return@execute
            }
            try {
                current.stream.close()
            } catch (_: IOException) {
                discard()
                call.reject("Android could not finish writing the export.")
                return@execute
            }
            transfer = null
            if (current.file == null) call.resolve()
            else {
                sharing = true
                bridge.executeOnMainThread {
                    try {
                        val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", current.file, current.request.name)
                        val intent = Intent(Intent.ACTION_SEND).apply {
                            type = current.request.mime
                            putExtra(Intent.EXTRA_STREAM, uri)
                            clipData = ClipData.newRawUri(current.request.name, uri)
                            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                        }
                        activity.startActivity(Intent.createChooser(intent, null))
                        call.resolve()
                    } catch (_: Exception) {
                        current.file.delete()
                        call.reject("Android could not open the share sheet.")
                    } finally {
                        if (!io.isShutdown) io.execute { sharing = false }
                    }
                }
            }
        }
    }

    @PluginMethod
    fun abort(call: PluginCall) {
        io.execute {
            discard()
            call.resolve()
        }
    }

    override fun handleOnDestroy() {
        io.execute { discard() }
        io.shutdown()
        super.handleOnDestroy()
    }

    private fun discard() {
        val current = transfer ?: return
        transfer = null
        runCatching { current.stream.close() }
        current.file?.delete()
        current.uri?.let(::deleteDocument)
    }

    private fun deleteDocument(uri: Uri) {
        runCatching { DocumentsContract.deleteDocument(context.contentResolver, uri) }
    }

    private fun clearExpiredShares() {
        val cutoff = System.currentTimeMillis() - 60 * 60 * 1000
        shareDirectory.listFiles().orEmpty().filter { it.isFile && it.lastModified() < cutoff }.forEach { it.delete() }
    }

    private fun capabilities() = JSObject().apply { put("binary", binary) }

    companion object {
        private const val chunkBytes = 256 * 1024
        private const val maxBytes = 96 * 1024 * 1024
        private val unsafeName = Regex("[\\p{Cc}\\p{Cf}<>:\"/\\\\|?*]")
        private val extensions = mapOf(
            "image/jpeg" to "jpg", "image/png" to "png", "image/webp" to "webp",
            "application/pdf" to "pdf", "application/zip" to "zip",
        )
    }
}
