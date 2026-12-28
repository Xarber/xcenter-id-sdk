// SPDX-License-Identifier: AGPL-3.0-only
import Foundation

/// Deliberately non-Codable. A suggestion expires quickly and never authorizes data access.
public struct XCenterAccountSelection: Sendable {
    public let username: String
    public let group: String
    public let linked: Bool
    public let choice: String
    public let receipt: String?

    public static let switchAccount = XCenterAccountSelection(username: "", group: "", linked: false,
                                                              choice: "switch", receipt: nil)

    public static func suggestion(clientID: String) async -> Self? {
        guard let reference = AccountHintKeychain()?.read(),
              let result = try? await submit("sign-in-preview", ["client_id":clientID, "reference":reference]),
              let username = result["username"] as? String,
              username.range(of: #"^[a-zA-Z0-9._-]{1,100}$"#, options:.regularExpression) != nil,
              let group = getSignInGroup(["xcenter_sign_in_group": result["group"] as Any]),
              let choice = result["choice"] as? String, valid(choice),
              let linked = result["linked"] as? Bool, !Task.isCancelled else { return nil }
        let receipt = result["receipt"] as? String
        guard !linked || valid(receipt ?? "") else { return nil }
        return Self(username:username, group:group, linked:linked, choice:choice, receipt:receipt)
    }

    fileprivate static func valid(_ value:String) -> Bool {
        value.utf8.count == 43 && value.range(of:#"^[A-Za-z0-9_-]+$"#,options:.regularExpression) != nil
    }

    private final class NoRedirect: NSObject, URLSessionTaskDelegate {
        func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
                        newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) { completionHandler(nil) }
    }

    static func submit(_ path:String, _ fields:[String:String]) async throws -> [String:Any] {
        let config = URLSessionConfiguration.ephemeral
        config.httpCookieStorage = nil
        config.httpShouldSetCookies = false
        config.urlCredentialStorage = nil
        config.urlCache = nil
        let transport = URLSession(configuration:config, delegate:NoRedirect(), delegateQueue:nil)
        defer { transport.finishTasksAndInvalidate() }
        let url = XCenterDataClient.issuer.appendingPathComponent("account/" + path)
        var request = URLRequest(url:url,cachePolicy:.reloadIgnoringLocalCacheData,timeoutInterval:path == "sign-in-preview" ? 4 : 15)
        request.httpMethod = "POST"
        request.setValue("application/json",forHTTPHeaderField:"Content-Type")
        request.httpBody = try JSONSerialization.data(withJSONObject:fields)
        let (data,response) = try await transport.data(for:request)
        guard (response as? HTTPURLResponse)?.statusCode == 200, response.url == url,
              let result = try JSONSerialization.jsonObject(with:data) as? [String:Any] else {
            throw XCenterOAuthFailure.http((response as? HTTPURLResponse)?.statusCode ?? 0,"interaction_required")
        }
        return result
    }
}

public extension XCenterOAuth {
    /// No browser fallback. Recovery must be a separate, explicit tap.
    func useAccount(_ selection:XCenterAccountSelection, scopes:[String] = []) async throws -> (tokens:[String:Any],identity:[String:Any]) {
        guard selection.linked, let receipt = selection.receipt,
              let proof = AccountHintKeychain(privateFor:clientID)?.read() else {
            throw XCenterOAuthFailure.http(409,"interaction_required")
        }
        return try await redeemSelection(choice:selection.choice, receipt:receipt, binding:proof, scopes:scopes)
    }

    @_spi(Server) func resumeFromServer(choice:String, receipt:String, scopes:[String]) async throws -> (tokens:[String:Any],identity:[String:Any]) {
        try await redeemSelection(choice:choice, receipt:receipt, binding:nil, scopes:scopes)
    }

    private func redeemSelection(choice:String, receipt:String, binding:String?, scopes:[String]) async throws -> (tokens:[String:Any],identity:[String:Any]) {
        guard XCenterAccountSelection.valid(choice), XCenterAccountSelection.valid(receipt) else {
            throw XCenterOAuthFailure.invalidCallback
        }
        let login = try begin(scopes:scopes, requestAccountHint:false)
        let items = URLComponents(url:login.url,resolvingAgainstBaseURL:false)?.queryItems ?? []
        var fields = ["receipt":receipt,"choice":choice]
        fields["binding"] = binding
        for item in items where item.name != "prompt" { fields[item.name] = item.value }
        let result = try await XCenterAccountSelection.submit("sign-in-apply",fields)
        guard let code = result["code"] as? String, !code.isEmpty, result["state"] as? String == login.transaction.state,
              result["iss"] as? String == XCenterDataClient.issuer.absoluteString,
              var callback = URLComponents(url:redirectURI,resolvingAgainstBaseURL:false) else {
            throw XCenterOAuthFailure.invalidCallback
        }
        callback.queryItems = [URLQueryItem(name:"code",value:code),URLQueryItem(name:"state",value:login.transaction.state)]
        guard let returned = callback.url else { throw XCenterOAuthFailure.invalidCallback }
        return try await complete(returned,transaction:login.transaction)
    }
}
