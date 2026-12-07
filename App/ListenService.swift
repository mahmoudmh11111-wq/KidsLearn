import AVFoundation
import Speech

/// Listens to the child through the microphone and turns speech into text on the iPad itself
/// (on-device recognition only — nothing is sent anywhere or saved). Used by "Talk to Ollie".
final class ListenService {
    /// Events for the page: listenLevel (loudness 0…1), listenPartial / listenResult (text so far / final).
    var onEvent: ((String, [String: Any]) -> Void)?

    private let engine = AVAudioEngine()
    private var recognizer: SFSpeechRecognizer?
    private var request: SFSpeechAudioBufferRecognitionRequest?
    private var task: SFSpeechRecognitionTask?
    private var silenceTimer: Timer?
    private var maxTimer: Timer?
    private var currentID: String?
    private var lastText = ""
    private var lastLevel = Date.distantPast

    /// Asks for speech and microphone permission (only the first time) and checks that offline
    /// recognition is possible. Calls back on the main thread with nil, or a reason it cannot listen.
    func prepare(locale: String, _ done: @escaping (String?) -> Void) {
        SFSpeechRecognizer.requestAuthorization { status in
            DispatchQueue.main.async {
                guard status == .authorized else { return done("speech-permission") }
                AVAudioSession.sharedInstance().requestRecordPermission { granted in
                    DispatchQueue.main.async {
                        guard granted else { return done("mic-permission") }
                        let wanted = SFSpeechRecognizer(locale: Locale(identifier: locale))
                        let fallback = SFSpeechRecognizer(locale: Locale(identifier: "en-US"))
                        guard let r = [wanted, fallback].compactMap({ $0 }).first(where: { $0.supportsOnDeviceRecognition }) else {
                            return done("not-offline")
                        }
                        self.recognizer = r
                        done(nil)
                    }
                }
            }
        }
    }

    /// Starts listening. Stops by itself after a pause in speech, or after 12 seconds.
    func start(id: String, hints: [String]) throws {
        stop()
        guard let recognizer = recognizer, recognizer.isAvailable else { throw NSError(domain: "Listen", code: 1, userInfo: [NSLocalizedDescriptionKey: "not-available"]) }
        let session = AVAudioSession.sharedInstance()
        try session.setCategory(.playAndRecord, mode: .measurement, options: [.defaultToSpeaker, .duckOthers, .allowBluetooth])
        try session.setActive(true)

        let req = SFSpeechAudioBufferRecognitionRequest()
        req.shouldReportPartialResults = true
        req.requiresOnDeviceRecognition = true
        req.contextualStrings = Array(hints.prefix(100))
        request = req
        currentID = id
        lastText = ""

        let input = engine.inputNode
        let format = input.outputFormat(forBus: 0)
        input.removeTap(onBus: 0)
        input.installTap(onBus: 0, bufferSize: 1024, format: format) { [weak self] buffer, _ in
            guard let self = self else { return }
            self.request?.append(buffer)
            // Loudness, so Ollie can show he hears the child.
            if let data = buffer.floatChannelData?[0], buffer.frameLength > 0 {
                var sum: Float = 0
                for i in 0..<Int(buffer.frameLength) { sum += data[i] * data[i] }
                let rms = sqrt(sum / Float(buffer.frameLength))
                let level = min(1, max(0, (20 * log10(max(rms, 1e-6)) + 50) / 40))
                let now = Date()
                if now.timeIntervalSince(self.lastLevel) > 0.08 {
                    self.lastLevel = now
                    DispatchQueue.main.async { self.onEvent?("listenLevel", ["id": id, "level": level]) }
                }
            }
        }
        engine.prepare()
        try engine.start()

        task = recognizer.recognitionTask(with: req) { [weak self] result, error in
            DispatchQueue.main.async {
                guard let self = self, self.currentID == id else { return }
                if let result = result {
                    self.lastText = result.bestTranscription.formattedString
                    self.onEvent?("listenPartial", ["id": id, "text": self.lastText])
                    self.waitForSilence(1.3)
                    if result.isFinal { self.finish() }
                } else if error != nil {
                    self.finish()
                }
            }
        }
        waitForSilence(6) // nothing said at all
        maxTimer = Timer.scheduledTimer(withTimeInterval: 12, repeats: false) { [weak self] _ in self?.finish() }
    }

    private func waitForSilence(_ seconds: TimeInterval) {
        silenceTimer?.invalidate()
        silenceTimer = Timer.scheduledTimer(withTimeInterval: seconds, repeats: false) { [weak self] _ in self?.finish() }
    }

    /// Ends listening and reports what was heard.
    func finish() {
        guard let id = currentID else { return }
        let text = lastText
        stop()
        onEvent?("listenResult", ["id": id, "text": text])
    }

    /// Stops the microphone without reporting anything, and gives the speaker back to the voice.
    func stop() {
        silenceTimer?.invalidate(); silenceTimer = nil
        maxTimer?.invalidate(); maxTimer = nil
        if engine.isRunning { engine.stop() }
        engine.inputNode.removeTap(onBus: 0)
        request?.endAudio()
        task?.cancel()
        task = nil
        request = nil
        let wasListening = currentID != nil
        currentID = nil
        if wasListening {
            try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .spokenAudio, options: [.duckOthers])
            try? AVAudioSession.sharedInstance().setActive(true)
        }
    }
}
