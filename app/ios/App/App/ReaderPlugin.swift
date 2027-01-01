import AVFoundation
import Capacitor
import MediaPlayer
import UIKit

/// Reads a story aloud with the phone's own voice; nothing is sent anywhere. It keeps reading with the screen
/// locked (UIBackgroundModes: audio) and can be paused from the Lock Screen or the headphones.
/// The JavaScript side is src/read-aloud.js. Everything here runs on the main thread.
@objc(ReaderPlugin)
public class ReaderPlugin: CAPPlugin, CAPBridgedPlugin, AVSpeechSynthesizerDelegate {
    public let identifier = "ReaderPlugin"
    public let jsName = "ModaGirReader"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pause", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "resume", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
    ]

    private let synthesizer = AVSpeechSynthesizer()
    private var parts: [String] = []
    private var queue: [AVSpeechUtterance] = [] // one per part still to be read
    private var first = 0 // the part queue[0] belongs to
    private var part = 0
    private var state = "off" // "playing" | "paused" | "off"
    private var voice: AVSpeechSynthesisVoice?
    private var title = ""
    private var artist = ""
    private var commands: [(MPRemoteCommand, Any)] = []

    override public func load() {
        synthesizer.delegate = self
        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(interrupted(_:)), name: AVAudioSession.interruptionNotification, object: nil)
        center.addObserver(self, selector: #selector(routeChanged(_:)), name: AVAudioSession.routeChangeNotification, object: nil)
    }

    /// Options: parts (the paragraphs, in order), language ("tr-TR"), title, artist.
    @objc func start(_ call: CAPPluginCall) {
        let texts = (call.getArray("parts") ?? []).compactMap { $0 as? String }
        let language = call.getString("language") ?? "en-US"
        let title = call.getString("title") ?? ""
        let artist = call.getString("artist") ?? ""
        DispatchQueue.main.async { [weak self] in
            guard let self else { return }
            guard !texts.isEmpty, let voice = Self.bestVoice(language) else {
                call.reject("No voice for \(language)")
                return
            }
            do {
                // Without .mixWithOthers: a story over the user's music would be unintelligible.
                let session = AVAudioSession.sharedInstance()
                try session.setCategory(.playback, mode: .spokenAudio, options: [])
                try session.setActive(true)
            } catch {
                self.releaseSession()
                call.reject(error.localizedDescription)
                return
            }
            self.parts = texts
            self.voice = voice
            self.title = title
            self.artist = artist
            self.addCommands()
            self.speak(from: 0)
            call.resolve()
        }
    }

    @objc func pause(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in self?.pauseReading(); call.resolve() }
    }

    @objc func resume(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in self?.resumeReading(); call.resolve() }
    }

    @objc func stop(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in self?.finish(); call.resolve() }
    }

    /// The web view may miss events while the phone is locked; it asks when it comes back.
    @objc func status(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            call.resolve(["state": self?.state ?? "off", "part": self?.part ?? 0])
        }
    }

    // MARK: - Reading

    /// The best voice installed for the language: a downloaded enhanced or premium one, else the system's default.
    private static func bestVoice(_ language: String) -> AVSpeechSynthesisVoice? {
        let better = AVSpeechSynthesisVoice.speechVoices()
            .filter { $0.language == language && $0.quality.rawValue > AVSpeechSynthesisVoiceQuality.default.rawValue }
            .max { $0.quality.rawValue < $1.quality.rawValue }
        return better ?? AVSpeechSynthesisVoice(language: language)
    }

    private func speak(from index: Int) {
        queue = [] // answers about the old queue are ignored from here on
        synthesizer.stopSpeaking(at: .immediate)
        first = index
        part = index
        queue = parts[index...].map { text in
            let utterance = AVSpeechUtterance(string: text)
            utterance.voice = voice
            utterance.postUtteranceDelay = 0.35
            return utterance
        }
        queue.forEach { synthesizer.speak($0) }
        set("playing")
    }

    private func pauseReading() {
        guard state == "playing" else { return }
        synthesizer.pauseSpeaking(at: .word)
        set("paused")
    }

    private func resumeReading() {
        guard state == "paused" else { return }
        try? AVAudioSession.sharedInstance().setActive(true)
        // After a phone call the synthesizer may have dropped its queue: begin the paragraph again.
        if synthesizer.isPaused && synthesizer.continueSpeaking() { set("playing") } else { speak(from: part) }
    }

    private func finish() {
        guard state != "off" else { return }
        queue = []
        synthesizer.stopSpeaking(at: .immediate)
        commands.forEach { command, target in command.removeTarget(target) }
        commands = []
        MPNowPlayingInfoCenter.default().nowPlayingInfo = nil
        releaseSession()
        set("off")
    }

    /// Back to the app's usual session (AppDelegate.swift); the user's own music may go on.
    private func releaseSession() {
        let session = AVAudioSession.sharedInstance()
        try? session.setActive(false, options: [.notifyOthersOnDeactivation])
        try? session.setCategory(.playback, mode: .default, options: [.mixWithOthers])
    }

    private func set(_ next: String) {
        state = next
        if next != "off" {
            MPNowPlayingInfoCenter.default().nowPlayingInfo = [
                MPMediaItemPropertyTitle: title,
                MPMediaItemPropertyArtist: artist,
                MPNowPlayingInfoPropertyPlaybackRate: next == "playing" ? 1.0 : 0.0,
            ]
        }
        notifyListeners("reader", data: ["state": state, "part": part])
    }

    private func addCommands() {
        guard commands.isEmpty else { return }
        let center = MPRemoteCommandCenter.shared()
        let add = { (command: MPRemoteCommand, action: @escaping () -> Void) in
            let target = command.addTarget { _ in
                DispatchQueue.main.async(execute: action)
                return .success
            }
            self.commands.append((command, target))
        }
        add(center.playCommand) { [weak self] in self?.resumeReading() }
        add(center.pauseCommand) { [weak self] in self?.pauseReading() }
        add(center.togglePlayPauseCommand) { [weak self] in
            if self?.state == "playing" { self?.pauseReading() } else { self?.resumeReading() }
        }
    }

    // MARK: - Answers from iOS

    public func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didStart utterance: AVSpeechUtterance) {
        DispatchQueue.main.async { [weak self] in
            guard let self, let index = self.queue.firstIndex(where: { $0 === utterance }) else { return }
            self.part = self.first + index
            self.notifyListeners("reader", data: ["state": self.state, "part": self.part])
        }
    }

    public func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
        DispatchQueue.main.async { [weak self] in
            guard let self, let last = self.queue.last, last === utterance else { return }
            self.finish()
        }
    }

    /// A phone call or another app's sound: wait, and let the user decide when to go on.
    @objc private func interrupted(_ note: Notification) {
        guard let raw = note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,
              AVAudioSession.InterruptionType(rawValue: raw) == .began else { return }
        DispatchQueue.main.async { [weak self] in self?.pauseReading() }
    }

    /// Headphones pulled out: never go on aloud through the speaker.
    @objc private func routeChanged(_ note: Notification) {
        guard let raw = note.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt,
              AVAudioSession.RouteChangeReason(rawValue: raw) == .oldDeviceUnavailable else { return }
        DispatchQueue.main.async { [weak self] in self?.pauseReading() }
    }
}
