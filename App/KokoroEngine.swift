import Foundation
import OnnxRuntimeBindings

/// The natural voice model (Kokoro-82M, Apache-2.0) run natively with ONNX Runtime on several
/// processor cores — much faster than inside the web view. The page turns text into the model's
/// sound ids (phonemes); this turns ids into speech and hands each sentence to VoicePlayer.
final class KokoroEngine {
    enum Failure: LocalizedError {
        case notLoaded, noAudio, missingVoice(String)
        var errorDescription: String? {
            switch self {
            case .notLoaded: return "Voice model not loaded"
            case .noAudio: return "The voice model gave no sound"
            case .missingVoice(let v): return "Missing voice \(v)"
            }
        }
    }

    private let root: URL
    private let work = DispatchQueue(label: "KidsLearn.kokoro", qos: .userInitiated)
    private var env: ORTEnv?
    private var session: ORTSession?
    private var voices: [String: [Float]] = [:]
    private let lock = NSLock()
    private var generation = 0

    init(webRoot: URL) { root = webRoot }

    /// Loads the model (once) and does a short warm-up run. Calls back on the main thread with seconds taken.
    func load(_ done: @escaping (Result<Double, Error>) -> Void) {
        work.async {
            let start = Date()
            do {
                if self.session == nil {
                    let env = try ORTEnv(loggingLevel: .warning)
                    let options = try ORTSessionOptions()
                    let cores = max(1, min(4, ProcessInfo.processInfo.activeProcessorCount - 1))
                    try options.setIntraOpNumThreads(Int32(cores))
                    try options.setGraphOptimizationLevel(.all)
                    let path = self.root.appendingPathComponent("tts/model.onnx").path
                    self.session = try ORTSession(env: env, modelPath: path, sessionOptions: options)
                    self.env = env
                    _ = try self.synth([50, 83, 156, 4], voice: "bf_emma", speed: 1) // warm-up
                }
                let seconds = Date().timeIntervalSince(start)
                DispatchQueue.main.async { done(.success(seconds)) }
            } catch {
                DispatchQueue.main.async { done(.failure(error)) }
            }
        }
    }

    var isLoaded: Bool { session != nil }

    /// Stops any speech still being made.
    func cancel() {
        lock.lock(); generation += 1; lock.unlock()
    }

    /// Makes each sentence in turn and passes it to `onPiece` (main thread) as WAV data.
    /// `pitch` above 1 plays faster and higher (Ollie). Calls `onFail` if nothing could be made.
    func speak(sentences: [[Int64]], voice: String, speed: Float, pitch: Double,
               onPiece: @escaping (Data, Bool) -> Void, onFail: @escaping (String) -> Void) {
        lock.lock(); generation += 1; let mine = generation; lock.unlock()
        let current = { () -> Bool in self.lock.lock(); defer { self.lock.unlock() }; return self.generation == mine }
        work.async {
            var made = 0
            for (i, ids) in sentences.enumerated() {
                guard current() else { return }
                do {
                    let pcm = try self.synth(ids, voice: voice, speed: speed)
                    let wav = Self.wav(pcm, sampleRate: Int(24000 * pitch))
                    made += 1
                    let last = i == sentences.count - 1
                    DispatchQueue.main.async { if current() { onPiece(wav, last) } }
                } catch {
                    if made == 0 {
                        DispatchQueue.main.async { if current() { onFail(error.localizedDescription) } }
                        return
                    }
                }
            }
            if made == 0 { DispatchQueue.main.async { if current() { onFail("No speech made") } } }
        }
    }

    // MARK: - Model

    private func style(_ voice: String, row: Int) throws -> [Float] {
        if voices[voice] == nil {
            guard voice.range(of: "^[a-z]{2}_[a-z]+$", options: .regularExpression) != nil,
                  let data = try? Data(contentsOf: root.appendingPathComponent("tts/\(voice).bin")) else {
                throw Failure.missingVoice(voice)
            }
            voices[voice] = data.withUnsafeBytes { Array($0.bindMemory(to: Float.self)) }
        }
        let all = voices[voice]!
        let r = max(0, min(row, all.count / 256 - 1))
        return Array(all[(r * 256)..<(r * 256 + 256)])
    }

    private func synth(_ tokens: [Int64], voice: String, speed: Float) throws -> [Float] {
        guard let session = session else { throw Failure.notLoaded }
        let body = Array(tokens.prefix(500))
        guard !body.isEmpty else { throw Failure.noAudio }
        var ids: [Int64] = [0] + body + [0]
        var styleRow = try style(voice, row: body.count - 1)
        var sp = speed
        let tokenValue = try ORTValue(tensorData: NSMutableData(bytes: &ids, length: ids.count * MemoryLayout<Int64>.size),
                                      elementType: .int64, shape: [1, NSNumber(value: ids.count)])
        let styleValue = try ORTValue(tensorData: NSMutableData(bytes: &styleRow, length: 256 * MemoryLayout<Float>.size),
                                      elementType: .float, shape: [1, 256])
        let speedValue = try ORTValue(tensorData: NSMutableData(bytes: &sp, length: MemoryLayout<Float>.size),
                                      elementType: .float, shape: [1])
        let outputs = try session.run(withInputs: ["tokens": tokenValue, "style": styleValue, "speed": speedValue],
                                      outputNames: ["audio"], runOptions: nil)
        guard let audio = outputs["audio"] else { throw Failure.noAudio }
        let data = try audio.tensorData() as Data
        let pcm: [Float] = data.withUnsafeBytes { Array($0.bindMemory(to: Float.self)) }
        if pcm.isEmpty { throw Failure.noAudio }
        return pcm
    }

    /// 16-bit mono WAV.
    static func wav(_ pcm: [Float], sampleRate: Int) -> Data {
        var data = Data(capacity: 44 + pcm.count * 2)
        func u32(_ v: UInt32) { var x = v.littleEndian; data.append(Data(bytes: &x, count: 4)) }
        func u16(_ v: UInt16) { var x = v.littleEndian; data.append(Data(bytes: &x, count: 2)) }
        data.append(contentsOf: Array("RIFF".utf8)); u32(UInt32(36 + pcm.count * 2))
        data.append(contentsOf: Array("WAVEfmt ".utf8)); u32(16); u16(1); u16(1)
        u32(UInt32(sampleRate)); u32(UInt32(sampleRate * 2)); u16(2); u16(16)
        data.append(contentsOf: Array("data".utf8)); u32(UInt32(pcm.count * 2))
        var samples = pcm.map { Int16(max(-1, min(1, $0)) * 32767).littleEndian }
        data.append(Data(bytes: &samples, count: samples.count * 2))
        return data
    }
}
