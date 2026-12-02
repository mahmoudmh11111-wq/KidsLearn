import UIKit
import Security

/// Parent Zone › Download from Oak.
///
/// Downloads lesson videos (and their captions) straight from Oak National Academy's official
/// Curriculum API (https://open-api.thenational.academy) into the app: each video is saved as
/// Videos/<lesson key>.mp4, exactly where a video added by hand would go.
///
/// The parent types their own free Oak API key once. It is kept only in this iPad's Keychain and is
/// never part of the app's code or the GitHub project.
final class OakDownloader: NSObject, URLSessionDownloadDelegate {
    struct Item { let key: String; let slug: String; let title: String }

    /// Events for the page: "oakProgress", "oakItem", "oakFinished".
    var onEvent: ((String, [String: Any]) -> Void)?

    private static let apiBase = "https://open-api.thenational.academy/api/v0"
    private static let userAgent = "KidsLearn/1.0 (iPad app; personal educational use)"

    private(set) var running = false
    private var runner: Task<Void, Never>?
    private var lastProgress: [String: Any] = [:]
    private var lastSummary: [String: Any]?
    private var backgroundTask: UIBackgroundTaskIdentifier = .invalid

    // One video download at a time; its continuation is resumed by the delegate methods below.
    private var fileSession: URLSession!
    private var currentDownload: URLSessionDownloadTask?
    private var downloadContinuation: CheckedContinuation<URL, Error>?
    private var downloadProgress: ((Int64, Int64) -> Void)?
    private let lock = NSLock()

    override init() {
        super.init()
        let config = URLSessionConfiguration.default
        config.timeoutIntervalForRequest = 60
        config.timeoutIntervalForResource = 60 * 60
        config.httpAdditionalHeaders = ["User-Agent": Self.userAgent]
        fileSession = URLSession(configuration: config, delegate: self, delegateQueue: nil)
    }

    // MARK: - API key (Keychain)

    var hasKey: Bool { OakKeychain.read() != nil }

    /// Checks the key with Oak first, then saves it in the Keychain.
    func saveKey(_ raw: String) async -> String? {
        let key = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !key.isEmpty, key.count < 200 else { return "Please paste your Oak API key." }
        do {
            let (_, status, _) = try await get("/sequences/maths-primary/units?year=1", key: key)
            if status == 401 || status == 403 { return "Oak didn't accept this key. Check it and try again." }
            guard status == 200 else { return "Oak answered with an error (\(status)). Try again later." }
        } catch {
            return "Couldn't reach Oak. Check the internet connection. (\(error.localizedDescription))"
        }
        return OakKeychain.save(key) ? nil : "Couldn't save the key on this iPad."
    }

    func forgetKey() { OakKeychain.delete() }

    func status() -> [String: Any] {
        var s: [String: Any] = ["running": running, "hasKey": hasKey]
        if running { s["progress"] = lastProgress }
        if let lastSummary { s["summary"] = lastSummary }
        return s
    }

    // MARK: - Downloading

    /// Starts downloading in the background of the app. Returns an error message, or nil when started.
    func start(_ items: [Item]) -> String? {
        guard !running else { return "A download is already running." }
        guard let key = OakKeychain.read() else { return "Add your Oak API key first." }
        guard !items.isEmpty else { return "Nothing to download." }
        running = true
        lastSummary = nil
        lastProgress = ["index": 0, "total": items.count]
        UIApplication.shared.isIdleTimerDisabled = true      // keep the iPad awake while downloading
        backgroundTask = UIApplication.shared.beginBackgroundTask(withName: "Oak videos") { [weak self] in
            self?.endBackgroundTask()
        }
        runner = Task { [weak self] in await self?.run(items, key: key) }
        return nil
    }

    func cancel() {
        runner?.cancel()
        lock.lock(); let task = currentDownload; lock.unlock()
        task?.cancel()
    }

    private func run(_ items: [Item], key: String) async {
        var counts = ["downloaded": 0, "skipped": 0, "unavailable": 0, "failed": 0]
        var stopError: String?

        for (i, item) in items.enumerated() {
            if Task.isCancelled { break }
            progress(["index": i + 1, "total": items.count, "key": item.key, "title": item.title, "phase": "checking"])

            if Self.existingVideo(forKey: item.key) != nil {
                await fetchCaptionsIfMissing(item, key: key)
                counts["skipped", default: 0] += 1
                send("oakItem", ["key": item.key, "title": item.title, "outcome": "skipped"])
                continue
            }

            do {
                guard let cdn = try await resolveVideoURL(item.slug, key: key) else {
                    counts["unavailable", default: 0] += 1
                    send("oakItem", ["key": item.key, "title": item.title, "outcome": "unavailable"])
                    continue
                }
                var lastSent = Date.distantPast
                let temp = try await download(cdn) { [weak self] received, expected in
                    guard Date().timeIntervalSince(lastSent) > 0.4 else { return }
                    lastSent = Date()
                    self?.progress(["index": i + 1, "total": items.count, "key": item.key, "title": item.title,
                                    "phase": "downloading", "received": received, "expected": expected])
                }
                let ext = Paths.videoExtensions.contains(cdn.pathExtension.lowercased()) ? cdn.pathExtension.lowercased() : "mp4"
                let target = Paths.videos.appendingPathComponent("\(item.key).\(ext)")
                try? FileManager.default.removeItem(at: target)
                try FileManager.default.moveItem(at: temp, to: target)
                await fetchCaptionsIfMissing(item, key: key)
                counts["downloaded", default: 0] += 1
                send("oakItem", ["key": item.key, "title": item.title, "outcome": "downloaded", "size": Paths.fileSize(target)])
            } catch OakError.badKey {
                stopError = "Oak didn't accept your API key. Add it again in Download from Oak."
                break
            } catch {
                if Task.isCancelled || (error as? URLError)?.code == .cancelled { break }
                counts["failed", default: 0] += 1
                send("oakItem", ["key": item.key, "title": item.title, "outcome": "failed", "error": error.localizedDescription])
            }
        }

        var summary: [String: Any] = counts
        summary["total"] = items.count
        summary["cancelled"] = Task.isCancelled
        if let stopError { summary["error"] = stopError }
        DispatchQueue.main.async {
            self.running = false
            self.lastSummary = summary
            UIApplication.shared.isIdleTimerDisabled = false
            self.endBackgroundTask()
            self.onEvent?("oakFinished", summary)
        }
    }

    /// The CDN address of the lesson video, or nil if Oak doesn't share this lesson's video.
    private func resolveVideoURL(_ slug: String, key: String) async throws -> URL? {
        for attempt in 1...3 {
            let (data, status, response) = try await get("/lessons/\(slug)/assets/video", key: key)
            switch status {
            case 301, 302, 303, 307, 308:
                guard let location = response.value(forHTTPHeaderField: "Location"),
                      let url = URL(string: location, relativeTo: response.url)?.absoluteURL else {
                    throw OakError.message("Oak didn't say where the video is.")
                }
                return url
            case 400, 404:
                return nil              // "restricted content" / "not currently available" / no video
            case 401:
                throw OakError.badKey
            case 429 where attempt < 3:
                try await Task.sleep(nanoseconds: UInt64(60 * attempt) * 1_000_000_000)   // rate limit
            case 500...599 where attempt < 3:
                try await Task.sleep(nanoseconds: UInt64(5 * attempt) * 1_000_000_000)
            default:
                let text = String(data: data.prefix(200), encoding: .utf8) ?? ""
                throw OakError.message("Oak error \(status) \(text)")
            }
        }
        throw OakError.message("Oak is busy. Try again later.")
    }

    /// Saves Oak's captions as Videos/<key>.vtt if the lesson has none yet. Errors are ignored.
    private func fetchCaptionsIfMissing(_ item: Item, key: String) async {
        guard !Self.hasCaptions(forKey: item.key), !Task.isCancelled else { return }
        progress(["key": item.key, "title": item.title, "phase": "captions"], merge: true)
        guard let answer = try? await get("/lessons/\(item.slug)/transcript", key: key), answer.1 == 200,
              let json = try? JSONSerialization.jsonObject(with: answer.0) as? [String: Any],
              let vtt = json["vtt"] as? String, vtt.contains("-->") else { return }
        try? vtt.write(to: Paths.videos.appendingPathComponent("\(item.key).vtt"), atomically: true, encoding: .utf8)
    }

    // MARK: - HTTP

    /// GET from the API without following redirects (the video answer is a redirect to the CDN).
    private func get(_ path: String, key: String) async throws -> (Data, Int, HTTPURLResponse) {
        guard let url = URL(string: Self.apiBase + path) else { throw OakError.message("Bad address") }
        var request = URLRequest(url: url, timeoutInterval: 60)
        request.setValue("Bearer \(key)", forHTTPHeaderField: "Authorization")
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        request.setValue(Self.userAgent, forHTTPHeaderField: "User-Agent")
        let (data, response) = try await URLSession.shared.data(for: request, delegate: NoRedirects.shared)
        guard let http = response as? HTTPURLResponse else { throw OakError.message("No answer from Oak") }
        return (data, http.statusCode, http)
    }

    /// Downloads a file to a temporary place in the Videos folder and returns it.
    private func download(_ url: URL, progress: @escaping (Int64, Int64) -> Void) async throws -> URL {
        try await withTaskCancellationHandler {
            try await withCheckedThrowingContinuation { (cont: CheckedContinuation<URL, Error>) in
                let task = fileSession.downloadTask(with: url)
                lock.lock()
                downloadContinuation = cont
                downloadProgress = progress
                currentDownload = task
                lock.unlock()
                task.resume()
            }
        } onCancel: { [weak self] in
            self?.lock.lock(); let task = self?.currentDownload; self?.lock.unlock()
            task?.cancel()
        }
    }

    func urlSession(_ session: URLSession, downloadTask: URLSessionDownloadTask, didWriteData bytesWritten: Int64,
                    totalBytesWritten: Int64, totalBytesExpectedToWrite: Int64) {
        lock.lock(); let report = downloadProgress; lock.unlock()
        report?(totalBytesWritten, totalBytesExpectedToWrite)
    }

    func urlSession(_ session: URLSession, downloadTask: URLSessionDownloadTask, didFinishDownloadingTo location: URL) {
        // The temporary file is deleted when this method returns, so move it now.
        let code = (downloadTask.response as? HTTPURLResponse)?.statusCode ?? 0
        let result: Result<URL, Error>
        if code == 200 {
            let keep = Paths.videos.appendingPathComponent(".oak-\(UUID().uuidString).part")
            do {
                try FileManager.default.createDirectory(at: Paths.videos, withIntermediateDirectories: true)
                try FileManager.default.moveItem(at: location, to: keep)
                result = .success(keep)
            } catch { result = .failure(error) }
        } else {
            result = .failure(OakError.message("The video server answered \(code)."))
        }
        finishDownload(result)
    }

    func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
        if let error { finishDownload(.failure(error)) }
    }

    private func finishDownload(_ result: Result<URL, Error>) {
        lock.lock()
        let cont = downloadContinuation
        downloadContinuation = nil
        downloadProgress = nil
        currentDownload = nil
        lock.unlock()
        cont?.resume(with: result)
    }

    // MARK: - Helpers

    private func progress(_ value: [String: Any], merge: Bool = false) {
        DispatchQueue.main.async {
            self.lastProgress = merge ? self.lastProgress.merging(value) { _, new in new } : value
            self.onEvent?("oakProgress", self.lastProgress)
        }
    }

    private func send(_ name: String, _ value: [String: Any]) {
        DispatchQueue.main.async { self.onEvent?(name, value) }
    }

    private func endBackgroundTask() {
        if backgroundTask != .invalid {
            UIApplication.shared.endBackgroundTask(backgroundTask)
            backgroundTask = .invalid
        }
    }

    static func existingVideo(forKey key: String) -> URL? {
        for ext in Paths.videoExtensions {
            let url = Paths.videos.appendingPathComponent("\(key).\(ext)")
            if FileManager.default.fileExists(atPath: url.path) { return url }
        }
        return nil
    }

    static func hasCaptions(forKey key: String) -> Bool {
        Paths.captionExtensions.contains { FileManager.default.fileExists(atPath: Paths.videos.appendingPathComponent("\(key).\($0)").path) }
    }
}

private enum OakError: LocalizedError {
    case badKey
    case message(String)
    var errorDescription: String? {
        switch self {
        case .badKey: return "Oak didn't accept the API key."
        case .message(let text): return text
        }
    }
}

/// Stops URLSession following redirects, so the CDN address can be read (and the API key is never
/// sent to the CDN).
private final class NoRedirects: NSObject, URLSessionTaskDelegate {
    static let shared = NoRedirects()
    func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }
}

/// The Oak API key, stored only on this device.
enum OakKeychain {
    private static let base: [String: Any] = [
        kSecClass as String: kSecClassGenericPassword,
        kSecAttrService as String: "KidsLearn.OakAPIKey",
        kSecAttrAccount as String: "oak",
    ]

    static func save(_ value: String) -> Bool {
        delete()
        var query = base
        query[kSecValueData as String] = Data(value.utf8)
        query[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        return SecItemAdd(query as CFDictionary, nil) == errSecSuccess
    }

    static func read() -> String? {
        var query = base
        query[kSecReturnData as String] = true
        query[kSecMatchLimit as String] = kSecMatchLimitOne
        var out: CFTypeRef?
        guard SecItemCopyMatching(query as CFDictionary, &out) == errSecSuccess, let data = out as? Data else { return nil }
        return String(data: data, encoding: .utf8)
    }

    static func delete() {
        SecItemDelete(base as CFDictionary)
    }
}
