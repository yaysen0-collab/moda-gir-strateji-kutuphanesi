import Capacitor

/// Capacitor's bridge view controller plus Moda Gir's own native plugins.
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(FocusModePlugin())
        bridge?.registerPluginInstance(WidgetBridgePlugin())
    }
}
