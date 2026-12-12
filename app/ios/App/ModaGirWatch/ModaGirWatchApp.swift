import SwiftUI
import WatchKit

// Moda Gir / Taped In on Apple Watch: the focus timer, nothing else.
//   Home     the Digital Crown turns the minutes like a tape deck's knob; "Başla" starts them,
//            "Süre seçmeden başla" counts up like the iPhone's "Acil Durum".
//   Running  turning reels, the app's digits, pause and finish. On the dimmed always-on screen: minutes only.
//   Done     how long, then back to the start.

private let lime = Color(red: 190 / 255, green: 242 / 255, blue: 100 / 255)    // #bef264
private let limeInk = Color(red: 20 / 255, green: 28 / 255, blue: 7 / 255)     // #141c07
private let plum = Color(red: 42 / 255, green: 31 / 255, blue: 82 / 255)       // #2a1f52
private let softInk = Color(red: 207 / 255, green: 198 / 255, blue: 247 / 255) // #cfc6f7

@main
struct ModaGirWatchApp: App {
    @StateObject private var store = FocusStore.shared
    @Environment(\.scenePhase) private var phase

    init() {
        #if DEBUG
        let words = ProcessInfo.processInfo.arguments
        if let i = words.firstIndex(of: "-ekran"), words.count > i + 2 { FocusStore.shared.show(words[i + 1], lang: words[i + 2]) }
        #endif
    }

    var body: some Scene {
        WindowGroup {
            Group {
                if let session = store.session {
                    RunningView(session: session)
                } else if let result = store.result {
                    DoneView(result: result)
                } else {
                    HomeView()
                }
            }
            .environmentObject(store)
        }
        .onChange(of: phase) { now in if now == .active { store.tick() } }
    }
}

/// The lime button every screen's main action uses.
private struct MainLabel: View {
    let text: String
    var symbol: String?

    var body: some View {
        HStack(spacing: 6) {
            if let symbol { Image(systemName: symbol) }
            Text(text)
        }
        .font(.system(size: 18, weight: .heavy, design: .rounded))
        .frame(maxWidth: .infinity, minHeight: 42)
        .foregroundStyle(limeInk)
        .background(Capsule().fill(lime))
    }
}

private struct Backdrop: ViewModifier {
    var dimmed = false
    func body(content: Content) -> some View {
        content
            .padding(.horizontal, 6)
            .padding(.bottom, 10)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .ignoresSafeArea(edges: .bottom) // small watches need the height
            .background(LinearGradient(colors: [dimmed ? .black : plum, .black], startPoint: .top, endPoint: .bottom).ignoresSafeArea())
    }
}

/// "12:05", or "1:07:42" from the first hour on.
private func clock(_ total: Int) -> String {
    total < 3600 ? String(format: "%02d:%02d", total / 60, total % 60)
        : String(format: "%d:%02d:%02d", total / 3600, total / 60 % 60, total % 60)
}

// MARK: - Home

struct HomeView: View {
    @EnvironmentObject private var store: FocusStore
    @AppStorage("minutes") private var minutes = 25
    @State private var crown = 25.0
    @FocusState private var turning: Bool

    var body: some View {
        let copy = Copy(lang: store.lang)
        VStack(spacing: 4) {
            ZStack(alignment: .bottom) {
                KnobScale(value: (crown - 5) / 85)
                SegmentClock(text: String(format: "%02d:00", minutes))
                    .padding(.horizontal, 34)
                    .padding(.bottom, 4)
            }
            .frame(maxHeight: .infinity)
            .focusable()
            .focused($turning)
            .digitalCrownRotation($crown, from: 5, through: 90, by: 5, sensitivity: .low, isContinuous: false, isHapticFeedbackEnabled: true)
            .accessibilityElement()
            .accessibilityLabel(copy.duration)
            .accessibilityValue(copy.minutes(minutes))
            .accessibilityAdjustableAction { direction in
                crown = min(90, max(5, crown + (direction == .increment ? 5 : -5)))
            }
            Button { store.start(minutes: minutes) } label: { MainLabel(text: copy.start, symbol: "play.fill") }
                .buttonStyle(.plain)
            Button { store.startOpen() } label: {
                Text(copy.startOpen)
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundStyle(softInk)
                    .lineLimit(1)
                    .minimumScaleFactor(0.75)
                    .frame(maxWidth: .infinity, minHeight: 32)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
        }
        .modifier(Backdrop())
        .onAppear {
            crown = Double(minutes)
            turning = true
        }
        .onChange(of: crown) { value in minutes = min(90, max(5, Int((value / 5).rounded()) * 5)) }
    }
}

/// The tick marks round a tape deck's knob, lit up to the chosen value.
struct KnobScale: View {
    let value: Double // 0–1

    var body: some View {
        Canvas { context, size in
            let count = 35
            let center = CGPoint(x: size.width / 2, y: size.height)
            let outer = min(size.width / 2, size.height)
            for i in 0..<count {
                let part = Double(i) / Double(count - 1)
                let angle = (part - 1) * Double.pi
                let inner = outer - (i % 2 == 0 ? 10 : 6)
                var tick = Path()
                tick.move(to: CGPoint(x: center.x + cos(angle) * inner, y: center.y + sin(angle) * inner))
                tick.addLine(to: CGPoint(x: center.x + cos(angle) * outer, y: center.y + sin(angle) * outer))
                context.stroke(tick, with: .color(part <= value + 0.001 ? lime : .white.opacity(0.25)), lineWidth: 2)
            }
        }
        .aspectRatio(2, contentMode: .fit)
        .accessibilityHidden(true)
    }
}

// MARK: - Running

struct RunningView: View {
    @EnvironmentObject private var store: FocusStore
    @Environment(\.isLuminanceReduced) private var dimmed
    let session: FocusSession
    @State private var asking = false

    var body: some View {
        let copy = Copy(lang: store.lang)
        TimelineView(.periodic(from: session.startedAt, by: 1)) { timeline in
            let now = timeline.date
            VStack(spacing: 10) {
                Spacer(minLength: 0)
                SegmentClock(text: text(at: now), color: session.isPaused ? softInk : .white)
                    .frame(maxWidth: dimmed ? 120 : .infinity)
                    .padding(.horizontal, 4)
                if session.isPaused {
                    Text(copy.paused).font(.system(size: 13, weight: .semibold)).foregroundStyle(softInk)
                } else if !session.open {
                    ProgressView(value: min(1, session.elapsed(at: now) / Double(max(1, session.minutes * 60))))
                        .tint(lime)
                }
                Spacer(minLength: 0)
                if !dimmed {
                    HStack(spacing: 10) {
                        if !session.open {
                            key(session.isPaused ? "play.fill" : "pause.fill", session.isPaused ? copy.resume : copy.pause, lit: true) { store.togglePause() }
                        }
                        key("stop.fill", copy.finish, lit: session.open) { asking = true }
                    }
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .overlay(alignment: .topLeading) {
                // Beside the system's clock, where the screen is empty.
                Reels(turning: !session.isPaused && !dimmed, now: now)
                    .opacity(dimmed ? 0.45 : 1)
                    .fixedSize()
                    .offset(x: 10, y: WKInterfaceDevice.current().screenBounds.height < 196 ? -20 : -25) // Series 3: a lower clock bar
            }
            .onChange(of: now) { date in store.tick(date) }
        }
        .modifier(Backdrop(dimmed: dimmed))
        .confirmationDialog(copy.sure, isPresented: $asking, titleVisibility: .visible) {
            Button(copy.yes, role: .destructive) { store.finish() }
            Button(copy.stay, role: .cancel) {}
        }
    }

    /// The always-on screen is redrawn about once a minute, so it shows no seconds.
    private func text(at now: Date) -> String {
        if session.open {
            let total = Int(session.elapsed(at: now))
            return dimmed ? String(format: "%d:%02d", total / 3600, total / 60 % 60) : clock(total)
        }
        let left = Int(session.remaining(at: now).rounded(.up))
        // Minutes may pass 59 here ("90:00"), as on the iPhone.
        return dimmed ? String(format: "%02d", (left + 59) / 60) : String(format: "%02d:%02d", left / 60, left % 60)
    }

    private func key(_ symbol: String, _ label: String, lit: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Image(systemName: symbol)
                .font(.system(size: 18, weight: .bold))
                .foregroundStyle(lit ? limeInk : .white)
                .frame(maxWidth: .infinity, minHeight: 44)
                .background(Capsule().fill(lit ? lime : Color.white.opacity(0.16)))
        }
        .buttonStyle(.plain)
        .accessibilityLabel(label)
    }
}

/// Two cassette reels joined by tape; they turn a little every second.
struct Reels: View {
    let turning: Bool
    let now: Date

    var body: some View {
        HStack(spacing: 14) {
            reel
            reel
        }
        .overlay(alignment: .bottom) {
            Rectangle().fill(lime.opacity(0.55)).frame(height: 2).padding(.horizontal, 11)
        }
        .accessibilityHidden(true)
    }

    private var reel: some View {
        let turn = now.timeIntervalSinceReferenceDate.rounded() * 40
        return ZStack {
            Circle().stroke(lime, lineWidth: 2)
            ZStack {
                ForEach(0..<3, id: \.self) { i in
                    Capsule().fill(lime).frame(width: 2, height: 5.5).offset(y: -5).rotationEffect(.degrees(Double(i) * 120))
                }
            }
            .rotationEffect(.degrees(turning ? turn : 0))
            .animation(turning ? .linear(duration: 1) : nil, value: turn)
        }
        .frame(width: 22, height: 22)
    }
}

// MARK: - Done

struct DoneView: View {
    @EnvironmentObject private var store: FocusStore
    let result: FocusResult

    var body: some View {
        let copy = Copy(lang: store.lang)
        VStack(spacing: 12) {
            Spacer(minLength: 0)
            SegmentClock(text: clock(result.seconds), color: lime)
                .padding(.horizontal, 14)
            Text(result.completed ? copy.threshold : copy.began)
                .font(.system(size: 15, weight: .semibold, design: .rounded))
                .multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
            Spacer(minLength: 0)
            Button { store.result = nil } label: { MainLabel(text: copy.done) }
                .buttonStyle(.plain)
        }
        .modifier(Backdrop())
    }
}
