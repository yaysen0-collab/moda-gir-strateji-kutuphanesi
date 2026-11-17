import Capacitor
import Foundation
import UIKit

/// iOS has no public API to switch Focus / Do Not Disturb on. Instead the app offers:
/// 1. A Shortcuts hand-off: runs the user's "Moda Gir Odak" shortcut (which can set a Focus)
///    via x-callback-url and comes back to the app afterwards.
/// 2. A Focus filter (iOS 16+): when the user turns a Focus on, Moda Gir starts a session.
/// Mirrors src/focus-mode.js.
@objc(FocusModePlugin)
public class FocusModePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "FocusModePlugin"
    public let jsName = "FocusMode"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getStatus", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "runShortcut", returnType: CAPPluginReturnPromise),
    ]

    @objc func getStatus(_ call: CAPPluginCall) {
        var result: [String: Any] = ["platform": "ios", "dnd": false, "shortcuts": true, "focusFilter": false]
        if #available(iOS 16.0, *) {
            result["focusFilter"] = true
            result["filter"] = FocusFilterState.load().json
        }
        call.resolve(result)
    }

    /// Options: name (shortcut name), input (text passed to the shortcut), returnUrl (opened afterwards).
    @objc func runShortcut(_ call: CAPPluginCall) {
        guard let name = call.getString("name"), !name.isEmpty else {
            call.reject("Kestirme adı eksik.")
            return
        }
        var query = [("name", name)]
        if let input = call.getString("input") {
            query += [("input", "text"), ("text", input)]
        }
        if let back = call.getString("returnUrl") {
            query += [("x-success", back), ("x-cancel", back), ("x-error", back)]
        }
        let encoded = query.map { "\($0.0)=\(Self.encode($0.1))" }.joined(separator: "&")
        guard let url = URL(string: "shortcuts://x-callback-url/run-shortcut?\(encoded)") else {
            call.reject("Kestirme adresi oluşturulamadı.")
            return
        }
        DispatchQueue.main.async {
            UIApplication.shared.open(url) { opened in
                if opened { call.resolve() } else { call.reject("Kestirmeler uygulaması açılamadı.", "UNAVAILABLE") }
            }
        }
    }

    /// Strict percent-encoding so nested URLs (x-success) survive as a single query value.
    private static func encode(_ value: String) -> String {
        var allowed = CharacterSet.alphanumerics
        allowed.insert(charactersIn: "-._~")
        return value.addingPercentEncoding(withAllowedCharacters: allowed) ?? value
    }
}

/// What the Focus filter last reported. Written by ModaGirFocusFilter, read by the plugin.
struct FocusFilterState {
    static let key = "modagir.focusFilter"

    var autoStart = false
    var minutes = 25
    var changedAt: Double = 0  // milliseconds since 1970, like JavaScript's Date.now()

    static func load() -> FocusFilterState {
        let stored = UserDefaults.standard.dictionary(forKey: key) ?? [:]
        return FocusFilterState(
            autoStart: stored["autoStart"] as? Bool ?? false,
            minutes: stored["minutes"] as? Int ?? 25,
            changedAt: stored["changedAt"] as? Double ?? 0
        )
    }

    func save() {
        UserDefaults.standard.set(json, forKey: Self.key)
    }

    var json: [String: Any] {
        ["autoStart": autoStart, "minutes": minutes, "changedAt": changedAt]
    }
}
