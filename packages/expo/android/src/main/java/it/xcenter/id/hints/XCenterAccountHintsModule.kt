// SPDX-License-Identifier: AGPL-3.0-only
package it.xcenter.id.hints

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class XCenterAccountHintsModule : Module() {
    private val store get() = appContext.reactContext?.let { AccountHintStore(it) }
    override fun definition() = ModuleDefinition {
        Name("XCenterAccountHints")
        Constant("configured") { store?.configured == true }
        AsyncFunction("read") { store?.read() }
        AsyncFunction("write") { reference: String -> store?.write(reference) == true }
        AsyncFunction("readBinding") { client: String -> appContext.reactContext?.let { AccountHintStore(it, client).read() } }
        AsyncFunction("writeBinding") { client: String, proof: String -> appContext.reactContext?.let { AccountHintStore(it, client).write(proof) } == true }
        AsyncFunction("clearBinding") { client: String -> appContext.reactContext?.let { AccountHintStore(it, client).clear() }; Unit }
        AsyncFunction("clear") { store?.clear(); Unit }
    }
}
