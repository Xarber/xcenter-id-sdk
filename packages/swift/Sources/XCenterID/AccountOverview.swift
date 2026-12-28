import SwiftUI

public struct OverviewProfile: Sendable {
    public var name: String
    public var username: String
    public var picture: URL?
    public var email: String?
    public var verified: Bool
    public var administrator: Bool

    public init(name: String, username: String, picture: URL? = nil, email: String? = nil,
                verified: Bool = false, administrator: Bool = false) {
        self.name = name
        self.username = username
        self.picture = picture
        self.email = email
        self.verified = verified
        self.administrator = administrator
    }
}

public struct AccountOverview<Settings: View>: View {
    let profile: OverviewProfile?
    let clientID: String
    let signIn: @MainActor () async throws -> Void
    let signOut: @MainActor () async throws -> Void
    let settings: Settings
    let connectionStatus: XCenterConnectionStatus

    let selectAccount: (@MainActor (XCenterAccountSelection) async throws -> Void)?
    @Environment(\.scenePhase) private var scenePhase
    @State private var suggested: XCenterAccountSelection?
    @State private var review = false
    @State private var details = false
    @State private var busy = false
    @State private var error: String?

    public init(profile: OverviewProfile?, clientID: String,
                signIn: @escaping @MainActor () async throws -> Void,
                signOut: @escaping @MainActor () async throws -> Void,
                connectionStatus: XCenterConnectionStatus = .active,
                selectAccount: (@MainActor (XCenterAccountSelection) async throws -> Void)? = nil,
                @ViewBuilder settings: () -> Settings) {
        self.selectAccount = selectAccount
        self.profile = profile
        self.clientID = clientID
        self.signIn = signIn
        self.signOut = signOut
        self.settings = settings()
        self.connectionStatus = connectionStatus
    }

    public var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Label("X-Center ID", systemImage: "person.crop.square")
                .font(.headline).foregroundStyle(.tint)
            if let profile {
                identity(profile)
                accountWarning
                Button("Manage account & data →") { details = true }.buttonStyle(.bordered)
            } else if let choice = suggested, let selectAccount, !review, scenePhase == .active {
                HStack(spacing: 12) {
                    Image(systemName: "person.crop.circle.fill").font(.largeTitle).foregroundStyle(.tint).accessibilityHidden(true)
                    VStack(alignment:.leading,spacing:4) {
                        Text("Are you @\(choice.username)?").font(.headline)
                        Text("\(choice.group) · Shared sign-in").font(.subheadline).foregroundStyle(.secondary)
                    }
                }
                ViewThatFits(in: .horizontal) {
                    HStack { actions(choice, selectAccount) }.fixedSize(horizontal: true, vertical: false)
                    VStack(alignment:.leading) { actions(choice, selectAccount) }
                }
            } else {
                Text(review ? "Confirm access with X-Center ID" : "Sign in or create an account").foregroundStyle(.secondary)
                Button(review ? "Review access" : "Continue with X-Center ID") { perform(signIn) }.buttonStyle(.borderedProminent)
            }
            if !details, let error { Text(error).foregroundStyle(.red) }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(16)
        .background(Color.accentColor.opacity(0.1), in: RoundedRectangle(cornerRadius: 20))
        .disabled(busy)
        .sheet(isPresented: $details) {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    Button("Back to settings") { details = false }
                    if let profile { identity(profile); accountWarning }
                    if let dashboard = URL(string: "https://id.xcenter.it/dashboard") {
                        Link("Open dashboard", destination: dashboard)
                    }
                    if !clientID.isEmpty, let app = appURL {
                        Link("Manage app", destination: app)
                    }
                    Button("Sign out", role: .destructive) {
                        perform {
                            try await signOut()
                            details = false
                        }
                    }
                    if let error { Text(error).foregroundStyle(.red) }
                    Divider()
                    settings
                }
                .frame(maxWidth: 560, alignment: .leading)
                .padding(20)
            }
            .disabled(busy)
        }
        .task(id: (profile == nil && scenePhase == .active && selectAccount != nil && !review) ? clientID : "") {
            suggested = nil
            guard profile == nil, scenePhase == .active, selectAccount != nil, !review else { return }
            while !Task.isCancelled {
                let found = await XCenterAccountSelection.suggestion(clientID:clientID)
                guard !Task.isCancelled else { return }
                suggested = found
                guard found != nil else { return }
                do { try await Task.sleep(nanoseconds:90_000_000_000) } catch { return }
            }
        }
        .onChange(of: clientID) { _ in review = false; error = nil; suggested = nil }
        .onChange(of: profile == nil) { signedOut in
            if signedOut { details = false; review = false }
        }
    }

    @ViewBuilder private func actions(_ choice:XCenterAccountSelection,
                                       _ select:@escaping @MainActor (XCenterAccountSelection) async throws -> Void) -> some View {
        Button(choice.linked ? "Use this account" : "Link app") {
            perform {
                do { try await select(choice) }
                catch is CancellationError { throw CancellationError() }
                catch { if choice.linked { review = true }; throw error }
            }
        }.buttonStyle(.borderedProminent)
        Button("Switch account") { perform { try await select(.switchAccount) } }.buttonStyle(.bordered)
    }

    @ViewBuilder private var accountWarning: some View {
        if connectionStatus == .emailReauthorizationRequired {
            VStack(alignment: .leading, spacing: 6) {
                Label("Email required to continue", systemImage: "envelope.badge").font(.headline)
                Text("Reauthorize X-Center ID to share an email address this app accepts.").foregroundStyle(.secondary)
                Button("Reauthorize") { perform(signIn) }.buttonStyle(.bordered)
            }
            .padding(12)
            .background(.regularMaterial, in: RoundedRectangle(cornerRadius: 12))
        }
    }

    private var appURL: URL? {
        let allowed = CharacterSet.alphanumerics.union(CharacterSet(charactersIn: "-_"))
        guard let segment = clientID.addingPercentEncoding(withAllowedCharacters: allowed) else { return nil }
        return URL(string: "https://id.xcenter.it/permissions/" + segment)
    }

    private func identity(_ profile: OverviewProfile) -> some View {
        HStack(alignment: .top, spacing: 12) {
            AsyncImage(url: connectionStatus == .active && profile.picture?.scheme == "https" ? profile.picture : nil) { image in
                image.resizable().scaledToFill()
            } placeholder: {
                Image(systemName: "person.crop.circle.fill").font(.largeTitle).foregroundStyle(.tint)
            }
            .frame(width: 52, height: 52)
            .clipShape(Circle())
            .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 4) {
                Text(profile.name).font(.headline)
                Text("@" + profile.username).foregroundStyle(.secondary)
                if let email = profile.email { Text(email).foregroundStyle(.secondary) }
                if profile.verified { Label("Verified profile", systemImage: "checkmark.seal.fill").font(.caption) }
                if profile.administrator { Label("Administrator", systemImage: "shield.fill").font(.caption) }
            }
        }
    }

    @MainActor
    private func perform(_ operation: @escaping @MainActor () async throws -> Void) {
        guard !busy else { return }
        busy = true
        error = nil
        Task {
            defer { busy = false }
            do { try await operation() }
            catch is CancellationError { }
            catch { self.error = "X-Center ID could not complete this action." }
        }
    }
}
