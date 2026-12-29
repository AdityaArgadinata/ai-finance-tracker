import SwiftUI

final class InputState: ObservableObject {
    @Published var text: String = ""
    @Published var focusTrigger: Int = 0
}

struct InputView: View {
    @ObservedObject var state: InputState
    let onSubmit: (String) -> Void
    let onCancel: () -> Void

    @FocusState private var isFocused: Bool

    var body: some View {
        HStack(spacing: 14) {
            if let url = Bundle.main.url(forResource: "MenuBarIcon", withExtension: "png"),
               let icon = NSImage(contentsOf: url) {
                Image(nsImage: icon)
                    .resizable()
                    .interpolation(.high)
                    .frame(width: 26, height: 26)
            } else {
                Image(systemName: "plus.circle.fill")
                    .font(.system(size: 22, weight: .medium))
                    .foregroundStyle(.secondary)
            }

            TextField("makan siang 25rb", text: $state.text)
                .textFieldStyle(.plain)
                .font(.system(size: 21, weight: .regular))
                .focused($isFocused)
                .onSubmit {
                    let trimmed = state.text.trimmingCharacters(in: .whitespacesAndNewlines)
                    guard !trimmed.isEmpty else {
                        onCancel()
                        return
                    }
                    state.text = ""
                    onSubmit(trimmed)
                }

            HStack(spacing: 6) {
                KeyCap(label: "⏎")
                KeyCap(label: "esc")
            }
        }
        .padding(.horizontal, 20)
        .padding(.vertical, 16)
        .frame(width: 560, height: 64)
        .background(Color.clear)
        .onExitCommand {
            onCancel()
        }
        .onAppear {
            DispatchQueue.main.async {
                isFocused = true
            }
        }
        .onChange(of: state.focusTrigger) { _ in
            DispatchQueue.main.async {
                isFocused = true
            }
        }
    }
}

private struct KeyCap: View {
    let label: String

    var body: some View {
        Text(label)
            .font(.system(size: 11, weight: .medium, design: .rounded))
            .foregroundStyle(.secondary)
            .padding(.horizontal, 6)
            .padding(.vertical, 3)
            .background(
                RoundedRectangle(cornerRadius: 5, style: .continuous)
                    .fill(Color.primary.opacity(0.08))
            )
    }
}
