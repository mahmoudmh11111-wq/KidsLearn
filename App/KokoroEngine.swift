import Foundation

/// The natural voice model (Kokoro-82M, Apache-2.0) run natively with ONNX Runtime (MIT, Microsoft's
/// prebuilt iOS library, fetched during the build) on several processor cores — much faster than
/// inside the web view. The page turns text into the model's sound ids (phonemes); this turns ids into
/// speech and hands each sentence to VoicePlayer. Uses ONNX Runtime's C interface.
final class KokoroEngine {
    enum Failure: LocalizedError {
        case ort(String), notLoaded, noAudio, missingVoice(String)
        var errorDescription: String? {
            switch self {
            case .ort(let m): return "Voice engine: \(m)"
            case .notLoaded: return "Voice model not loaded"
            case .noAudio: return "The voice model gave no sound"
            case .missingVoice(let v): return "Missing voice \(v)"
            }
        }
    }

    private let root: URL
    private let work = DispatchQueue(label: "KidsLearn.kokoro", qos: .userInitiated)
    private let api: OrtApi = OrtGetApiBase().pointee.GetApi(UInt32(ORT_API_VERSION))!.pointee
    private var env: OpaquePointer?
    private var session: OpaquePointer?
    private var memory: OpaquePointer?
    private var voices: [String: [Float]] = [:]
    private let lock = NSLock()
    private var generation = 0
    private var loaded = false

    init(webRoot: URL) { root = webRoot }

    private func check(_ status: OpaquePointer?) throws {
        guard let status = status else { return }
        let message = api.GetErrorMessage(status).map { String(cString: $0) } ?? "unknown error"
        api.ReleaseStatus(status)
        throw Failure.ort(message)
    }

    /// Loads the model (once) and does a short warm-up run. Calls back on the main thread with seconds taken.
    func load(_ done: @escaping (Result<Double, Error>) -> Void) {
        work.async {
            let start = Date()
            do {
                if self.session == nil {
                    try self.check(self.api.CreateEnv(ORT_LOGGING_LEVEL_WARNING, "kidslearn", &self.env))
                    var options: OpaquePointer?
                    try self.check(self.api.CreateSessionOptions(&options))
                    defer { self.api.ReleaseSessionOptions(options) }
                    let cores = max(1, min(4, ProcessInfo.processInfo.activeProcessorCount - 1))
                    try self.check(self.api.SetIntraOpNumThreads(options, Int32(cores)))
                    try self.check(self.api.SetSessionGraphOptimizationLevel(options, ORT_ENABLE_ALL))
                    try self.check(self.api.CreateCpuMemoryInfo(OrtArenaAllocator, OrtMemTypeDefault, &self.memory))
                    let path = self.root.appendingPathComponent("tts/model.onnx").path
                    try self.check(self.api.CreateSession(self.env, path, options, &self.session))
                    _ = try self.synth([50, 83, 156, 4], voice: "bf_emma", speed: 1) // warm-up
                    self.lock.lock(); self.loaded = true; self.lock.unlock()
                }
                let seconds = Date().timeIntervalSince(start)
                DispatchQueue.main.async { done(.success(seconds)) }
            } catch {
                DispatchQueue.main.async { done(.failure(error)) }
            }
        }
    }

    /// Stops any speech still being made.
    func cancel() {
        lock.lock(); generation += 1; lock.unlock()
    }

    /// One part of what to say: a recorded clip, or sentences of sound ids to make live.
    enum Item { case clip(URL), ids([[Int64]]) }

    /// Plays the items in order: clips as they are, live parts made here. Each piece goes to
    /// `onPiece` (main thread) as audio data; then `onEnd`. `pitch` above 1 plays live parts faster
    /// and higher (Ollie; his clips are recorded that way). `onFail` if nothing could be made.
    func speak(items: [Item], voice: String, speed: Float, pitch: Double,
               onPiece: @escaping (Data) -> Void, onEnd: @escaping () -> Void, onFail: @escaping (String) -> Void) {
        lock.lock(); generation += 1; let mine = generation; lock.unlock()
        let current = { () -> Bool in self.lock.lock(); defer { self.lock.unlock() }; return self.generation == mine }
        work.async {
            var made = 0
            var lastError = "No speech made"
            let send = { (data: Data) in made += 1; DispatchQueue.main.async { if current() { onPiece(data) } } }
            for item in items {
                guard current() else { return }
                switch item {
                case .clip(let url):
                    if let data = try? Data(contentsOf: url) { send(data) } else { lastError = "Missing clip" }
                case .ids(let sentences):
                    for ids in sentences {
                        guard current() else { return }
                        do {
                            send(Self.wav(try self.synth(ids, voice: voice, speed: speed), sampleRate: Int(24000 * pitch)))
                        } catch {
                            lastError = error.localizedDescription
                        }
                    }
                }
            }
            let ok = made > 0
            DispatchQueue.main.async {
                guard current() else { return }
                if ok { onEnd() } else { onFail(lastError) }
            }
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

    /// An ORT tensor over its own copy of the values; free `buffer` after releasing the value.
    private func tensor<T>(_ values: [T], shape: [Int64], type: ONNXTensorElementDataType) throws -> (OpaquePointer?, UnsafeMutableRawPointer) {
        let bytes = values.count * MemoryLayout<T>.stride
        let buffer = UnsafeMutableRawPointer.allocate(byteCount: max(bytes, 1), alignment: 16)
        values.withUnsafeBytes { buffer.copyMemory(from: $0.baseAddress!, byteCount: bytes) }
        var value: OpaquePointer?
        do {
            try shape.withUnsafeBufferPointer { dims in
                try check(api.CreateTensorWithDataAsOrtValue(memory, buffer, bytes, dims.baseAddress, dims.count, type, &value))
            }
        } catch {
            buffer.deallocate()
            throw error
        }
        return (value, buffer)
    }

    /// Runs the model on one sentence of sound ids. Must be called on `work`.
    private func synth(_ tokens: [Int64], voice: String, speed: Float) throws -> [Float] {
        guard session != nil else { throw Failure.notLoaded }
        let body = Array(tokens.prefix(500))
        guard !body.isEmpty else { throw Failure.noAudio }
        let ids: [Int64] = [0] + body + [0]
        let styleRow = try style(voice, row: body.count - 1)

        let (tokenTensor, tokenBuf) = try tensor(ids, shape: [1, Int64(ids.count)], type: ONNX_TENSOR_ELEMENT_DATA_TYPE_INT64)
        defer { api.ReleaseValue(tokenTensor); tokenBuf.deallocate() }
        let (styleTensor, styleBuf) = try tensor(styleRow, shape: [1, 256], type: ONNX_TENSOR_ELEMENT_DATA_TYPE_FLOAT)
        defer { api.ReleaseValue(styleTensor); styleBuf.deallocate() }
        let (speedTensor, speedBuf) = try tensor([speed], shape: [1], type: ONNX_TENSOR_ELEMENT_DATA_TYPE_FLOAT)
        defer { api.ReleaseValue(speedTensor); speedBuf.deallocate() }

        let names: [UnsafeMutablePointer<CChar>?] = ["tokens", "style", "speed", "audio"].map { (name: String) -> UnsafeMutablePointer<CChar>? in strdup(name) }
        defer { names.forEach { free($0) } }
        let inNames: [UnsafePointer<CChar>?] = names[0..<3].map { UnsafePointer<CChar>($0) }
        let outNames: [UnsafePointer<CChar>?] = [UnsafePointer<CChar>(names[3])]
        let inputs: [OpaquePointer?] = [tokenTensor, styleTensor, speedTensor]
        var output: OpaquePointer?
        try check(api.Run(session, nil, inNames, inputs, 3, outNames, 1, &output))
        defer { api.ReleaseValue(output) }

        var info: OpaquePointer?
        try check(api.GetTensorTypeAndShape(output, &info))
        var count = 0
        let countStatus = api.GetTensorShapeElementCount(info, &count)
        api.ReleaseTensorTypeAndShapeInfo(info)
        try check(countStatus)
        var data: UnsafeMutableRawPointer?
        try check(api.GetTensorMutableData(output, &data))
        guard let data = data, count > 0 else { throw Failure.noAudio }
        let floats = data.bindMemory(to: Float.self, capacity: count)
        return Array(UnsafeBufferPointer(start: floats, count: count))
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
