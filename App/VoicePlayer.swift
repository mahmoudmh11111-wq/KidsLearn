import AVFoundation

/// Plays the natural voice with iOS's own audio player: recorded clips from the app's Web/voice
/// folder, or live speech that the page makes with Kokoro and sends over in pieces (WAV data).
/// Sound from inside the web view can stay silent on some iPads, so the voice goes through here.
final class VoicePlayer: NSObject, AVAudioPlayerDelegate {
    /// Called with the id and whether it finished (false = stopped or failed).
    var onFinish: ((String, Bool) -> Void)?

    private let webRoot: URL
    private var queue: [AVAudioPlayer] = []
    private var current: AVAudioPlayer?
    private var currentID: String?
    private var allPiecesArrived = true

    init(webRoot: URL) {
        self.webRoot = webRoot
        super.init()
    }

    /// Plays a recorded clip, e.g. "voice/e/0123456789abcdef.mp3".
    func playClip(path: String, id: String) {
        stop()
        let ok = path.range(of: "^voice/[eo]/[0-9a-f]{16}\\.mp3$", options: .regularExpression) != nil
        guard ok, let player = try? AVAudioPlayer(contentsOf: webRoot.appendingPathComponent(path)) else {
            onFinish?(id, false)
            return
        }
        currentID = id
        allPiecesArrived = true
        enqueue(player)
    }

    /// Adds one piece (usually one sentence) of live speech; pieces play one after another.
    func addPiece(_ wav: Data, id: String, last: Bool) {
        if id != currentID {
            stop()
            currentID = id
        }
        if last { allPiecesArrived = true } else if current == nil && queue.isEmpty { allPiecesArrived = false }
        if let player = try? AVAudioPlayer(data: wav) {
            enqueue(player)
        } else if last && current == nil && queue.isEmpty {
            finish(true)
        }
    }

    /// No more pieces are coming for this id.
    func endPieces(id: String) {
        guard id == currentID else { return }
        allPiecesArrived = true
        if current == nil && queue.isEmpty { finish(true) }
    }

    /// Stops at once; whoever was waiting is told it was interrupted.
    func stop() {
        let id = currentID
        current?.stop()
        current = nil
        queue.removeAll()
        currentID = nil
        if let id = id { onFinish?(id, false) }
    }

    private func enqueue(_ player: AVAudioPlayer) {
        player.delegate = self
        player.prepareToPlay()
        queue.append(player)
        if current == nil { playNext() }
    }

    private func playNext() {
        guard !queue.isEmpty else {
            current = nil
            if allPiecesArrived { finish(true) }
            return
        }
        let next = queue.removeFirst()
        current = next
        if !next.play() { current = nil; playNext() }
    }

    private func finish(_ finished: Bool) {
        guard let id = currentID else { return }
        currentID = nil
        onFinish?(id, finished)
    }

    func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
        guard player === current else { return }
        current = nil
        playNext()
    }

    func audioPlayerDecodeErrorDidOccur(_ player: AVAudioPlayer, error: Error?) {
        guard player === current else { return }
        current = nil
        playNext()
    }
}
