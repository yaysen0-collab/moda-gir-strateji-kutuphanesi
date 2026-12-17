// CI check (.github/workflows/ios-build.yml), macOS only:  swift ios/scripts/sound_test.swift dist src/ambient.js
// Plays the app's rain and fire with its own code (src/ambient.js) in real WebKit, over a capacitor:// scheme
// that answers like Capacitor's WebViewAssetHandler.swift: media extensions get a plain URLResponse (no HTTP
// status), everything else an HTTP 200. Fails unless the 60-second recordings really start.
import AppKit
import WebKit

let dist = URL(fileURLWithPath: CommandLine.arguments[1]).standardizedFileURL
let ambient = URL(fileURLWithPath: CommandLine.arguments[2])

let page = """
<!doctype html><meta charset="utf-8"><script type="module">
const say = text => window.webkit.messageHandlers.say.postMessage(text);
const wait = ms => new Promise(done => setTimeout(done, ms));
try {
  const wav = await fetch("audio/fire.wav"); // the same bytes served as .wav (audio/wav), for the log only
  say(`as .wav: status ${wav.status}, ok ${wav.ok}, ${(await wav.arrayBuffer()).byteLength} bytes`);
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
    say(`${ok ? "PLAYED" : "NOT PLAYED"} ${sound}: ${s ? `${s.seconds.toFixed(1)} s, ${s.channels} channels, peak ${s.peak.toFixed(2)}` : "recording not loaded"}`);
    stopAmbient();
    await wait(500);
  }
  // The cassette's music (src/tape-music.js): fetched and decoded the same way.
  for (const n of [1, 2, 3]) {
    const response = await fetch(`audio/tape-${n}.bin`);
    const buffer = await new OfflineAudioContext(2, 1, 44100).decodeAudioData(await response.arrayBuffer());
    const ok = buffer.duration > 100 && buffer.numberOfChannels === 2;
    good &&= ok;
    say(`${ok ? "music decoded" : "music NOT decoded"} tape-${n}: ${buffer.duration.toFixed(1)} s`);
  }
  // The silent videos behind the sounds (src/scenes.js), served in ranges like Capacitor does. Only reported:
  // this page is never on a screen, where WebKit may hold a video back.
  for (const name of ["fire", "rain"]) {
    const video = document.createElement("video");
    Object.assign(video, { muted: true, loop: true, playsInline: true, src: `video/${name}.mp4` });
    document.body.append(video);
    const result = await Promise.race([video.play().then(() => "playing", error => "did not play: " + error), wait(6000).then(() => "did not start")]);
    await wait(700);
    say(`video ${name}: ${result}, ${video.videoWidth}x${video.videoHeight}, ${video.duration} s, at ${video.currentTime.toFixed(2)}, error ${video.error?.message ?? "none"}`);
    video.remove();
  }
  say(good ? "RESULT:ok" : "RESULT:error");
} catch (error) { say("error: " + error); say("RESULT:error"); }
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
        case "/audio/fire.wav": (data, type) = (try? Data(contentsOf: dist.appendingPathComponent("audio/fire.bin")), "audio/wav")
        case let path where path.hasPrefix("/video/"):
            let file = dist.deletingLastPathComponent().appendingPathComponent("assets/scenes/" + url.lastPathComponent)
            guard let all = try? Data(contentsOf: file) else { task.didFailWithError(URLError(.fileDoesNotExist)); return }
            let range = task.request.value(forHTTPHeaderField: "Range")?.components(separatedBy: "=").last?.components(separatedBy: "-") ?? []
            let from = range.first.flatMap { Int($0) } ?? 0
            let to = min(range.count > 1 ? Int(range[1]) ?? all.count - 1 : all.count - 1, all.count - 1)
            let part = all.subdata(in: from..<(to + 1))
            task.didReceive(HTTPURLResponse(url: url, statusCode: 206, httpVersion: nil, headerFields: [
                "Content-Type": "video/mp4", "Accept-Ranges": "bytes", "Content-Range": "bytes \(from)-\(to)/\(all.count)", "Content-Length": "\(part.count)",
            ])!)
            task.didReceive(part)
            task.didFinish()
            return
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

var played = 0 // sounds heard so far

final class Log: NSObject, WKScriptMessageHandler {
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        let text = "\(message.body)"
        print(text)
        if text.hasPrefix("PLAYED") { played += 1 }
        if text.hasPrefix("RESULT:") { exit(text == "RESULT:ok" ? 0 : 1) }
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
// macOS may put a page nobody looks at to sleep; by then both sounds may already have played, which is the check.
let awake = ProcessInfo.processInfo.beginActivity(options: [.userInitiated, .latencyCritical], reason: "sound test")
DispatchQueue.main.asyncAfter(deadline: .now() + 90) {
    print("Timed out: \(played) / 2 sounds played")
    exit(played == 2 ? 0 : 1)
}
app.run()
