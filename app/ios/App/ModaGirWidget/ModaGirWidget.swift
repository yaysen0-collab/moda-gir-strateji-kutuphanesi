import SwiftUI
import WidgetKit

// Moda Gir / Taped In home screen widget (WidgetKit extension).
//   Small:  a lime reel mark, "İlk 30 saniyeyi kır" (or the running session's countdown) and a lime
//           "Moda Gir ▶" badge; a tap opens modagir://focus.
//   Medium: the starting ritual ("30 saniye kuralı: Sadece başla.") on the left, two tap areas on the
//           right: "Rastgele Kaset" (modagir://random) and "Odak Başlat" (modagir://focus).
// The app writes the session and its language into the shared App Group (WidgetBridgePlugin.swift,
// src/widget.js) and asks WidgetKit to reload; a running countdown is drawn by the system itself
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
    let english: Bool

    static func read(now: Date = Date()) -> WidgetSession {
        let defaults = UserDefaults(suiteName: appGroup)
        let ends = defaults?.double(forKey: "sessionEndsAt") ?? 0
        let paused = defaults?.integer(forKey: "sessionPausedSeconds") ?? 0
        let deviceTurkish = Locale.preferredLanguages.first?.lowercased().hasPrefix("tr") ?? false
        let lang = defaults?.string(forKey: "lang") ?? (deviceTurkish ? "tr" : "en")
        let end = ends > 0 ? Date(timeIntervalSince1970: ends) : nil
        return WidgetSession(
            endsAt: end.flatMap { $0 > now ? $0 : nil },
            pausedSeconds: paused > 0 ? paused : nil,
            english: lang == "en"
        )
    }
}

/// The widget's texts in the app's language (the app may differ from the device language).
struct Copy {
    let english: Bool
    var brand: String { english ? "Taped In" : "Moda Gir" }
    var breakFirst: String { english ? "Break the first 30 seconds" : "İlk 30 saniyeyi kır" }
    var left: String { english ? "left" : "kaldı" }
    var paused: String { english ? "Paused" : "Duraklatıldı" }
    var ritual: String { english ? "Today's starting ritual" : "Günün başlangıç ritüeli" }
    var rule: String { english ? "The 30-second rule:" : "30 saniye kuralı:" }
    var justStart: String { english ? "Just start." : "Sadece başla." }
    var randomTape: String { english ? "Random Tape" : "Rastgele Kaset" }
    var startFocus: String { english ? "Start Focus" : "Odak Başlat" }
    var inSession: String { english ? "Tape is rolling" : "Kaset dönüyor" }
    var description: String { english ? "Break the first 30 seconds and get started." : "İlk 30 saniyeyi kır, işe başla." }
}

// MARK: - Timeline

struct FocusEntry: TimelineEntry {
    let date: Date
    let state: WidgetSession
}

struct FocusProvider: TimelineProvider {
    func placeholder(in context: Context) -> FocusEntry {
        FocusEntry(date: Date(), state: WidgetSession(endsAt: nil, pausedSeconds: nil, english: WidgetSession.read().english))
    }

    func getSnapshot(in context: Context, completion: @escaping (FocusEntry) -> Void) {
        completion(FocusEntry(date: Date(), state: WidgetSession.read()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<FocusEntry>) -> Void) {
        let now = Date()
        let state = WidgetSession.read(now: now)
        var entries = [FocusEntry(date: now, state: state)]
        // When the session ends, fall back to the idle face without waiting for the app.
        if let end = state.endsAt {
            entries.append(FocusEntry(date: end, state: WidgetSession(endsAt: nil, pausedSeconds: nil, english: state.english)))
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

/// The running countdown (system-drawn), a paused time, or nothing.
struct SessionLine: View {
    let state: WidgetSession
    let copy: Copy
    let size: CGFloat

    var body: some View {
        if let end = state.endsAt {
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
        let copy = Copy(english: state.english)
        VStack(alignment: .leading, spacing: 0) {
            ReelMark()
            Spacer(minLength: 6)
            if state.endsAt != nil || state.pausedSeconds != nil {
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
        let copy = Copy(english: state.english)
        HStack(spacing: 14) {
            VStack(alignment: .leading, spacing: 6) {
                ReelMark()
                Spacer(minLength: 2)
                if state.endsAt != nil || state.pausedSeconds != nil {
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
        let copy = Copy(english: WidgetSession.read().english)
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
