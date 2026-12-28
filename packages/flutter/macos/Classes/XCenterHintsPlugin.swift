// SPDX-License-Identifier: AGPL-3.0-only
#if os(macOS)
import FlutterMacOS
#else
import Flutter
#endif

public final class XCenterHintsPlugin: NSObject, FlutterPlugin {
    public static func register(with registrar: FlutterPluginRegistrar) {
        #if os(macOS)
        let messenger = registrar.messenger
        #else
        let messenger = registrar.messenger()
        #endif
        let channel = FlutterMethodChannel(name:"it.xcenter.id/hints",binaryMessenger:messenger)
        registrar.addMethodCallDelegate(XCenterHintsPlugin(), channel:channel)
    }

    public func handle(_ call: FlutterMethodCall, result: @escaping FlutterResult) {
        let arguments = call.arguments as? [String:String] ?? [:]
        let client = arguments["client"]
        let store = AccountHintKeychain()
        let local = client.flatMap { AccountHintKeychain(privateFor:$0) }
        switch call.method {
        case "configured": result(store != nil && AccountHintKeychain(privateFor:"configured") != nil)
        case "read": result(store?.read())
        case "readBinding": result(local?.read())
        case "remember":
            guard let proof = arguments["binding"], let reference = arguments["reference"],
                  local?.write(proof) == true else { result(false);return }
            result(store?.write(reference) == true)
        case "clear": store?.clear();local?.clear();result(nil)
        default: result(FlutterMethodNotImplemented)
        }
    }
}
