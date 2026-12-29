import AppKit
import SwiftUI
import UserNotifications

@MainActor
final class AppCoordinator: NSObject, ObservableObject, UNUserNotificationCenterDelegate {
    static let shared = AppCoordinator()

    @Published var lastStatus: String = "Tekan ⌘⇧E untuk catat transaksi"
    @Published var isSubmitting: Bool = false

    private var panel: SpotlightPanel?
    private var hotkeyManager: HotkeyManager?
    private let toast = ToastController()
    private var hasStarted = false

    private override init() {
        super.init()
    }

    func start() {
        guard !hasStarted else { return }
        hasStarted = true
        setupNotifications()
        setupPanelAndHotkey()
    }

    func togglePanel() {
        if !hasStarted { start() }
        panel?.toggle()
    }

    func showPanel() {
        if !hasStarted { start() }
        panel?.showCentered()
    }

    private func setupPanelAndHotkey() {
        panel = SpotlightPanel { [weak self] text in
            Task { @MainActor in
                await self?.handleTransaction(text: text)
            }
        }
        hotkeyManager = HotkeyManager { [weak self] in
            Task { @MainActor in
                self?.togglePanel()
            }
        }
    }

    private func setupNotifications() {
        guard Bundle.main.bundleIdentifier != nil else { return }
        let center = UNUserNotificationCenter.current()
        center.delegate = self
        Task {
            _ = try? await center.requestAuthorization(options: [.alert, .sound])
        }
    }

    private func handleTransaction(text: String) async {
        isSubmitting = true
        lastStatus = "Mengirim: \(text)..."

        do {
            let message = try await APIClient.shared.submit(text: text)
            lastStatus = "✓ \(message)"
            notify(title: "Tercatat di Normiuz", body: message, isSuccess: true)
        } catch {
            let message = error.localizedDescription
            lastStatus = "✕ \(message)"
            notify(title: "Gagal mencatat transaksi", body: message, isSuccess: false)
        }

        isSubmitting = false
    }

    private func notify(title: String, body: String, isSuccess: Bool) {
        toast.show(title: title, message: body, isSuccess: isSuccess)

        guard Bundle.main.bundleIdentifier != nil else { return }
        let content = UNMutableNotificationContent()
        content.title = title
        content.body = body
        content.sound = .default

        let request = UNNotificationRequest(
            identifier: UUID().uuidString,
            content: content,
            trigger: nil
        )
        UNUserNotificationCenter.current().add(request)
    }

    nonisolated func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        willPresent notification: UNNotification,
        withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void
    ) {
        completionHandler([.banner, .sound])
    }
}

final class AppDelegate: NSObject, NSApplicationDelegate {
    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.setActivationPolicy(.accessory)
        Task { @MainActor in
            AppCoordinator.shared.start()
        }
    }

    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        Task { @MainActor in
            AppCoordinator.shared.showPanel()
        }
        return true
    }
}

private func loadMenuBarIcon(size: CGFloat = 18) -> NSImage? {
    guard let url = Bundle.main.url(forResource: "MenuBarIcon", withExtension: "png"),
          let image = NSImage(contentsOf: url) else {
        return nil
    }
    image.size = NSSize(width: size, height: size)
    return image
}

struct MenuBarPopoverView: View {
    @ObservedObject var coordinator: AppCoordinator
    @AppStorage(QuickAddConfig.endpointKey) private var endpoint = QuickAddConfig.defaultEndpoint
    @AppStorage(QuickAddConfig.tokenKey) private var token = ""
    @State private var showSettings = false

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(spacing: 8) {
                if let icon = loadMenuBarIcon(size: 20) {
                    Image(nsImage: icon)
                        .resizable()
                        .frame(width: 20, height: 20)
                }
                Text("NormiuzQuick")
                    .font(.headline)
                Spacer()
                if coordinator.isSubmitting {
                    ProgressView()
                        .controlSize(.small)
                }
            }

            Button {
                coordinator.togglePanel()
            } label: {
                HStack {
                    Image(systemName: "plus.circle.fill")
                    Text("Quick Add")
                    Spacer()
                    Text("⌘⇧E")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
            }
            .buttonStyle(.borderedProminent)
            .controlSize(.regular)

            Text(coordinator.lastStatus)
                .font(.caption)
                .foregroundStyle(.secondary)
                .lineLimit(2)

            if showSettings {
                Divider()

                VStack(alignment: .leading, spacing: 6) {
                    HStack {
                        Text("API Endpoint")
                            .font(.caption)
                            .foregroundStyle(.secondary)
                        Spacer()
                        Button("Local") {
                            endpoint = "http://localhost:3000/api/quick-add"
                        }
                        .buttonStyle(.link)
                        .font(.caption2)
                        Text("·")
                            .font(.caption2)
                            .foregroundStyle(.tertiary)
                        Button("Prod") {
                            endpoint = QuickAddConfig.defaultEndpoint
                        }
                        .buttonStyle(.link)
                        .font(.caption2)
                    }
                    TextField(QuickAddConfig.defaultEndpoint, text: $endpoint)
                        .textFieldStyle(.roundedBorder)
                        .font(.caption)

                    Text("API Token")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                        .padding(.top, 2)
                    SecureField("Paste QUICK_ADD_TOKEN", text: $token)
                        .textFieldStyle(.roundedBorder)
                        .font(.caption)
                }
            }

            Divider()

            HStack {
                Button {
                    withAnimation(.easeInOut(duration: 0.15)) {
                        showSettings.toggle()
                    }
                } label: {
                    HStack(spacing: 4) {
                        Image(systemName: "gearshape")
                        Text("Settings")
                        Image(systemName: showSettings ? "chevron.up" : "chevron.down")
                            .font(.system(size: 9, weight: .semibold))
                    }
                }
                .buttonStyle(.plain)
                .foregroundStyle(.secondary)
                .font(.caption)

                Spacer()

                Button("Quit") {
                    NSApplication.shared.terminate(nil)
                }
                .buttonStyle(.plain)
                .foregroundStyle(.secondary)
                .font(.caption)
            }
        }
        .padding(14)
        .frame(width: 280)
    }
}

@main
struct NormiuzQuickApp: App {
    @NSApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate
    @ObservedObject private var coordinator = AppCoordinator.shared

    var body: some Scene {
        MenuBarExtra {
            MenuBarPopoverView(coordinator: coordinator)
        } label: {
            if let icon = loadMenuBarIcon(size: 18) {
                Image(nsImage: icon)
            } else {
                Image(systemName: "banknote")
            }
        }
        .menuBarExtraStyle(.window)
    }
}
