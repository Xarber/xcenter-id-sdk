// SPDX-License-Identifier: AGPL-3.0-only
import Foundation
import Security

/// One non-synchronizing suggestion handle per explicitly provisioned group.
/// The OS validates the entitlement. No private fallback or device identifier.
public struct AccountHintKeychain: Sendable {
    private let accessGroup: String
    private let account:String
    public init?(privateFor clientID:String? = nil) {
        let privateItem=clientID != nil
        let key = privateItem ? "XCenterIDPrivateAccessGroup" : "XCenterIDHintAccessGroup"
        guard let value = Bundle.main.object(forInfoDictionaryKey: key) as? String,
              value.range(of: #"^[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$"#, options: .regularExpression) != nil else { return nil }
        if let clientID {
            guard clientID.range(of:#"^[a-zA-Z0-9._-]{1,160}$"#,options:.regularExpression) != nil,
                  value != Bundle.main.object(forInfoDictionaryKey:"XCenterIDHintAccessGroup") as? String,
                  let bundle = Bundle.main.bundleIdentifier,value.hasSuffix("."+bundle) else {return nil}
            account="private."+clientID
        }else{ account="suggestion" }
        accessGroup = value
    }

    private var query: [String:Any] {
        [kSecClass as String: kSecClassGenericPassword,
         kSecAttrAccessGroup as String: accessGroup,
         kSecAttrService as String: "it.xcenter.id.account-suggestion.v1",
         kSecAttrAccount as String: account,
         kSecAttrSynchronizable as String: false,
         kSecUseDataProtectionKeychain as String: true]
    }
    public func read() -> String? {
        var q = query
        q[kSecMatchLimit as String] = kSecMatchLimitOne
        q[kSecReturnData as String] = true
        var item: CFTypeRef?
        guard SecItemCopyMatching(q as CFDictionary,&item) == errSecSuccess,
              let data = item as? Data, data.count == 64, let value = String(data:data,encoding:.utf8),
              value.range(of: "^[0-9a-f]{64}$",options:.regularExpression) != nil else { return nil }
        return value
    }

    @discardableResult public func write(_ reference: String) -> Bool {
        guard reference.utf8.count == 64, reference.range(of:"^[0-9a-f]{64}$",options:.regularExpression) != nil else { return false }
        let fields: [String:Any] = [kSecValueData as String: Data(reference.utf8),
                                    kSecAttrAccessible as String: kSecAttrAccessibleWhenUnlockedThisDeviceOnly]
        let result=SecItemAdd(query.merging(fields){_,value in value} as CFDictionary,nil)
        if result == errSecDuplicateItem { return SecItemUpdate(query as CFDictionary,fields as CFDictionary) == errSecSuccess }
        return result == errSecSuccess
    }
    public func clear() { SecItemDelete(query as CFDictionary) }
}
