import SwiftUI

@main
struct ModaGirApp: App {
    var body: some Scene {
        WindowGroup {
            ModaGirRoot(library: Library.load())
                .preferredColorScheme(.light)
        }
    }
}

enum Palette {
    static let ink = Color(red: 0.11, green: 0.08, blue: 0.23)
    static let purple = Color(red: 0.28, green: 0.17, blue: 0.63)
    static let dark = Color(red: 0.15, green: 0.10, blue: 0.34)
    static let lavender = Color(red: 0.91, green: 0.86, blue: 0.99)
    static let paper = Color(red: 0.98, green: 0.96, blue: 0.99)
    static let lime = Color(red: 0.89, green: 0.99, blue: 0.52)
}

enum Category: String, CaseIterable, Codable, Identifiable {
    case focus = "odaklanma"
    case decisions = "karar-verme"
    case learning = "ogrenme"
    case time = "zaman-yonetimi"
    case discipline = "disiplin"
    case creativity = "yaraticilik"

    var id: String { rawValue }

    var title: String {
        switch self {
        case .focus: "Odaklanma"
        case .decisions: "Karar Verme"
        case .learning: "Öğrenme"
        case .time: "Zaman Yönetimi"
        case .discipline: "Disiplin"
        case .creativity: "Yaratıcılık"
        }
    }

    var symbol: String {
        switch self {
        case .focus: "scope"
        case .decisions: "arrow.triangle.branch"
        case .learning: "book"
        case .time: "clock"
        case .discipline: "checkmark.square"
        case .creativity: "sparkles"
        }
    }

    var color: Color {
        switch self {
        case .focus, .learning: Palette.lavender
        case .decisions: Palette.lime
        case .time: Color(red: 0.81, green: 0.92, blue: 0.86)
        case .discipline: Color(red: 0.98, green: 0.85, blue: 0.77)
        case .creativity: Color(red: 0.97, green: 0.84, blue: 0.93)
        }
    }
}

struct Strategy: Codable, Identifiable, Hashable {
    let id: String
    let title: String
    let category: Category
    let summary: String
    let minutes: Int
    let person: String
    let discover: String
    let understand: String
    let adapt: String
    let practice: String
    let source: String
    let sourceURL: URL?
    let intents: String
    let image: String?
    let imageDescription: String
    let worksheet: [String]
    let sample: Bool

    func matches(_ query: String) -> Bool {
        let combined = [title, category.title, summary, person, intents].joined(separator: " ").searchText
        let filler: Set<String> = ["bir", "icin", "daha", "nasil", "istiyorum"]
        let terms = query.searchText.split(whereSeparator: { !$0.isLetter && !$0.isNumber })
        return terms.filter { !filler.contains(String($0)) }.allSatisfy { combined.contains($0) }
    }
}

private extension String {
    var searchText: String {
        lowercased(with: Locale(identifier: "tr_TR"))
            .folding(options: .diacriticInsensitive, locale: Locale(identifier: "tr_TR"))
            .replacingOccurrences(of: "ı", with: "i")
    }
}

struct Library {
    let strategies: [Strategy]
    let couldLoad: Bool

    static func load() -> Self {
        guard let url = Bundle.main.url(forResource: "strategies", withExtension: "json", subdirectory: "Content"),
              let data = try? Data(contentsOf: url),
              let entries = try? JSONDecoder().decode([Strategy].self, from: data) else {
            return Self(strategies: [], couldLoad: false)
        }
        return Self(strategies: entries, couldLoad: true)
    }
}

@MainActor
final class Notebook: ObservableObject {
    @Published private(set) var favorites: Set<String> = []
    @Published private(set) var notes: [String: String] = [:]
    @Published var error: String?

    private struct State: Codable {
        var favorites: Set<String>
        var notes: [String: String]
    }

    private let file = URL.applicationSupportDirectory
        .appending(path: "ModaGir", directoryHint: .isDirectory)
        .appending(path: "not-defteri.json")

    init() {
        do {
            let state = try JSONDecoder().decode(State.self, from: Data(contentsOf: file))
            favorites = state.favorites
            notes = state.notes
        } catch let failure as CocoaError where failure.code == .fileReadNoSuchFile {
            return
        } catch {
            self.error = "Not defteri bu cihazda okunamadı."
        }
    }

    func toggle(_ id: String) {
        var updated = favorites
        if updated.contains(id) { updated.remove(id) }
        else { updated.insert(id) }
        store(State(favorites: updated, notes: notes))
    }

    func save(_ text: String, for id: String) {
        var updated = notes
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        updated[id] = trimmed.isEmpty ? nil : trimmed
        store(State(favorites: favorites, notes: updated))
    }

    private func store(_ state: State) {
        do {
            try FileManager.default.createDirectory(
                at: file.deletingLastPathComponent(),
                withIntermediateDirectories: true
            )
            try JSONEncoder().encode(state).write(to: file, options: .atomic)
            favorites = state.favorites
            notes = state.notes
        } catch {
            self.error = "Değişiklik bu cihazda kaydedilemedi. Tekrar deneyebilirsin."
        }
    }
}
