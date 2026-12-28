// SPDX-License-Identifier: AGPL-3.0-only
package it.xcenter.id

import java.net.HttpURLConnection
import java.net.URI
import java.net.URLDecoder
import org.json.JSONObject

/** A short-lived suggestion. Do not serialize it into logs or application settings. */
class XCenterAccountSelection private constructor(
    val username: String, val group: String, val linked: Boolean, val choice: String, val receipt: String?,
) {
    companion object {
        val switchAccount = XCenterAccountSelection("", "", false, "switch", null)
        private val proof = Regex("[a-zA-Z0-9_-]{43}")

        internal fun fromTap(choice: String, receipt: String): XCenterAccountSelection {
            require(proof.matches(choice) && proof.matches(receipt))
            return XCenterAccountSelection("", "", true, choice, receipt)
        }

        /** Blocking, run on the IO dispatcher. Errors deliberately return ordinary sign-in. */
        fun suggestion(clientId: String, reference: String?): XCenterAccountSelection? {
            if (reference == null || !reference.matches(Regex("[a-f0-9]{64}"))) return null
            return runCatching {
                val result = submitSuggestion("sign-in-preview", JSONObject()
                    .put("client_id", clientId).put("reference", reference))
                val username = result.getString("username")
                val group = getSignInGroup(JSONObject().put("xcenter_sign_in_group", result.getString("group"))) ?: return null
                val choice = result.getString("choice")
                val linked = result.opt("linked") as? Boolean ?: return null
                val receipt = if (linked) result.getString("receipt") else null
                if (!username.matches(Regex("[a-zA-Z0-9._-]{1,100}")) || !proof.matches(choice) ||
                    receipt != null && !proof.matches(receipt)) return null
                XCenterAccountSelection(username, group, linked, choice, receipt)
            }.getOrNull()
        }
    }
}

private fun submitSuggestion(path: String, fields: JSONObject): JSONObject {
    val endpoint = URI.create(XCenterOAuth.ISSUER + "/account/" + path)
    val connection = endpoint.toURL().openConnection() as HttpURLConnection
    try {
        connection.instanceFollowRedirects = false
        connection.useCaches = false
        connection.connectTimeout = 4000
        connection.readTimeout = if (path == "sign-in-preview") 4000 else 15000
        connection.requestMethod = "POST"
        connection.doOutput = true
        connection.setRequestProperty("Content-Type", "application/json")
        connection.setRequestProperty("Cookie", "")
        connection.outputStream.use { it.write(fields.toString().encodeToByteArray()) }
        if (connection.responseCode != 200) throw XCenterOAuthException(connection.responseCode, "interaction_required")
        return JSONObject(connection.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() })
    } finally { connection.disconnect() }
}

/** Resume an existing grant without an Auth Tab. A failure never launches a browser. */
fun XCenterOAuth.useAccount(
    selection: XCenterAccountSelection, scopes: Collection<String> = emptyList(), binding: String? = null,
): XCenterOAuth.Identity {
    require(selection.linked && selection.receipt != null)
    val attempt = begin(scopes)
    val fields = JSONObject().put("choice", selection.choice).put("receipt", selection.receipt)
    if (binding != null) fields.put("binding", binding)
    attempt.url.rawQuery.split('&').forEach {
        val name = it.substringBefore('=')
        if (name != "prompt") fields.put(name, URLDecoder.decode(it.substringAfter('='), "UTF-8"))
    }
    val result = submitSuggestion("sign-in-apply", fields)
    val state = attempt.transaction.state
    val code = result.getString("code")
    require(result.getString("iss") == XCenterOAuth.ISSUER && result.getString("state") == state &&
        code.matches(Regex("[A-Za-z0-9._~-]{12,512}"))) { "Invalid X-Center ID selection." }
    return complete(URI.create(callback.toASCIIString() + "?code=" + code + "&state=" + state), attempt.transaction)
}
