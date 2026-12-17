import SwiftUI
import WidgetKit

// Moda Gir / Taped In home screen widget (WidgetKit extension).
//   Small:  a lime reel mark, "Break the first 30 seconds" (or the running session's time) and a lime
//           "Moda Gir ▶" badge; a tap opens modagir://focus: the clock starts at once.
//   Medium: the starting ritual ("The 30-second rule: Just start.") on the left, two tap areas on the
//           right: "Random Focus" (modagir://random, a different strategy each time) and "Start Focus"
//           (modagir://focus). A tap anywhere else is modagir://focus too.
// The app writes the session and its language into the shared App Group (WidgetBridgePlugin.swift,
// src/widget.js) and asks WidgetKit to reload; the running time is drawn by the system itself
// (Text(timerInterval:)), so the widget needs no refreshes while it counts down.

private let appGroup = "group.com.modagir.app"
private let lime = Color(red: 190 / 255, green: 242 / 255, blue: 100 / 255)   // #bef264
private let limeInk = Color(red: 20 / 255, green: 28 / 255, blue: 7 / 255)    // #141c07
private let plum = Color(red: 28 / 255, green: 21 / 255, blue: 57 / 255)      // #1c1539
private let softInk = Color(red: 207 / 255, green: 198 / 255, blue: 247 / 255) // #cfc6f7

// MARK: - Shared state

struct WidgetSession {
    /// End of the running session (nil when none is running or it is paused).
    let endsAt: Date?
    /// Seconds left in a paused session.
    let pausedSeconds: Int?
    /// The app's language: "tr", "en" or "es".
    let lang: String
    /// Start of a session that counts up ("Acil Durum"; it has no end time), otherwise nil.
    var startedAt: Date? = nil

    /// The app ends a forgotten counting-up session here (OPEN_MAX_MS in src/timer.js).
    static let openLimit: TimeInterval = 8 * 60 * 60
    var isRunning: Bool { startedAt != nil || endsAt != nil || pausedSeconds != nil }

    static func read(now: Date = Date()) -> WidgetSession {
        let defaults = UserDefaults(suiteName: appGroup)
        let ends = defaults?.double(forKey: "sessionEndsAt") ?? 0
        let started = defaults?.double(forKey: "sessionStartedAt") ?? 0
        let paused = defaults?.integer(forKey: "sessionPausedSeconds") ?? 0
        let device = String((Locale.preferredLanguages.first ?? "en").lowercased().prefix(2))
        let lang = defaults?.string(forKey: "lang") ?? (["tr", "es"].contains(device) ? device : "en")
        let end = ends > 0 ? Date(timeIntervalSince1970: ends) : nil
        let start = started > 0 ? Date(timeIntervalSince1970: started) : nil
        return WidgetSession(
            endsAt: end.flatMap { $0 > now ? $0 : nil },
            pausedSeconds: paused > 0 ? paused : nil,
            lang: lang,
            startedAt: start.flatMap { $0.addingTimeInterval(openLimit) > now ? $0 : nil }
        )
    }
}

/// The widget's texts in the app's language (the app may differ from the device language).
struct Copy {
    let lang: String

    private func pick(_ tr: String, _ en: String, _ es: String) -> String {
        switch lang {
        case "tr": return tr
        case "es": return es
        default: return en
        }
    }

    var brand: String { pick("Moda Gir", "Taped In", "Taped In") }
    var breakFirst: String { pick("İlk 30 saniyeyi kır", "Break the first 30 seconds", "Rompe los primeros 30 segundos") }
    var left: String { pick("kaldı", "left", "restante") }
    var focusing: String { pick("odaktasın", "in focus", "de concentración") }
    var paused: String { pick("Duraklatıldı", "Paused", "En pausa") }
    var ritual: String { pick("Günün başlangıç ritüeli", "Today's starting ritual", "Ritual de inicio de hoy") }
    var rule: String { pick("30 saniye kuralı:", "The 30-second rule:", "La regla de los 30 segundos:") }
    var justStart: String { pick("Sadece başla.", "Just start.", "Solo empieza.") }
    var randomTape: String { pick("Rastgele Odak", "Random Focus", "Modo al azar") }
    var startFocus: String { pick("Odak Başlat", "Start Focus", "Empezar") }
    var inSession: String { pick("Kaset dönüyor", "Tape is rolling", "La cinta gira") }
    var description: String { pick("İlk 30 saniyeyi kır, işe başla.", "Break the first 30 seconds and get started.", "Rompe los primeros 30 segundos y empieza.") }
}

// MARK: - Timeline

struct FocusEntry: TimelineEntry {
    let date: Date
    let state: WidgetSession
}

struct FocusProvider: TimelineProvider {
    func placeholder(in context: Context) -> FocusEntry {
        FocusEntry(date: Date(), state: WidgetSession(endsAt: nil, pausedSeconds: nil, lang: WidgetSession.read().lang))
    }

    func getSnapshot(in context: Context, completion: @escaping (FocusEntry) -> Void) {
        completion(FocusEntry(date: Date(), state: WidgetSession.read()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<FocusEntry>) -> Void) {
        let now = Date()
        let state = WidgetSession.read(now: now)
        var entries = [FocusEntry(date: now, state: state)]
        // When the session ends, fall back to the idle face without waiting for the app.
        if let end = state.endsAt ?? state.startedAt?.addingTimeInterval(WidgetSession.openLimit) {
            entries.append(FocusEntry(date: end, state: WidgetSession(endsAt: nil, pausedSeconds: nil, lang: state.lang)))
        }
        completion(Timeline(entries: entries, policy: .never))
    }
}

// MARK: - Views

/// Two cassette reels joined by tape, drawn in lime.
struct ReelMark: View {
    var body: some View {
        HStack(spacing: 5) {
            reel
            reel
        }
        .overlay(alignment: .bottom) {
            Rectangle().fill(lime.opacity(0.55)).frame(height: 1.5).padding(.horizontal, 8)
        }
    }

    private var reel: some View {
        ZStack {
            Circle().stroke(lime, lineWidth: 2)
            Circle().stroke(lime, lineWidth: 1.6).padding(5)
        }
        .frame(width: 16, height: 16)
    }
}

struct Badge: View {
    let text: String
    var body: some View {
        Text(text)
            .font(.system(size: 13, weight: .heavy, design: .rounded))
            .foregroundStyle(limeInk)
            .padding(.horizontal, 11)
            .padding(.vertical, 5)
            .background(Capsule().fill(lime))
    }
}

/// The running time (system-drawn, up or down), a paused time, or nothing.
struct SessionLine: View {
    let state: WidgetSession
    let copy: Copy
    let size: CGFloat

    var body: some View {
        if let start = state.startedAt {
            VStack(alignment: .leading, spacing: 0) {
                Text(timerInterval: start...start.addingTimeInterval(WidgetSession.openLimit), countsDown: false)
                    .font(.system(size: size, weight: .bold, design: .rounded))
                    .monospacedDigit()
                    .foregroundStyle(.white)
                    .multilineTextAlignment(.leading)
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
                Text(copy.focusing).font(.system(size: 12, weight: .semibold)).foregroundStyle(softInk)
            }
        } else if let end = state.endsAt {
            VStack(alignment: .leading, spacing: 0) {
                Text(timerInterval: min(Date(), end)...end, countsDown: true) // never an inverted range at the very end
                    .font(.system(size: size, weight: .bold, design: .rounded))
                    .monospacedDigit()
                    .foregroundStyle(.white)
                    .multilineTextAlignment(.leading)
                Text(copy.left).font(.system(size: 12, weight: .semibold)).foregroundStyle(softInk)
            }
        } else if let seconds = state.pausedSeconds {
            VStack(alignment: .leading, spacing: 0) {
                Text(String(format: "%02d:%02d", seconds / 60, seconds % 60))
                    .font(.system(size: size, weight: .bold, design: .rounded))
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.75))
                Text(copy.paused).font(.system(size: 12, weight: .semibold)).foregroundStyle(softInk)
            }
        }
    }
}

struct SmallView: View {
    let state: WidgetSession
    var body: some View {
        let copy = Copy(lang: state.lang)
        VStack(alignment: .leading, spacing: 0) {
            ReelMark()
            Spacer(minLength: 6)
            if state.isRunning {
                SessionLine(state: state, copy: copy, size: 30)
            } else {
                Text(copy.breakFirst)
                    .font(.system(size: 19, weight: .bold, design: .rounded))
                    .foregroundStyle(.white)
                    .lineLimit(3)
                    .minimumScaleFactor(0.8)
            }
            Spacer(minLength: 6)
            Badge(text: "\(copy.brand) ▶")
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .widgetURL(URL(string: "modagir://focus"))
    }
}

struct MediumView: View {
    let state: WidgetSession
    var body: some View {
        let copy = Copy(lang: state.lang)
        HStack(spacing: 14) {
            VStack(alignment: .leading, spacing: 6) {
                ReelMark()
                Spacer(minLength: 2)
                if state.isRunning {
                    Text(copy.inSession).font(.system(size: 12, weight: .bold)).foregroundStyle(lime)
                    SessionLine(state: state, copy: copy, size: 28)
                } else {
                    Text(copy.ritual).font(.system(size: 12, weight: .bold)).foregroundStyle(lime)
                    Text(copy.rule)
                        .font(.system(size: 17, weight: .bold, design: .rounded))
                        .foregroundStyle(.white)
                        .lineLimit(2)
                        .minimumScaleFactor(0.85)
                    Text(copy.justStart)
                        .font(.system(size: 17, weight: .heavy, design: .rounded))
                        .foregroundStyle(lime)
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)

            VStack(spacing: 8) {
                Link(destination: URL(string: "modagir://random")!) {
                    action(copy.randomTape, symbol: "shuffle", filled: false)
                }
                Link(destination: URL(string: "modagir://focus")!) {
                    action(copy.startFocus, symbol: "play.fill", filled: true)
                }
            }
            .frame(width: 134)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .widgetURL(URL(string: "modagir://focus"))
    }

    private func action(_ title: String, symbol: String, filled: Bool) -> some View {
        HStack(spacing: 6) {
            Image(systemName: symbol).font(.system(size: 12, weight: .bold))
            Text(title).font(.system(size: 13, weight: .bold, design: .rounded)).lineLimit(1).minimumScaleFactor(0.8)
        }
        .foregroundStyle(filled ? limeInk : lime)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .fill(filled ? lime : Color.white.opacity(0.06))
        )
        .overlay(
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .strokeBorder(filled ? Color.clear : lime.opacity(0.45), lineWidth: 1)
        )
    }
}

struct ModaGirWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: FocusEntry

    var body: some View {
        Group {
            switch family {
            case .systemMedium: MediumView(state: entry.state)
            default: SmallView(state: entry.state)
            }
        }
        .containerBackground(for: .widget) {
            ZStack {
                plum
                ContainerRelativeShape().strokeBorder(Color.white.opacity(0.12), lineWidth: 1)
            }
        }
    }
}

// MARK: - Widget

struct ModaGirWidget: Widget {
    let kind = "ModaGirWidget"

    var body: some WidgetConfiguration {
        let copy = Copy(lang: WidgetSession.read().lang)
        return StaticConfiguration(kind: kind, provider: FocusProvider()) { entry in
            ModaGirWidgetView(entry: entry)
        }
        .configurationDisplayName(copy.brand)
        .description(copy.description)
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}

@main
struct ModaGirWidgetBundle: WidgetBundle {
    var body: some Widget {
        ModaGirWidget()
    }
}
