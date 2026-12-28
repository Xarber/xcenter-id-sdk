package it.xcenter.id

import android.net.Uri
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.unit.dp
import coil3.compose.SubcomposeAsyncImage
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import kotlinx.coroutines.delay
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalWindowInfo
import it.xcenter.id.hints.AccountHintStore

data class OverviewProfile(
    val name: String,
    val username: String,
    val picture: Uri? = null,
    val email: String? = null,
    val verified: Boolean = false,
    val administrator: Boolean = false,
)

@Composable
fun AccountOverview(
    profile: OverviewProfile?,
    clientId: String,
    signIn: suspend () -> Unit,
    signOut: suspend () -> Unit,
    modifier: Modifier = Modifier,
    connectionStatus: XCenterConnectionStatus = XCenterConnectionStatus.ACTIVE,
    settings: @Composable ColumnScope.() -> Unit = {},
) = AccountOverview(profile, clientId, signIn, signOut, null, modifier, connectionStatus, settings)

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun AccountOverview(
    profile: OverviewProfile?,
    clientId: String,
    signIn: suspend () -> Unit,
    signOut: suspend () -> Unit,
    selectAccount: (suspend (XCenterAccountSelection) -> Unit)?,
    modifier: Modifier = Modifier,
    connectionStatus: XCenterConnectionStatus = XCenterConnectionStatus.ACTIVE,
    settings: @Composable ColumnScope.() -> Unit = {},
) {
    val scope = rememberCoroutineScope()
    val uriHandler = LocalUriHandler.current
    var details by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var error by remember(clientId) { mutableStateOf<String?>(null) }
    val context = LocalContext.current.applicationContext
    val focused = LocalWindowInfo.current.isWindowFocused
    var suggestion by remember(clientId, profile == null) { mutableStateOf<XCenterAccountSelection?>(null) }
    var review by remember(clientId, profile == null) { mutableStateOf(false) }
    val enabled = profile == null && selectAccount != null && !review && focused
    LaunchedEffect(clientId, enabled) {
        suggestion = null
        if (!enabled) return@LaunchedEffect
        while (true) {
            suggestion = withContext(Dispatchers.IO) {
                val reference = runCatching { AccountHintStore(context).read() }.getOrNull()
                XCenterAccountSelection.suggestion(clientId, reference)
            }
            if (suggestion == null) break
            delay(90_000)
        }
    }

    fun perform(operation: suspend () -> Unit) {
        if (busy) return
        busy = true
        error = null
        scope.launch {
            try {
                operation()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (_: Exception) {
                error = "X-Center ID could not complete this action."
            } finally {
                busy = false
            }
        }
    }

    Card(
        modifier = modifier.fillMaxWidth(),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer),
    ) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Text("X-Center ID", style = MaterialTheme.typography.titleMedium)
            if (profile == null) {
                val item = suggestion
                if (enabled && item != null) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        Box(Modifier.size(48.dp).clip(CircleShape).background(MaterialTheme.colorScheme.surface),
                            contentAlignment = Alignment.Center) {
                            Text(item.username.take(1).uppercase(), style = MaterialTheme.typography.titleLarge)
                        }
                        Column(Modifier.weight(1f)) {
                            Text("Are you @${item.username}?", style = MaterialTheme.typography.titleMedium)
                            Text("${item.group} · Shared sign-in", style = MaterialTheme.typography.bodyMedium)
                        }
                    }
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(enabled = !busy, onClick = { perform {
                            try { selectAccount(item) }
                            catch (cancelled: CancellationException) { throw cancelled }
                            catch (e: Exception) { if (item.linked) review = true; throw e }
                        } }) { Text(if (item.linked) "Use this account" else "Link app") }
                        OutlinedButton(enabled = !busy, onClick = { perform {
                            selectAccount(XCenterAccountSelection.switchAccount)
                        } }) { Text("Switch account") }
                    }
                } else {
                    Text(if (review) "Confirm access with X-Center ID" else "Sign in or create an account")
                    Button(onClick = { perform(signIn) }, enabled = !busy) {
                        Text(if (review) "Review access" else "Continue with X-Center ID")
                    }
                }
            } else {
                Identity(profile, connectionStatus == XCenterConnectionStatus.ACTIVE)
                if (connectionStatus == XCenterConnectionStatus.EMAIL_REAUTHORIZATION_REQUIRED) {
                    EmailWarning(busy) { perform(signIn) }
                }
                OutlinedButton(onClick = { details = true }, enabled = !busy) { Text("Manage account & data →") }
            }
            if (!details || profile == null) error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
        }
    }

    LaunchedEffect(profile == null) {
        if (profile == null) details = false
    }
    if (details && profile != null) {
        ModalBottomSheet(onDismissRequest = { if (!busy) details = false }) {
            Column(Modifier.verticalScroll(rememberScrollState()).padding(20.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)) {
                TextButton(onClick = { details = false }, enabled = !busy) { Text("Back to settings") }
                Identity(profile, connectionStatus == XCenterConnectionStatus.ACTIVE)
                if (connectionStatus == XCenterConnectionStatus.EMAIL_REAUTHORIZATION_REQUIRED) {
                    EmailWarning(busy) { perform(signIn) }
                }
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(onClick = { perform { uriHandler.openUri("https://id.xcenter.it/dashboard") } }, enabled = !busy) {
                        Text("Open dashboard")
                    }
                    if (clientId.isNotBlank()) OutlinedButton(onClick = {
                        perform { uriHandler.openUri("https://id.xcenter.it/permissions/" + Uri.encode(clientId)) }
                    }, enabled = !busy) { Text("Manage app") }
                    TextButton(onClick = { perform { signOut(); details = false } }, enabled = !busy) {
                        Text("Sign out", color = MaterialTheme.colorScheme.error)
                    }
                }
                error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
                HorizontalDivider()
                settings()
            }
        }
    }
}

@Composable
private fun EmailWarning(busy: Boolean, reauthorize: () -> Unit) {
    OutlinedCard(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text("Email required to continue", style = MaterialTheme.typography.titleSmall)
            Text("Reauthorize X-Center ID to share an email address this app accepts.")
            OutlinedButton(onClick = reauthorize, enabled = !busy) { Text("Reauthorize") }
        }
    }
}

@Composable
private fun Identity(profile: OverviewProfile, showPhoto: Boolean) {
    Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        val photo = profile.picture?.takeIf { showPhoto && it.scheme == "https" && it.userInfo == null }
        SubcomposeAsyncImage(
            model = photo, contentDescription = null, contentScale = ContentScale.Crop,
            modifier = Modifier.size(52.dp).clip(CircleShape),
            loading = { Avatar(profile) }, error = { Avatar(profile) },
        )
        Column(Modifier.weight(1f)) {
            Text(profile.name, style = MaterialTheme.typography.titleMedium)
            Text("@" + profile.username)
            profile.email?.let { Text(it) }
            if (profile.verified) Text("✓ Verified profile", style = MaterialTheme.typography.labelMedium)
            if (profile.administrator) Text("◆ Administrator", style = MaterialTheme.typography.labelMedium)
        }
    }
}

@Composable
private fun Avatar(profile: OverviewProfile) {
    Box(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.secondaryContainer),
        contentAlignment = Alignment.Center) {
        Text(profile.name.take(1), style = MaterialTheme.typography.titleMedium)
    }
}
