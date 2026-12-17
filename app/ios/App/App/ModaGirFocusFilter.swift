import AppIntents
import Foundation

/// Shown under Settings › Focus › (a Focus) › Focus Filters › Moda Gir.
/// When that Focus turns on, iOS runs `perform()`; the next time Moda Gir is opened
/// it starts a focus session of the chosen length (see src/silence.js).
@available(iOS 16.0, *)
struct ModaGirFocusFilter: SetFocusFilterIntent {
    static let title: LocalizedStringResource = "Taped In focus session"
    static let description: IntentDescription? = IntentDescription(
        "When this Focus is on, opening Taped In starts a focus session automatically."
    )

    // Defaults to off, so a Focus without this filter configured never starts a session.
    @Parameter(title: "Start session automatically", default: false)
    var autoStart: Bool

    @Parameter(title: "Length (minutes)", default: 25, inclusiveRange: (5, 180))
    var minutes: Int

    var displayRepresentation: DisplayRepresentation {
        DisplayRepresentation(title: autoStart ? "\(minutes)-minute session" : "No session started")
    }

    func perform() async throws -> some IntentResult {
        FocusFilterState(
            autoStart: autoStart,
            minutes: minutes,
            changedAt: Date().timeIntervalSince1970 * 1000
        ).save()
        return .result()
    }
}
