import SwiftUI
import WatchKit

/// Trial builds: what the app did since it was opened, kept on the watch. If the last opening never reached
/// "3 sn" the next one starts in safe mode (no saved session, no iPhone link) and shows these steps.
/// If even that screen doesn't come, the app's code never ran: the system did not start it.
enum Trail {
    private static let defaults = UserDefaults.standard
    private static let born = Date()
    private(set) static var previous = ""
    private(set) static var safe = false

    static func begin() {
        previous = defaults.string(forKey: "trail") ?? ""
        safe = defaults.bool(forKey: "opening")
        defaults.set("", forKey: "trail")
        defaults.set(true, forKey: "opening")
        mark("kod")
    }

    static func mark(_ step: String) {
        let line = String(format: "%.1f ", Date().timeIntervalSince(born)) + step
        let lines = (defaults.string(forKey: "trail") ?? "").split(separator: "\n").suffix(30).map(String.init) + [line]
        defaults.set(lines.joined(separator: "\n"), forKey: "trail")
        defaults.synchronize() // must be on disk if the app dies right after
    }

    static func opened() {
        mark("3 sn")
        defaults.set(false, forKey: "opening")
    }
}

struct SafeView: View {
    let open: () -> Void

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 8) {
                Text("Deneme").font(.headline)
                Text(Trail.previous).font(.system(size: 13, design: .monospaced))
                Button("Normal a\u{00E7}", action: open)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}

/// watchOS wakes the app in the background for news from the iPhone; a task never marked as done leaves it hanging.
final class WatchDelegate: NSObject, WKExtensionDelegate {
    func handle(_ backgroundTasks: Set<WKRefreshBackgroundTask>) {
        Trail.mark("arka plan")
        for task in backgroundTasks {
            if task is WKWatchConnectivityRefreshBackgroundTask {
                FocusStore.shared.connect()
                DispatchQueue.main.asyncAfter(deadline: .now() + 2) { task.setTaskCompletedWithSnapshot(false) }
            } else if let snapshot = task as? WKSnapshotRefreshBackgroundTask {
                snapshot.setTaskCompleted(restoredDefaultState: true, estimatedSnapshotExpiration: .distantFuture, userInfo: nil)
            } else {
                task.setTaskCompletedWithSnapshot(false)
            }
        }
    }
}
