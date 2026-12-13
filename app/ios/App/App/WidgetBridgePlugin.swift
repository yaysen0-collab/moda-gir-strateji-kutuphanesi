import Capacitor
import Foundation
import WidgetKit

/// Shares what the home screen widget shows (ModaGirWidget extension) through the App Group:
/// the running session's end time (or its start, when it counts up), a paused session's seconds left and the app's language.
/// After each change WidgetKit is asked to redraw. The JavaScript side is src/widget.js.
@objc(WidgetBridgePlugin)
public class WidgetBridgePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "WidgetBridgePlugin"
    public let jsName = "ModaGirWidget"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise),
    ]

    static let appGroup = "group.com.modagir.app"

    /// Options: startedAt (Unix seconds, 0 = no counting-up session), endsAt (Unix seconds, 0 = none), pausedSeconds (0 = not paused), lang ("tr" | "en" | "es").
    @objc func update(_ call: CAPPluginCall) {
        guard let defaults = UserDefaults(suiteName: Self.appGroup) else {
            call.reject("App Group is not available.")
            return
        }
        let asked = call.getString("lang") ?? ""
        let lang = ["tr", "en", "es"].contains(asked) ? asked : "tr"
        defaults.set(max(0, call.getDouble("startedAt") ?? 0), forKey: "sessionStartedAt")
        defaults.set(max(0, call.getDouble("endsAt") ?? 0), forKey: "sessionEndsAt")
        defaults.set(max(0, call.getInt("pausedSeconds") ?? 0), forKey: "sessionPausedSeconds")
        defaults.set(lang, forKey: "lang")
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }
}
