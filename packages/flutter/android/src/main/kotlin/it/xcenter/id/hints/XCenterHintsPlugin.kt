// SPDX-License-Identifier: AGPL-3.0-only
package it.xcenter.id.hints

import io.flutter.embedding.engine.plugins.FlutterPlugin
import io.flutter.plugin.common.MethodChannel

class XCenterHintsPlugin : FlutterPlugin {
    private var channel: MethodChannel? = null

    override fun onAttachedToEngine(binding: FlutterPlugin.FlutterPluginBinding) {
        val app = binding.applicationContext
        val messenger = binding.binaryMessenger
        val store = AccountHintStore(app)
        channel = MethodChannel(messenger, "it.xcenter.id/hints", io.flutter.plugin.common.StandardMethodCodec.INSTANCE,
            messenger.makeBackgroundTaskQueue()).apply {
            setMethodCallHandler { call, result ->
                val client = call.argument<String>("client")
                try {
                    when (call.method) {
                        "configured" -> result.success(store.configured)
                        "read" -> result.success(store.read())
                        "readBinding" -> result.success(client?.let { AccountHintStore(app, it).read() })
                        "remember" -> {
                            val proof = call.argument<String>("binding")
                            val reference = call.argument<String>("reference")
                            result.success(client != null && proof != null && reference != null &&
                                AccountHintStore(app,client).write(proof) && store.write(reference))
                        }
                        "clear" -> {
                            store.clear()
                            client?.let { AccountHintStore(app,it).clear() }
                            result.success(null)
                        }
                        else -> result.notImplemented()
                    }
                } catch (_: Exception) { result.error("unavailable", "Shared sign-in unavailable.", null) }
            }
        }
    }

    override fun onDetachedFromEngine(binding: FlutterPlugin.FlutterPluginBinding) {
        channel?.setMethodCallHandler(null)
        channel = null
    }
}
