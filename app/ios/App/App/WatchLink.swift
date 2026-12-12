import Capacitor
import Foundation
import UserNotifications
import WatchConnectivity
import WidgetKit

/// The iPhone's side of the Apple Watch app (ModaGirWatch). Connected at launch (AppDelegate), because the watch
/// can wake the app in the background, before its web view is ready. What arrives is kept until the JavaScript side
/// (src/watch.js) takes it; the timer's notification and the widget are put right here at once.
final class WatchLink: NSObject, WCSessionDelegate {
    static let shared = WatchLink()
    private static let inbox = "watchInbox"
    private static let focusNotification = "1001" // FOCUS_NOTIFICATION in src/device.js

    var onNews: (() -> Void)?
    private var latest: [String: Any]? // the phone's own state, sent again once the link is up

    func activate() {
        guard WCSession.isSupported() else { return }
        WCSession.default.delegate = self
        WCSession.default.activate()
    }

    func send(_ state: [String: Any]) {
        latest = state
        guard WCSession.isSupported() else { return }
        let link = WCSession.default
        guard link.activationState == .activated, link.isPaired, link.isWatchAppInstalled else { return }
        try? link.updateApplicationContext(state)
        if link.isReachable { link.sendMessage(state, replyHandler: nil, errorHandler: nil) }
    }

    /// Everything the watch has said since the last call, oldest first.
    func take() -> [[String: Any]] {
        let news = UserDefaults.standard.array(forKey: Self.inbox) as? [[String: Any]] ?? []
        UserDefaults.standard.removeObject(forKey: Self.inbox)
        return news
    }

    private func receive(_ news: [String: Any]) {
        guard news["by"] as? String == "watch" else { return }
        DispatchQueue.main.async { [self] in
            // The same news can come two or three ways (context, queue, message).
            var waiting = UserDefaults.standard.array(forKey: Self.inbox) as? [[String: Any]] ?? []
            let at = (news["at"] as? NSNumber)?.doubleValue ?? 0
            if !waiting.contains(where: { ($0["at"] as? NSNumber)?.doubleValue == at }) { waiting.append(news) }
            UserDefaults.standard.set(Array(waiting.suffix(60)), forKey: Self.inbox)
            // Queued news may be old: only the newest may touch the notification and the widget.
            let newest = max(UserDefaults.standard.double(forKey: "watchNewest"), (latest?["at"] as? Double) ?? 0)
            if at > newest {
                UserDefaults.standard.set(at, forKey: "watchNewest")
                UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: [Self.focusNotification])
                updateWidget(news)
            }
            onNews?()
        }
    }

    private func updateWidget(_ news: [String: Any]) {
        guard let defaults = UserDefaults(suiteName: WidgetBridgePlugin.appGroup) else { return }
        func number(_ key: String) -> Double { (news[key] as? NSNumber)?.doubleValue ?? 0 }
        let running = number("running") != 0, open = number("open") != 0
        let paused = number("pausedMs")
        defaults.set(running && open ? number("startedAt") / 1000 : 0, forKey: "sessionStartedAt")
        defaults.set(running && !open && paused < 0 ? number("endAt") / 1000 : 0, forKey: "sessionEndsAt")
        defaults.set(running && paused > 0 ? Int((paused / 1000).rounded(.up)) : 0, forKey: "sessionPausedSeconds")
        WidgetCenter.shared.reloadAllTimelines()
    }

    private func sendAgain() {
        DispatchQueue.main.async { [self] in if let latest { send(latest) } }
    }

    func session(_ link: WCSession, activationDidCompleteWith state: WCSessionActivationState, error: Error?) { sendAgain() }
    func sessionDidBecomeInactive(_ link: WCSession) {}
    func sessionDidDeactivate(_ link: WCSession) { link.activate() } // another watch was put on
    func sessionWatchStateDidChange(_ link: WCSession) { sendAgain() }
    func session(_ link: WCSession, didReceiveApplicationContext context: [String: Any]) { receive(context) }
    func session(_ link: WCSession, didReceiveUserInfo info: [String: Any] = [:]) { receive(info) }
    func session(_ link: WCSession, didReceiveMessage message: [String: Any]) { receive(message) }
}

/// JavaScript: `sync(state)` tells the watch what the timer does; `take()` returns the watch's news; "news" says there is some.
@objc(WatchPlugin)
public class WatchPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "WatchPlugin"
    public let jsName = "ModaGirWatch"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "sync", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "take", returnType: CAPPluginReturnPromise),
    ]

    override public func load() {
        WatchLink.shared.onNews = { [weak self] in self?.notifyListeners("news", data: [:]) }
    }

    @objc func sync(_ call: CAPPluginCall) {
        let state: [String: Any] = [
            "by": "phone",
            "at": call.getDouble("at") ?? 0,
            "running": call.getBool("running") ?? false,
            "open": call.getBool("open") ?? false,
            "minutes": call.getInt("minutes") ?? 0,
            "startedAt": call.getDouble("startedAt") ?? 0,
            "ended": call.getDouble("ended") ?? 0,
            "endAt": call.getDouble("endAt") ?? 0,
            "pausedMs": call.getDouble("pausedMs") ?? -1,
            "lang": call.getString("lang") ?? "tr",
        ]
        DispatchQueue.main.async {
            WatchLink.shared.send(state)
            call.resolve()
        }
    }

    @objc func take(_ call: CAPPluginCall) {
        DispatchQueue.main.async { call.resolve(["news": WatchLink.shared.take()]) }
    }
}
