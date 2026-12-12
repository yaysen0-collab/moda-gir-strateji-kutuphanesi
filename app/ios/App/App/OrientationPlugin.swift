import Capacitor
import UIKit

/// The iPhone app is portrait; only the "Acil Durum" lock screen may be turned sideways.
/// The JavaScript side is src/orientation.js. iPads keep rotating freely and ignore this.
@objc(OrientationPlugin)
public class OrientationPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "OrientationPlugin"
    public let jsName = "ModaGirOrientation"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "setMode", returnType: CAPPluginReturnPromise),
    ]

    /// What an iPhone may show now. Read by MainViewController and AppDelegate; main thread only.
    static var phoneMask: UIInterfaceOrientationMask = .portrait

    /// Options: mode ("free" follows the phone, "landscape" turns the screen now, anything else is portrait).
    /// "landscape" also works while the iPhone's rotation lock is on (iOS 16 and later).
    @objc func setMode(_ call: CAPPluginCall) {
        let mode = call.getString("mode") ?? "portrait"
        DispatchQueue.main.async { [weak self] in
            guard UIDevice.current.userInterfaceIdiom == .phone, let controller = self?.bridge?.viewController else {
                call.resolve()
                return
            }
            let mask: UIInterfaceOrientationMask
            switch mode {
            case "free": mask = .allButUpsideDown
            case "landscape": mask = .landscape
            default: mask = .portrait
            }
            Self.phoneMask = mask
            if #available(iOS 16.0, *) {
                controller.setNeedsUpdateOfSupportedInterfaceOrientations()
                if mode != "free", let scene = controller.view.window?.windowScene {
                    scene.requestGeometryUpdate(.iOS(interfaceOrientations: mask)) { error in
                        CAPLog.print("Orientation: \(error.localizedDescription)")
                    }
                }
            } else {
                UIViewController.attemptRotationToDeviceOrientation()
            }
            call.resolve()
        }
    }
}
