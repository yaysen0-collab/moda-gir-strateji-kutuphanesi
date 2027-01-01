import Capacitor
import UIKit

/// Capacitor's bridge view controller plus Moda Gir's own native plugins.
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(FocusModePlugin())
        bridge?.registerPluginInstance(WidgetBridgePlugin())
        bridge?.registerPluginInstance(OrientationPlugin())
        bridge?.registerPluginInstance(ReaderPlugin())
    }

    /// iPhone: portrait, except on the "Acil Durum" lock screen (OrientationPlugin). iPad: as in Info.plist.
    override open var supportedInterfaceOrientations: UIInterfaceOrientationMask {
        UIDevice.current.userInterfaceIdiom == .phone ? OrientationPlugin.phoneMask : super.supportedInterfaceOrientations
    }
}
