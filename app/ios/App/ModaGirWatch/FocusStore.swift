import SwiftUI
import UserNotifications
import WatchConnectivity
import WatchKit

/// One focus session, kept as absolute times (like src/timer.js), so it survives the app being closed.
struct FocusSession: Codable, Equatable {
    var startedAt: Date          // also its identity on both devices
    var minutes: Int             // 0 in a session that counts up
    var open = false             // counts up, no end, never paused ("Acil Durum")
    var endsAt: Date?            // nil while paused or open
    var pausedSeconds: Double?   // time left while paused

    static let openLimit: TimeInterval = 8 * 60 * 60 // OPEN_MAX_MS in src/timer.js

    var isPaused: Bool { pausedSeconds != nil }
    /// When it runs out by itself.
    var limit: Date? { open ? startedAt.addingTimeInterval(Self.openLimit) : endsAt }

    func remaining(at now: Date) -> Double { max(0, pausedSeconds ?? endsAt?.timeIntervalSince(now) ?? 0) }
    func elapsed(at now: Date) -> Double {
        if open { return min(Self.openLimit, max(0, now.timeIntervalSince(startedAt))) }
        return max(0, Double(minutes * 60) - remaining(at: now))
    }
}

struct FocusResult: Equatable {
    let seconds: Int
    let completed: Bool
}

/// The watch's timer. It works without the iPhone; when both are there, the latest change on either device wins.
/// iPhone side: App/WatchLink.swift and src/watch.js.
final class FocusStore: NSObject, ObservableObject, WCSessionDelegate {
    static let shared = FocusStore()
    private static let notification = "focus-end"

    @Published private(set) var session: FocusSession?
    @Published var result: FocusResult?
    @Published var asking = false // the lock was held: "pause, finish or stay?"
    @Published private(set) var lang = "en"
    private var changedAt: Double = 0 // ms; tells which device's news is newer
    private let defaults = UserDefaults.standard
    private var linked = false

    override private init() {
        super.init()
        let device = String((Locale.preferredLanguages.first ?? "en").lowercased().prefix(2))
        lang = defaults.string(forKey: "lang") ?? (["tr", "es"].contains(device) ? device : "en")
        changedAt = defaults.double(forKey: "changedAt")
        if !Trail.safe, let data = defaults.data(forKey: "session") { session = try? JSONDecoder().decode(FocusSession.self, from: data) }
        Trail.mark("sayac")
    }

    /// After the first screen is up, so that the link can never hold up opening the app.
    func connect() {
        guard !linked, WCSession.isSupported() else { return }
        linked = true
        Trail.mark("baglanti")
        WCSession.default.delegate = self
        WCSession.default.activate()
    }

    private static func ms(_ date: Date) -> Double { (date.timeIntervalSince1970 * 1000).rounded() }

    // MARK: Actions on the watch

    func start(minutes: Int) {
        let now = Date()
        begin(FocusSession(startedAt: now, minutes: minutes, endsAt: now.addingTimeInterval(Double(minutes * 60))))
    }

    func startOpen() { begin(FocusSession(startedAt: Date(), minutes: 0, open: true)) }

    private func begin(_ new: FocusSession) {
        result = nil
        WKInterfaceDevice.current().play(.start)
        change(to: new)
    }

    func togglePause() {
        guard var live = session, !live.open else { return }
        let now = Date()
        if let left = live.pausedSeconds {
            live.endsAt = now.addingTimeInterval(left)
            live.pausedSeconds = nil
            WKInterfaceDevice.current().play(.start)
        } else {
            live.pausedSeconds = live.remaining(at: now)
            live.endsAt = nil
            WKInterfaceDevice.current().play(.stop)
        }
        change(to: live)
    }

    func finish() {
        guard let live = session else { return }
        end(live, at: Date(), completed: live.open)
        WKInterfaceDevice.current().play(.stop)
    }

    /// Called every second while the timer is on screen, and when the app comes back.
    func tick(_ now: Date = Date()) {
        guard let live = session, let limit = live.limit, now >= limit else { return }
        end(live, at: limit, completed: true)
        if now.timeIntervalSince(limit) < 5 { WKInterfaceDevice.current().play(.success) }
    }

    private func end(_ live: FocusSession, at date: Date, completed: Bool) {
        result = FocusResult(seconds: Int(live.elapsed(at: date).rounded()), completed: completed)
        session = nil
        asking = false
        changedAt = Self.ms(Date())
        save()
        cancelReminder()
        var news = message(for: live)
        news["running"] = false
        news["completed"] = completed
        news["elapsedMs"] = (live.elapsed(at: date) * 1000).rounded()
        news["endedAt"] = Self.ms(date)
        send(news, queued: true)
    }

    private func change(to new: FocusSession) {
        session = new
        asking = false
        changedAt = Self.ms(Date())
        save()
        remind(new)
        send(message(for: new), queued: false)
    }

    private func save() {
        defaults.set(session.flatMap { try? JSONEncoder().encode($0) }, forKey: "session")
        defaults.set(changedAt, forKey: "changedAt")
        defaults.set(lang, forKey: "lang")
    }

    // MARK: End of the session: a tap on the wrist, also when the app is closed

    private func remind(_ live: FocusSession) {
        cancelReminder()
        guard let end = live.endsAt, end > Date() else { return }
        let copy = Copy(lang: lang)
        let center = UNUserNotificationCenter.current()
        center.requestAuthorization(options: [.alert, .sound]) { allowed, _ in
            DispatchQueue.main.async { [weak self] in
                guard allowed, let self, self.session == live else { return }
                let content = UNMutableNotificationContent()
                content.title = copy.ended
                content.body = copy.threshold
                content.sound = .default
                let trigger = UNTimeIntervalNotificationTrigger(timeInterval: max(1, end.timeIntervalSinceNow), repeats: false)
                center.add(UNNotificationRequest(identifier: Self.notification, content: content, trigger: trigger))
            }
        }
    }

    private func cancelReminder() {
        UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: [Self.notification])
    }

    // MARK: iPhone

    private func message(for live: FocusSession) -> [String: Any] {
        var news: [String: Any] = ["by": "watch", "at": changedAt, "running": true, "open": live.open, "minutes": live.minutes]
        news["startedAt"] = Self.ms(live.startedAt)
        news["endAt"] = live.endsAt.map(Self.ms) ?? 0
        news["pausedMs"] = live.pausedSeconds.map { ($0 * 1000).rounded() } ?? -1
        return news
    }

    /// `queued`: the system keeps it until the iPhone gets it, so every finished session reaches the history there.
    private func send(_ news: [String: Any], queued: Bool) {
        guard WCSession.isSupported() else { return }
        let link = WCSession.default
        guard link.activationState == .activated, link.isCompanionAppInstalled else { return }
        try? link.updateApplicationContext(news)
        if queued { link.transferUserInfo(news) }
        if link.isReachable { link.sendMessage(news, replyHandler: nil, errorHandler: nil) } // wakes the iPhone app
    }

    /// News from the iPhone: what its timer does now, and its language.
    private func receive(_ news: [String: Any]) {
        DispatchQueue.main.async { [self] in
            if let asked = news["lang"] as? String, ["tr", "en", "es"].contains(asked) {
                lang = asked
                defaults.set(lang, forKey: "lang")
            }
            func number(_ key: String) -> Double { (news[key] as? NSNumber)?.doubleValue ?? 0 }
            func flag(_ key: String) -> Bool { (news[key] as? NSNumber)?.boolValue ?? false }
            let at = number("at")
            guard at > changedAt else { return }
            // "Stopped" is about one session: an old one that ran out on the iPhone must not end a newer one here.
            if !flag("running"), let live = session, Self.ms(live.startedAt) != number("ended") {
                send(message(for: live), queued: false)
                return
            }
            changedAt = at
            if flag("running") {
                let paused = number("pausedMs"), end = number("endAt")
                session = FocusSession(
                    startedAt: Date(timeIntervalSince1970: number("startedAt") / 1000),
                    minutes: Int(number("minutes")),
                    open: flag("open"),
                    endsAt: end > 0 && paused < 0 ? Date(timeIntervalSince1970: end / 1000) : nil,
                    pausedSeconds: paused >= 0 ? paused / 1000 : nil
                )
                result = nil
            } else {
                // The iPhone noticed the end a moment earlier than this screen did.
                if let live = session, let limit = live.limit, limit.timeIntervalSinceNow < 3 {
                    result = FocusResult(seconds: Int(live.elapsed(at: limit).rounded()), completed: true)
                    if limit.timeIntervalSinceNow > -5 { WKInterfaceDevice.current().play(.success) }
                }
                session = nil
            }
            cancelReminder() // the iPhone announces the end of what was changed there
            save()
        }
    }

    func session(_ link: WCSession, activationDidCompleteWith state: WCSessionActivationState, error: Error?) {
        DispatchQueue.main.async { Trail.mark("baglandi") }
        receive(link.receivedApplicationContext)
    }
    func session(_ link: WCSession, didReceiveApplicationContext context: [String: Any]) { receive(context) }
    func session(_ link: WCSession, didReceiveMessage message: [String: Any]) { receive(message) }

    #if DEBUG
    /// Screens for the CI preview (.github/workflows/ios-build.yml, job "watch").
    func show(_ scene: String, lang asked: String) {
        lang = asked
        session = nil
        result = nil
        asking = false
        let now = Date()
        switch scene {
        case "sayac": session = FocusSession(startedAt: now.addingTimeInterval(-618), minutes: 25, endsAt: now.addingTimeInterval(882))
        case "cikis":
            session = FocusSession(startedAt: now.addingTimeInterval(-618), minutes: 25, endsAt: now.addingTimeInterval(882))
            asking = true
        case "durakladi": session = FocusSession(startedAt: now, minutes: 45, pausedSeconds: 1904)
        case "acil": session = FocusSession(startedAt: now.addingTimeInterval(-4062), minutes: 0, open: true)
        case "basla-acil": startOpen()   // really started and saved: the next launch finds it running
        case "basla-sureli": start(minutes: 25)
        case "bitti": result = FocusResult(seconds: 1500, completed: true)
        default: break
        }
    }
    #endif
}
