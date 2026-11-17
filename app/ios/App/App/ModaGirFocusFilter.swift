import AppIntents
import Foundation

/// Shown under Settings › Focus › (a Focus) › Focus Filters › Moda Gir.
/// When that Focus turns on, iOS runs `perform()`; the next time Moda Gir is opened
/// it starts a focus session of the chosen length (see src/silence.js).
@available(iOS 16.0, *)
struct ModaGirFocusFilter: SetFocusFilterIntent {
    static let title: LocalizedStringResource = "Moda Gir odak oturumu"
    static let description: IntentDescription? = IntentDescription(
        "Bu Odak açıldığında Moda Gir'i açtığında bir odak oturumu otomatik olarak başlar."
    )

    // Defaults to off, so a Focus without this filter configured never starts a session.
    @Parameter(title: "Oturumu otomatik başlat", default: false)
    var autoStart: Bool

    @Parameter(title: "Süre (dakika)", default: 25, inclusiveRange: (5, 180))
    var minutes: Int

    var displayRepresentation: DisplayRepresentation {
        DisplayRepresentation(title: autoStart ? "\(minutes) dakikalık oturum" : "Oturum başlatılmaz")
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
