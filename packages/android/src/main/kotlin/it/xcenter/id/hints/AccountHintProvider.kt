// SPDX-License-Identifier: AGPL-3.0-only
package it.xcenter.id.hints

import android.content.ContentProvider
import android.content.ContentValues
import android.content.Context
import android.content.pm.PackageManager
import android.database.Cursor
import android.net.Uri
import android.os.Binder
import android.os.Bundle
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.AtomicFile
import java.io.File
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/** The only value exposed to opted-in, identically signed siblings is an
 * expiring handle. Each app keeps its own OAuth tokens private. */
class AccountHintStore(context: Context, private val privateClient: String? = null) {
    init { require(privateClient == null || privateClient.matches(Regex("[a-zA-Z0-9._-]{1,160}"))) }
    private val item = if (privateClient == null) "suggestion" else "private." + privateClient
    private val app = context.applicationContext ?: context
    private val pm = app.packageManager
    private val own = app.packageName
    private val file = AtomicFile(File(app.noBackupFilesDir, "xid-account-" + item))
    private val alias = "it.xcenter.id." + item + ".v1"
    private val peers by lazy {
        @Suppress("DEPRECATION")
        val packages = pm.getApplicationInfo(own, PackageManager.GET_META_DATA)
            .metaData?.getString("it.xcenter.id.HINT_PEERS").orEmpty().split(',')
            .map { it.trim() }.filter { it.matches(Regex("[A-Za-z][A-Za-z0-9_]*(\\.[A-Za-z0-9_]+)+")) }.toSet()
        if (packages.size in 2..30 && own in packages) packages.minus(own) else emptySet()
    }
    val configured get() = peers.isNotEmpty()
    internal fun permits(name: String?, uid: Int): Boolean =
        name != null && name in peers && pm.checkSignatures(app.applicationInfo.uid, uid) == PackageManager.SIGNATURE_MATCH &&
            pm.getPackagesForUid(uid)?.let { it.size == 1 && it.single() == name } == true

    private fun key(create: Boolean): SecretKey? {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (store.getKey(alias, null) as? SecretKey)?.let { return it }
        if (!create) return null
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").run {
            init(KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256).build())
            generateKey()
        }
    }

    private fun valid(input: String?) = input != null && input.matches(Regex("[0-9a-f]{64}"))
    fun write(reference: String): Boolean {
        if (!configured || !valid(reference)) return false
        return synchronized(lock) {
            runCatching {
                val cipher = Cipher.getInstance("AES/GCM/NoPadding")
                cipher.init(Cipher.ENCRYPT_MODE, key(true) ?: return false)
                val bytes = cipher.iv + cipher.doFinal((System.currentTimeMillis().toString() + ":" + reference).encodeToByteArray())
                val output = file.startWrite()
                try { output.write(bytes); file.finishWrite(output) }
                catch (failure: Exception) { file.failWrite(output); throw failure }
                true
            }.getOrDefault(false)
        }
    }
    fun clear() { synchronized(lock) { file.delete() } }

    internal fun local(): Bundle? = synchronized(lock) {
        runCatching {
            val bytes = file.readFully()
            if (bytes.size !in 30..128) return null
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.DECRYPT_MODE, key(false) ?: return null, GCMParameterSpec(128, bytes, 0, 12))
            val parts = cipher.doFinal(bytes, 12, bytes.size - 12).decodeToString().split(':')
            if (parts.size != 2 || !valid(parts[1])) return null
            Bundle().apply { putLong("time", parts[0].toLong()); putString("handle", parts[1]) }
        }.getOrNull()
    }

    // Always dispatch this from an IO queue. Verify the provider owner before
    // contacting it and check the caller again in the other direction.
    fun read(): String? {
        if (!configured) return null
        if (privateClient != null) return local()?.getString("handle")
        var latest = local()
        for (peer in peers) {
            val result = runCatching {
                val authority = peer + ".xcenter.account"
                @Suppress("DEPRECATION")
                val info = pm.resolveContentProvider(authority, 0) ?: return@runCatching null
                if (info.packageName != peer || !permits(peer, info.applicationInfo.uid)) return@runCatching null
                app.contentResolver.call(Uri.parse("content://" + authority), "suggestion", null, null)
            }.getOrNull() ?: continue
            if (valid(result.getString("handle")) && result.getLong("time") > (latest?.getLong("time") ?: 0L)) latest = result
        }
        return latest?.getString("handle")
    }
    private companion object { val lock = Any() }
}

class AccountHintProvider : ContentProvider() {
    override fun onCreate() = true
    override fun call(method: String, arg: String?, extras: Bundle?): Bundle? {
        if (method != "suggestion" || arg != null || extras != null) return null
        val store = AccountHintStore(context ?: return null)
        if (!store.permits(callingPackage, Binder.getCallingUid())) return null
        return store.local()
    }
    override fun getType(uri: Uri): String? = null
    override fun query(uri: Uri, projection: Array<out String>?, selection: String?, selectionArgs: Array<out String>?, sortOrder: String?): Cursor? = null
    override fun insert(uri: Uri, values: ContentValues?): Uri? = null
    override fun delete(uri: Uri, selection: String?, selectionArgs: Array<out String>?) = 0
    override fun update(uri: Uri, values: ContentValues?, selection: String?, selectionArgs: Array<out String>?) = 0
}
