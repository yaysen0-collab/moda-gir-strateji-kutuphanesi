// CI check (.github/workflows/ios-build.yml), macOS only:  swift ios/scripts/ses_testi.swift dist src/ambient.js
// Plays the app's rain and fire with its own code (src/ambient.js) in real WebKit, over a capacitor:// scheme
// that answers like Capacitor's WebViewAssetHandler.swift: media extensions get a plain URLResponse (no HTTP
// status), everything else an HTTP 200. Fails unless the 60-second recordings really start.
import AppKit
import WebKit

let dist = URL(fileURLWithPath: CommandLine.arguments[1])
let ambient = URL(fileURLWithPath: CommandLine.arguments[2])

let page = """
<!doctype html><meta charset="utf-8"><script type="module">
const say = text => window.webkit.messageHandlers.say.postMessage(text);
const wait = ms => new Promise(done => setTimeout(done, ms));
try {
  const old = await fetch("audio/ates.wav"); // the same bytes under the old name, for the log only
  say(`eski ad (.wav): status ${old.status}, ok ${old.ok}, ${(await old.arrayBuffer()).byteLength} bayt`);
  const started = [];
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...args) {
    const data = this.buffer.getChannelData(0);
    let peak = 0;
    for (let i = 0; i < data.length; i += 7) peak = Math.max(peak, Math.abs(data[i]));
    started.push({ seconds: this.buffer.duration, channels: this.buffer.numberOfChannels, peak });
    return start.apply(this, args);
  };
  const { startAmbient, stopAmbient, AMBIENT_SOUNDS } = await import("./ambient.js");
  let good = AMBIENT_SOUNDS.length === 2;
  for (const sound of AMBIENT_SOUNDS) {
    started.length = 0;
    let failed = false;
    startAmbient("test", sound, () => { failed = true; });
    for (let i = 0; i < 200 && !started.length && !failed; i++) await wait(100);
    const s = started[0];
    const ok = !failed && s?.seconds > 59 && s.channels === 2 && s.peak > 0.2;
    good &&= ok;
    say(`${ok ? "ÇALDI" : "ÇALMADI"} ${sound}: ${s ? `${s.seconds.toFixed(1)} s, ${s.channels} kanal, tepe ${s.peak.toFixed(2)}` : "kayıt yüklenmedi"}`);
    stopAmbient();
    await wait(500);
  }
  say(good ? "SONUC:ok" : "SONUC:hata");
} catch (error) { say("hata: " + error); say("SONUC:hata"); }
</script>
"""

final class Files: NSObject, WKURLSchemeHandler {
    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        let url = task.request.url!
        let data: Data?
        let type: String
        switch url.path {
        case "/", "/index.html": (data, type) = (page.data(using: .utf8), "text/html")
        case "/ambient.js": (data, type) = (try? Data(contentsOf: ambient), "text/javascript")
        case "/audio/ates.wav": (data, type) = (try? Data(contentsOf: dist.appendingPathComponent("audio/ates.bin")), "audio/wav")
        default: (data, type) = (try? Data(contentsOf: dist.appendingPathComponent(url.path)), "application/octet-stream")
        }
        guard let data else { task.didFailWithError(URLError(.fileDoesNotExist)); return }
        let media = ["m4v", "mov", "mp4", "aac", "ac3", "aiff", "au", "flac", "m4a", "mp3", "wav"].contains(url.pathExtension)
        if media {
            task.didReceive(URLResponse(url: url, mimeType: type, expectedContentLength: data.count, textEncodingName: nil))
        } else {
            task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: nil, headerFields: ["Content-Type": type, "Cache-Control": "no-cache"])!)
        }
        task.didReceive(data)
        task.didFinish()
    }
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

final class Log: NSObject, WKScriptMessageHandler {
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        let text = "\(message.body)"
        print(text)
        if text.hasPrefix("SONUC:") { exit(text == "SONUC:ok" ? 0 : 1) }
    }
}

setvbuf(stdout, nil, _IONBF, 0)
let app = NSApplication.shared
app.setActivationPolicy(.prohibited)
let config = WKWebViewConfiguration()
config.mediaTypesRequiringUserActionForPlayback = []
config.setURLSchemeHandler(Files(), forURLScheme: "capacitor")
config.userContentController.add(Log(), name: "say")
let view = WKWebView(frame: NSRect(x: 0, y: 0, width: 390, height: 800), configuration: config)
view.load(URLRequest(url: URL(string: "capacitor://localhost/index.html")!))
DispatchQueue.main.asyncAfter(deadline: .now() + 90) { print("Zaman aşımı"); exit(1) }
app.run()
