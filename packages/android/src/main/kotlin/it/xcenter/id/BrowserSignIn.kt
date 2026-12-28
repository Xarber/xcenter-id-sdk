package it.xcenter.id

import android.net.Uri
import it.xcenter.id.hints.AccountHintStore
import androidx.activity.ComponentActivity
import androidx.annotation.MainThread
import androidx.browser.auth.AuthTabIntent
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

class BrowserRequest(val authorization: Uri, val callback: Uri) {
    init {
        require(authorization.scheme == "https" && authorization.host == "id.xcenter.it")
        require(authorization.encodedPath == "/auth" && authorization.userInfo == null)
        require(authorization.port == -1 && authorization.fragment == null)
        require(callback.scheme == "https" && !callback.host.isNullOrBlank())
        require(callback.query == null && callback.fragment == null && callback.port == -1)
        require(callback.userInfo == null && !callback.encodedPath.isNullOrBlank())
    }

    internal fun matches(uri: Uri): Boolean =
        uri.scheme == "https" && uri.host == callback.host && uri.port == -1 &&
            uri.userInfo == null && uri.fragment == null && uri.encodedPath == callback.encodedPath
}

/** Create unconditionally before the activity starts, alongside other result launchers. */
class BrowserSignIn @MainThread constructor(activity: ComponentActivity) {
    internal val app = activity.applicationContext
    private var pending: CompletableDeferred<AuthTabIntent.AuthResult>? = null
    private val launcher = AuthTabIntent.registerActivityResultLauncher(activity) { result ->
        pending?.complete(result)
    }

    suspend fun authorize(request: BrowserRequest): Uri? = withContext(Dispatchers.Main.immediate) {
        check(pending == null) { "A sign-in attempt is still awaiting a browser result." }
        val result = CompletableDeferred<AuthTabIntent.AuthResult>()
        pending = result
        result.invokeOnCompletion {
            if (pending === result) pending = null
        }
        try {
            AuthTabIntent.Builder().build().launch(
                launcher, request.authorization, request.callback.host!!, request.callback.encodedPath!!
            )
        } catch (error: Exception) {
            result.completeExceptionally(error)
        }
        val response = result.await()
        when (response.resultCode) {
            AuthTabIntent.RESULT_CANCELED -> null
            AuthTabIntent.RESULT_OK -> checkNotNull(response.resultUri?.takeIf(request::matches)) {
                "Unexpected X-Center ID callback URL."
            }
            else -> error("The browser could not verify the X-Center ID callback.")
        }
    }
}

/** Adds state validation, PKCE exchange and signed ID-token verification to system browser sign-in. */
suspend fun BrowserSignIn.signIn(client: XCenterOAuth, scopes: Collection<String> = emptyList(),
                                 selection: XCenterAccountSelection? = null): XCenterOAuth.Identity? {
    if (selection?.linked == true) return withContext(Dispatchers.IO) {
        val proof = AccountHintStore(app, client.clientId).read() ?: throw XCenterOAuthException(409, "interaction_required")
        client.useAccount(selection, scopes, proof)
    }
    val store = AccountHintStore(app)
    val attempt = client.begin(scopes, accountChoice = selection?.choice, requestAccountHint = store.configured)
    val returned = authorize(BrowserRequest(Uri.parse(attempt.url.toString()), Uri.parse(client.callback.toString())))
        ?: return null
    return withContext(Dispatchers.IO) {
        val verified = client.complete(java.net.URI.create(returned.toString()), attempt.transaction)
        if (store.configured) runCatching {
            val proof = verified.tokens.optString("xcenter_device_binding")
            if (AccountHintStore(app, client.clientId).write(proof))
                store.write(verified.tokens.optString("xcenter_account_hint"))
        }
        verified
    }
}

suspend fun BrowserSignIn.signIn(config: XCenterPublicConfig, selection: XCenterAccountSelection? = null): XCenterOAuth.Identity? =
    signIn(config.identity(), config.scopes, selection)

/** Load public configuration from the application's assets, never a confidential server file. */
fun loadXCenterAsset(assets: android.content.res.AssetManager, name: String = "xid.json"): XCenterPublicConfig =
    assets.open(name).bufferedReader(Charsets.UTF_8).use { XCenterPublicConfig.load(json = it.readText()) }
