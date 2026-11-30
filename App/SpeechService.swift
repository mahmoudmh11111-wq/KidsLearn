import AVFoundation

/// Reads words, questions and lesson text aloud for children who can't read yet.
final class SpeechService: NSObject, AVSpeechSynthesizerDelegate {
    private let synthesizer = AVSpeechSynthesizer()
    private var ids: [ObjectIdentifier: String] = [:]
    /// Called with the utterance id and whether it finished (false = interrupted).
    var onFinish: ((String, Bool) -> Void)?

    override init() {
        super.init()
        synthesizer.delegate = self
    }

    func speak(_ text: String, id: String, rate: Float, pitch: Float, language: String) {
        stop()
        let utterance = AVSpeechUtterance(string: text)
        utterance.rate = max(AVSpeechUtteranceMinimumSpeechRate, min(AVSpeechUtteranceMaximumSpeechRate, rate))
        utterance.pitchMultiplier = max(0.5, min(2.0, pitch))
        utterance.voice = Self.bestVoice(language)
        utterance.preUtteranceDelay = 0.05
        ids[ObjectIdentifier(utterance)] = id
        synthesizer.speak(utterance)
    }

    func stop() {
        if synthesizer.isSpeaking || synthesizer.isPaused {
            synthesizer.stopSpeaking(at: .immediate)
        }
    }

    /// The nicest installed voice for the language (premium > enhanced > default).
    static func bestVoice(_ language: String) -> AVSpeechSynthesisVoice? {
        let voices = AVSpeechSynthesisVoice.speechVoices().filter { $0.language == language }
        let ranked = voices.sorted { rank($0) > rank($1) }
        return ranked.first ?? AVSpeechSynthesisVoice(language: language) ?? AVSpeechSynthesisVoice(language: "en-US")
    }

    private static func rank(_ voice: AVSpeechSynthesisVoice) -> Int {
        // Skip novelty voices (Bubbles, Bells, Whisper…) that would confuse children.
        if #available(iOS 17.0, *), voice.voiceTraits.contains(.isNoveltyVoice) { return -1 }
        switch voice.quality {
        case .premium: return 3
        case .enhanced: return 2
        default: return 1
        }
    }

    static func voiceList() -> [[String: Any]] {
        AVSpeechSynthesisVoice.speechVoices()
            .filter { $0.language.hasPrefix("en") || $0.language.hasPrefix("ar") }
            .map { ["id": $0.identifier, "name": $0.name, "lang": $0.language, "quality": rank($0)] }
    }

    func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
        finish(utterance, finished: true)
    }

    func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance) {
        finish(utterance, finished: false)
    }

    private func finish(_ utterance: AVSpeechUtterance, finished: Bool) {
        guard let id = ids.removeValue(forKey: ObjectIdentifier(utterance)) else { return }
        DispatchQueue.main.async { self.onFinish?(id, finished) }
    }
}
