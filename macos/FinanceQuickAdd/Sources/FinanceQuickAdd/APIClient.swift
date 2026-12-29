import Foundation

struct QuickAddConfig {
    static let defaultEndpoint = "https://normiuz.vercel.app/api/quick-add"
    static let endpointKey = "quickAddEndpoint"
    static let tokenKey = "quickAddToken"

    static var endpoint: String {
        get {
            let saved = UserDefaults.standard.string(forKey: endpointKey)?.trimmingCharacters(in: .whitespacesAndNewlines)
            return (saved?.isEmpty == false) ? saved! : defaultEndpoint
        }
        set {
            UserDefaults.standard.set(newValue.trimmingCharacters(in: .whitespacesAndNewlines), forKey: endpointKey)
        }
    }

    static var token: String {
        get {
            UserDefaults.standard.string(forKey: tokenKey)?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        }
        set {
            UserDefaults.standard.set(newValue.trimmingCharacters(in: .whitespacesAndNewlines), forKey: tokenKey)
        }
    }
}

struct QuickAddResponse: Decodable {
    let ok: Bool?
    let message: String?
    let error: String?
}

enum QuickAddError: LocalizedError {
    case invalidURL
    case missingToken
    case serverError(String)
    case networkError(String)

    var errorDescription: String? {
        switch self {
        case .invalidURL:
            return "Endpoint URL tidak valid. Cek Settings di Menu Bar."
        case .missingToken:
            return "API Token belum diisi. Buka icon Menu Bar → isi API Token."
        case .serverError(let msg):
            return msg
        case .networkError(let msg):
            return "Gagal terhubung: \(msg)"
        }
    }
}

final class APIClient: Sendable {
    static let shared = APIClient()

    private let session: URLSession

    private init() {
        let config = URLSessionConfiguration.default
        config.timeoutIntervalForRequest = 20
        config.timeoutIntervalForResource = 25
        self.session = URLSession(configuration: config)
    }

    func submit(text: String) async throws -> String {
        let endpoint = QuickAddConfig.endpoint
        let token = QuickAddConfig.token

        guard !token.isEmpty else {
            throw QuickAddError.missingToken
        }
        guard let url = URL(string: endpoint) else {
            throw QuickAddError.invalidURL
        }

        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")

        let payload = ["text": text]
        request.httpBody = try JSONSerialization.data(withJSONObject: payload)

        let data: Data
        let response: URLResponse
        do {
            (data, response) = try await session.data(for: request)
        } catch {
            throw QuickAddError.networkError(error.localizedDescription)
        }

        let httpResponse = response as? HTTPURLResponse
        let statusCode = httpResponse?.statusCode ?? 0
        let decoded = try? JSONDecoder().decode(QuickAddResponse.self, from: data)

        if (200...299).contains(statusCode), decoded?.ok == true {
            return decoded?.message ?? "Transaksi berhasil dicatat: \(text)"
        }

        if let errorMessage = decoded?.error, !errorMessage.isEmpty {
            throw QuickAddError.serverError(errorMessage)
        }

        throw QuickAddError.serverError("Response tidak valid dari server (HTTP \(statusCode)). Cek API Endpoint.")
    }
}
