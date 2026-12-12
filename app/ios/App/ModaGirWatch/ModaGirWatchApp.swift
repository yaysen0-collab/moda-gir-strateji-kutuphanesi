import SwiftUI
import WatchKit

// Moda Gir / Taped In on Apple Watch: the focus timer, nothing else.
//   Home     the Digital Crown turns the minutes like a tape deck's knob; "Başla" starts them,
//            "Süre seçmeden başla" counts up like the iPhone's "Acil Durum".
//   Running  locked from the start, like the iPhone's lock screen: a cassette, the digits, and a lock to hold.
//            On the dimmed always-on screen: minutes only.
//   Done     how long, then back to the start.

private let lime = Color(red: 190 / 255, green: 242 / 255, blue: 100 / 255)    // #bef264
private let limeInk = Color(red: 20 / 255, green: 28 / 255, blue: 7 / 255)     // #141c07
private let plum = Color(red: 42 / 255, green: 31 / 255, blue: 82 / 255)       // #2a1f52
private let softInk = Color(red: 207 / 255, green: 198 / 255, blue: 247 / 255) // #cfc6f7

@main
struct ModaGirWatchApp: App {
    @WKExtensionDelegateAdaptor(WatchDelegate.self) private var delegate
    @StateObject private var store: FocusStore
    @State private var safe: Bool
    @Environment(\.scenePhase) private var phase

    init() {
        Trail.begin()
        _safe = State(initialValue: Trail.safe)
        _store = StateObject(wrappedValue: FocusStore.shared)
        #if DEBUG
        let words = ProcessInfo.processInfo.arguments
        if let i = words.firstIndex(of: "-ekran"), words.count > i + 2 { FocusStore.shared.show(words[i + 1], lang: words[i + 2]) }
        #endif
    }

    var body: some Scene {
        WindowGroup {
            Group {
                if safe {
                    SafeView { safe = false; store.connect() }
                } else if let session = store.session {
                    RunningView(session: session)
                } else if let result = store.result {
                    DoneView(result: result)
                } else {
                    HomeView()
                }
            }
            .environmentObject(store)
            .onAppear {
                Trail.mark("ekran")
                if !safe { DispatchQueue.main.asyncAfter(deadline: .now() + 1) { store.connect() } }
                DispatchQueue.main.asyncAfter(deadline: .now() + 3) { Trail.opened() }
            }
        }
        .onChange(of: phase) { now in
            Trail.mark(now == .active ? "onde" : now == .inactive ? "bekliyor" : "arkada")
            if now == .active { store.tick() }
        }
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
    func body(content: Content) -> some View {
        content
            .padding(.horizontal, 6)
            .padding(.bottom, 10)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .ignoresSafeArea(edges: .bottom) // small watches need the height
            .background(LinearGradient(colors: [plum, .black], startPoint: .top, endPoint: .bottom).ignoresSafeArea())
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

/// The iPhone's lock screen on the wrist: a cassette, the time, and a lock that opens only when held.
/// Behind the lock: pause, finish or stay. A paused session has no lock.
struct RunningView: View {
    @EnvironmentObject private var store: FocusStore
    @Environment(\.isLuminanceReduced) private var dimmed
    let session: FocusSession
    @State private var holding = false

    var body: some View {
        let copy = Copy(lang: store.lang)
        TimelineView(.periodic(from: session.startedAt, by: 1)) { timeline in
            let now = timeline.date
            VStack(spacing: 0) {
                Cassette(progress: progress(at: now), motion: motion)
                    .opacity(dimmed ? 0.5 : session.isPaused ? 0.6 : 1)
                    .padding(.top, 6)
                SegmentClock(text: text(at: now), color: session.isPaused ? softInk : .white, ghost: !dimmed)
                    .opacity(holding ? 0.45 : 1)
                    .frame(maxWidth: dimmed ? 120 : .infinity)
                    .padding(.horizontal, 8)
                    .padding(.vertical, 9)
                    .layoutPriority(1)
                if !dimmed {
                    if session.isPaused {
                        HStack(spacing: 10) {
                            RoundKey(symbol: "play.fill", label: copy.resume, lit: true) { store.togglePause() }
                            RoundKey(symbol: "stop.fill", label: copy.finish, lit: false) { store.asking = true }
                        }
                    } else {
                        HoldLock(holding: $holding) { store.asking = true }
                    }
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .onChange(of: now) { date in store.tick(date) }
        }
        .padding(.horizontal, 6)
        .padding(.bottom, 6)
        .ignoresSafeArea(edges: .bottom)
        .background(
            RadialGradient(colors: [dimmed ? .black : plum, .black], center: UnitPoint(x: 0.5, y: 0.3), startRadius: 4, endRadius: 130)
                .ignoresSafeArea()
        )
        .overlay { if store.asking && !dimmed { LeaveCard(session: session) } }
        .animation(.easeOut(duration: 0.25), value: store.asking)
        .animation(.easeOut(duration: 0.25), value: holding)
    }

    private var motion: Cassette.Motion {
        if dimmed || session.isPaused || store.asking { return .still }
        return holding ? .rewind : .play
    }

    /// How much of the tape has gone to the right reel; a session that counts up fills one an hour.
    private func progress(at now: Date) -> Double {
        let elapsed = session.elapsed(at: now)
        if session.open { return (elapsed / 3600).truncatingRemainder(dividingBy: 1) }
        return min(1, elapsed / Double(max(1, session.minutes * 60)))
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
}

/// Press and hold: it fills while the reels rewind. A short tap only says so.
private struct HoldLock: View {
    @EnvironmentObject private var store: FocusStore
    @Binding var holding: Bool
    let open: () -> Void
    static let seconds = 1.6
    @State private var hint = false

    var body: some View {
        let copy = Copy(lang: store.lang)
        ZStack {
            Capsule().fill(Color.white.opacity(0.1))
            GeometryReader { box in
                Rectangle().fill(lime)
                    .frame(width: holding ? box.size.width : 0)
                    .animation(holding ? .linear(duration: Self.seconds) : .easeOut(duration: 0.2), value: holding)
            }
            .clipShape(Capsule())
            Capsule().strokeBorder(lime.opacity(0.55), lineWidth: 1.5)
            HStack(spacing: 6) {
                Image(systemName: "lock.fill").font(.system(size: 15, weight: .bold))
                if hint || holding { Text(copy.hold).font(.system(size: 14, weight: .bold, design: .rounded)).lineLimit(1).minimumScaleFactor(0.7) }
            }
            .foregroundStyle(holding ? Color.white : lime)
            .shadow(color: holding ? .black : .clear, radius: 2)
        }
        .frame(width: hint || holding ? 132 : 76, height: 38)
        .contentShape(Rectangle())
        .onLongPressGesture(minimumDuration: Self.seconds, maximumDistance: 60, perform: {
            holding = false
            hint = false
            WKInterfaceDevice.current().play(.notification)
            open()
        }, onPressingChanged: { pressing in
            if pressing { WKInterfaceDevice.current().play(.click) }
            if !pressing && holding { showHint() }
            holding = pressing
        })
        .animation(.easeOut(duration: 0.2), value: hint)
        .accessibilityElement()
        .accessibilityAddTraits(.isButton)
        .accessibilityLabel(copy.hold)
        .accessibilityAction { open() }
    }

    private func showHint() {
        hint = true
        DispatchQueue.main.asyncAfter(deadline: .now() + 2.2) { hint = false }
    }
}

/// The question behind the lock. The big, lime answer is to stay.
private struct LeaveCard: View {
    @EnvironmentObject private var store: FocusStore
    let session: FocusSession

    var body: some View {
        let copy = Copy(lang: store.lang)
        ScrollView {
            VStack(spacing: 7) {
                Text(session.open || session.isPaused ? copy.sure : copy.reflex)
                    .font(.system(size: 16, weight: .bold, design: .rounded))
                    .multilineTextAlignment(.center)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.vertical, 4)
                Button { store.asking = false } label: { MainLabel(text: copy.stay) }
                    .buttonStyle(.plain)
                HStack(spacing: 6) { // side by side: all of it fits a Series 3 without scrolling
                    if !session.open && !session.isPaused {
                        quiet(copy.pause) { store.togglePause() }
                    }
                    quiet(copy.finish) { store.finish() }
                }
            }
            .padding(.horizontal, 8)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color.black.ignoresSafeArea())
        .transition(.opacity)
    }

    private func quiet(_ text: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(text)
                .font(.system(size: 14, weight: .semibold, design: .rounded))
                .lineLimit(1)
                .minimumScaleFactor(0.7)
                .foregroundStyle(softInk)
                .frame(maxWidth: .infinity, minHeight: 36)
                .background(Capsule().fill(Color.white.opacity(0.12)))
        }
        .buttonStyle(.plain)
    }
}

private struct RoundKey: View {
    let symbol: String
    let label: String
    let lit: Bool
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Image(systemName: symbol)
                .font(.system(size: 17, weight: .bold))
                .foregroundStyle(lit ? limeInk : .white)
                .frame(maxWidth: .infinity, minHeight: 40)
                .background(Capsule().fill(lit ? lime : Color.white.opacity(0.16)))
        }
        .buttonStyle(.plain)
        .accessibilityLabel(label)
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
