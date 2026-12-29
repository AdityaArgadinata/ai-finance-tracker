import AppKit
import SwiftUI

private func makeRoundedMaskImage(cornerRadius: CGFloat) -> NSImage {
    let edgeLength = 2.0 * cornerRadius + 1.0
    let image = NSImage(size: NSSize(width: edgeLength, height: edgeLength), flipped: false) { rect in
        NSColor.black.setFill()
        NSBezierPath(roundedRect: rect, xRadius: cornerRadius, yRadius: cornerRadius).fill()
        return true
    }
    image.capInsets = NSEdgeInsets(top: cornerRadius, left: cornerRadius, bottom: cornerRadius, right: cornerRadius)
    image.resizingMode = .stretch
    return image
}

final class SpotlightPanel: NSPanel {
    private let inputState = InputState()
    private var previousApp: NSRunningApplication?

    init(onSubmit: @escaping (String) -> Void) {
        super.init(
            contentRect: NSRect(x: 0, y: 0, width: 560, height: 64),
            styleMask: [.nonactivatingPanel, .borderless, .fullSizeContentView],
            backing: .buffered,
            defer: false
        )

        isFloatingPanel = true
        level = .floating
        collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .transient]
        isMovableByWindowBackground = true
        isOpaque = false
        backgroundColor = .clear
        hasShadow = true
        hidesOnDeactivate = false

        let visualEffect = NSVisualEffectView(frame: NSRect(x: 0, y: 0, width: 560, height: 64))
        visualEffect.material = .hudWindow
        visualEffect.blendingMode = .behindWindow
        visualEffect.state = .active
        visualEffect.maskImage = makeRoundedMaskImage(cornerRadius: 16)
        visualEffect.wantsLayer = true
        visualEffect.layer?.cornerRadius = 16
        visualEffect.layer?.masksToBounds = true
        visualEffect.layer?.borderWidth = 0.5
        visualEffect.layer?.borderColor = NSColor.white.withAlphaComponent(0.18).cgColor

        let rootView = InputView(
            state: inputState,
            onSubmit: { [weak self] text in
                self?.dismiss()
                onSubmit(text)
            },
            onCancel: { [weak self] in
                self?.dismiss()
            }
        )

        let hostingView = NSHostingView(rootView: rootView)
        hostingView.frame = visualEffect.bounds
        hostingView.autoresizingMask = [.width, .height]
        visualEffect.addSubview(hostingView)

        contentView = visualEffect
        invalidateShadow()
    }

    override var canBecomeKey: Bool { true }
    override var canBecomeMain: Bool { false }

    override func cancelOperation(_ sender: Any?) {
        dismiss()
    }

    override func resignKey() {
        super.resignKey()
        dismiss()
    }

    func toggle() {
        if isVisible {
            dismiss()
        } else {
            showCentered()
        }
    }

    func showCentered() {
        previousApp = NSWorkspace.shared.frontmostApplication
        positionOnActiveScreen()
        inputState.focusTrigger += 1

        NSApp.activate(ignoringOtherApps: true)
        makeKeyAndOrderFront(nil)
    }

    func dismiss() {
        guard isVisible else { return }
        orderOut(nil)
        if let previousApp, previousApp.bundleIdentifier != Bundle.main.bundleIdentifier {
            previousApp.activate(options: [])
        }
        previousApp = nil
    }

    private func positionOnActiveScreen() {
        let mouseLocation = NSEvent.mouseLocation
        let screen = NSScreen.screens.first { NSMouseInRect(mouseLocation, $0.frame, false) } ?? NSScreen.main
        guard let visibleFrame = screen?.visibleFrame else {
            center()
            return
        }

        let x = visibleFrame.midX - (frame.width / 2)
        let y = visibleFrame.minY + (visibleFrame.height * 0.68) - (frame.height / 2)
        setFrameOrigin(NSPoint(x: round(x), y: round(y)))
    }
}

@MainActor
final class ToastController {
    private var panel: NSPanel?
    private var hideWorkItem: DispatchWorkItem?

    func show(title: String, message: String, isSuccess: Bool) {
        hideWorkItem?.cancel()
        panel?.orderOut(nil)

        let width: CGFloat = 340
        let height: CGFloat = 68

        let toastPanel = NSPanel(
            contentRect: NSRect(x: 0, y: 0, width: width, height: height),
            styleMask: [.nonactivatingPanel, .borderless, .fullSizeContentView],
            backing: .buffered,
            defer: false
        )
        toastPanel.isFloatingPanel = true
        toastPanel.level = .statusBar
        toastPanel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .transient]
        toastPanel.isOpaque = false
        toastPanel.backgroundColor = .clear
        toastPanel.hasShadow = true
        toastPanel.ignoresMouseEvents = true

        let visualEffect = NSVisualEffectView(frame: NSRect(x: 0, y: 0, width: width, height: height))
        visualEffect.material = .hudWindow
        visualEffect.blendingMode = .behindWindow
        visualEffect.state = .active
        visualEffect.maskImage = makeRoundedMaskImage(cornerRadius: 14)
        visualEffect.wantsLayer = true
        visualEffect.layer?.cornerRadius = 14
        visualEffect.layer?.masksToBounds = true
        visualEffect.layer?.borderWidth = 0.5
        visualEffect.layer?.borderColor = NSColor.white.withAlphaComponent(0.18).cgColor

        let toastView = ToastBannerView(title: title, message: message, isSuccess: isSuccess)
        let hostingView = NSHostingView(rootView: toastView)
        hostingView.frame = visualEffect.bounds
        hostingView.autoresizingMask = [.width, .height]
        visualEffect.addSubview(hostingView)

        toastPanel.contentView = visualEffect
        toastPanel.invalidateShadow()

        let mouseLocation = NSEvent.mouseLocation
        let screen = NSScreen.screens.first { NSMouseInRect(mouseLocation, $0.frame, false) } ?? NSScreen.main
        if let visibleFrame = screen?.visibleFrame {
            let x = visibleFrame.maxX - width - 16
            let y = visibleFrame.maxY - height - 16
            toastPanel.setFrameOrigin(NSPoint(x: round(x), y: round(y)))
        }

        toastPanel.alphaValue = 0
        toastPanel.orderFrontRegardless()
        NSAnimationContext.runAnimationGroup { ctx in
            ctx.duration = 0.18
            toastPanel.animator().alphaValue = 1
        }

        panel = toastPanel

        let workItem = DispatchWorkItem { [weak self] in
            Task { @MainActor in
                self?.dismiss()
            }
        }
        hideWorkItem = workItem
        DispatchQueue.main.asyncAfter(deadline: .now() + 3.5, execute: workItem)
    }

    private func dismiss() {
        guard let currentPanel = panel else { return }
        NSAnimationContext.runAnimationGroup({ ctx in
            ctx.duration = 0.25
            currentPanel.animator().alphaValue = 0
        }, completionHandler: {
            Task { @MainActor in
                currentPanel.orderOut(nil)
            }
        })
    }
}

private struct ToastBannerView: View {
    let title: String
    let message: String
    let isSuccess: Bool

    var body: some View {
        HStack(spacing: 12) {
            Image(systemName: isSuccess ? "checkmark.circle.fill" : "xmark.circle.fill")
                .font(.system(size: 22, weight: .semibold))
                .foregroundStyle(isSuccess ? Color.green : Color.red)

            VStack(alignment: .leading, spacing: 2) {
                Text(title)
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundStyle(.primary)
                    .lineLimit(1)
                Text(message)
                    .font(.system(size: 12))
                    .foregroundStyle(.secondary)
                    .lineLimit(2)
            }

            Spacer(minLength: 0)
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 10)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}
