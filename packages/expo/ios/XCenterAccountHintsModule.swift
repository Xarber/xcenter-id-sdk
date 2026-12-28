// SPDX-License-Identifier: AGPL-3.0-only
import ExpoModulesCore

public final class XCenterAccountHintsModule: Module {
    public func definition() -> ModuleDefinition {
        Name("XCenterAccountHints")
        Constant("configured") { AccountHintKeychain() != nil && AccountHintKeychain(privateFor:"configured") != nil }
        AsyncFunction("read") { () -> String? in AccountHintKeychain()?.read() }
        AsyncFunction("write") { (reference: String) -> Bool in AccountHintKeychain()?.write(reference) == true }
        AsyncFunction("readBinding") { (client:String) -> String? in AccountHintKeychain(privateFor: client)?.read() }
        AsyncFunction("writeBinding") { (client:String, proof:String) -> Bool in AccountHintKeychain(privateFor: client)?.write(proof) == true }
        AsyncFunction("clearBinding") { (client:String) -> Void in AccountHintKeychain(privateFor: client)?.clear() }
        AsyncFunction("clear") { () -> Void in AccountHintKeychain()?.clear() }
    }
}
