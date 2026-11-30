import UIKit
import WebKit
import PhotosUI
import UniformTypeIdentifiers

/// Hosts the learning app and answers its requests (see Web/js/bridge.js for the other side).
/// Messages arrive as {id, cmd, args}; answers go back through window.__bridgeReply(id, ok, value),
/// and native events (speech finished, video closed…) through window.__bridgeEvent(name, value).
final class WebViewController: UIViewController, WKNavigationDelegate, WKUIDelegate,
                                UIDocumentPickerDelegate, PHPickerViewControllerDelegate {
    static weak var current: WebViewController?

    private var webView: WKWebView!
    private let speech = SpeechService()
    private let fileQueue = DispatchQueue(label: "kidslearn.files", qos: .userInitiated)

    /// What the open picker is for, and who is waiting for its result.
    private enum PickPurpose { case videos, pack, backup }
    private var pickPurpose: PickPurpose = .videos
    private var pickReplyID: Int?

    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { .all }

    override func viewDidLoad() {
        super.viewDidLoad()
        Self.current = self
        view.backgroundColor = UIColor(red: 1.0, green: 0.97, blue: 0.92, alpha: 1)

        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(AppSchemeHandler(), forURLScheme: AppSchemeHandler.scheme)
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.websiteDataStore = .default()
        let controller = WKUserContentController()
        controller.add(WeakMessageHandler(self), name: "bridge")
        controller.addUserScript(WKUserScript(source: bootScript(), injectionTime: .atDocumentStart, forMainFrameOnly: true))
        config.userContentController = controller

        webView = WKWebView(frame: view.bounds, configuration: config)
        webView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.allowsLinkPreview = false
        webView.allowsBackForwardNavigationGestures = false
        webView.isOpaque = false
        webView.backgroundColor = view.backgroundColor
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.scrollView.bounces = false
        if #available(iOS 16.4, *) { webView.isInspectable = true }
        view.addSubview(webView)

        speech.onFinish = { [weak self] id, finished in
            self?.emit("speechDone", ["id": id, "finished": finished])
        }
        webView.load(URLRequest(url: AppSchemeHandler.startURL))
    }

    /// Runs before the page's own scripts: tells it we are the iPad app and hands it the saved progress.
    private func bootScript() -> String {
        var saved = "null"
        for url in [Paths.state, Paths.stateBackup] {
            if let data = try? Data(contentsOf: url),
               (try? JSONSerialization.jsonObject(with: data)) != nil,
               let text = String(data: data, encoding: .utf8) {
                saved = text
                break
            }
        }
        let version = Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "1"
        let build = Bundle.main.infoDictionary?["CFBundleVersion"] as? String ?? "1"
        return """
        window.__NATIVE__ = { platform: 'ios', version: '\(version)', build: '\(build)' };
        window.__SAVED_STATE__ = \(saved);
        """
    }

    // MARK: - Messages from the page

    fileprivate func handle(_ message: WKScriptMessage) {
        guard let body = message.body as? [String: Any],
              let cmd = body["cmd"] as? String else { return }
        let id = (body["id"] as? NSNumber)?.intValue ?? 0
        let args = body["args"] as? [String: Any] ?? [:]

        switch cmd {
        case "saveState":
            guard let json = args["json"] as? String else { return fail(id, "Missing data") }
            fileQueue.async {
                let data = Data(json.utf8)
                let fm = FileManager.default
                if fm.fileExists(atPath: Paths.state.path) {
                    try? fm.removeItem(at: Paths.stateBackup)
                    try? fm.copyItem(at: Paths.state, to: Paths.stateBackup)
                }
                do {
                    try data.write(to: Paths.state, options: .atomic)
                    DispatchQueue.main.async { self.reply(id, true) }
                } catch {
                    DispatchQueue.main.async { self.fail(id, error.localizedDescription) }
                }
            }

        case "speak":
            let text = args["text"] as? String ?? ""
            let utteranceID = args["uid"] as? String ?? "\(id)"
            let rate = (args["rate"] as? NSNumber)?.floatValue ?? 0.42
            let pitch = (args["pitch"] as? NSNumber)?.floatValue ?? 1.05
            let lang = args["lang"] as? String ?? "en-GB"
            speech.speak(text, id: utteranceID, rate: rate, pitch: pitch, language: lang)
            reply(id, true)

        case "stopSpeech":
            speech.stop()
            reply(id, true)

        case "voices":
            reply(id, SpeechService.voiceList())

        case "listVideos":
            fileQueue.async {
                let videos = self.videoFiles(in: Paths.videos)
                let rootFiles: [[String: Any]] = self.videoFiles(in: Paths.documents).map { (file: [String: Any]) -> [String: Any] in
                    var f = file
                    f["from"] = "root"
                    return f
                }
                let inbox = self.videoFiles(in: Paths.inbox) + rootFiles
                DispatchQueue.main.async { self.reply(id, ["videos": videos, "inbox": inbox]) }
            }

        case "pickVideos":
            let source = args["source"] as? String ?? "files"
            let multiple = args["multiple"] as? Bool ?? true
            pickPurpose = .videos
            pickReplyID = id
            if source == "photos" { presentPhotoPicker(multiple: multiple) }
            else { presentDocumentPicker(types: [.movie, .video, .mpeg4Movie, .quickTimeMovie], multiple: multiple) }

        case "assignVideo":
            // Moves a new video (from the Inbox, the Documents root or the Videos folder) onto a lesson.
            guard let name = args["name"] as? String, Paths.isSafeName(name),
                  let key = args["key"] as? String, Paths.isSafeKey(key) else { return fail(id, "Bad video name") }
            let from = args["from"] as? String ?? "inbox"
            fileQueue.async {
                let dir = from == "root" ? Paths.documents : (from == "videos" ? Paths.videos : Paths.inbox)
                let source = dir.appendingPathComponent(name)
                let ext = source.pathExtension.isEmpty ? "mp4" : source.pathExtension.lowercased()
                let target = Paths.videos.appendingPathComponent("\(key).\(ext)")
                do {
                    self.removeVideos(forKey: key, except: source)
                    if source.standardizedFileURL != target.standardizedFileURL {
                        try FileManager.default.moveItem(at: source, to: target)
                    }
                    DispatchQueue.main.async { self.reply(id, ["key": key, "file": target.lastPathComponent]) }
                } catch {
                    DispatchQueue.main.async { self.fail(id, error.localizedDescription) }
                }
            }

        case "deleteVideo":
            guard let key = args["key"] as? String, Paths.isSafeKey(key) else { return fail(id, "Bad key") }
            fileQueue.async {
                self.removeVideos(forKey: key, except: nil)
                DispatchQueue.main.async { self.reply(id, true) }
            }

        case "deleteInboxVideo":
            guard let name = args["name"] as? String, Paths.isSafeName(name) else { return fail(id, "Bad name") }
            let from = args["from"] as? String ?? "inbox"
            let dir = from == "root" ? Paths.documents : (from == "videos" ? Paths.videos : Paths.inbox)
            try? FileManager.default.removeItem(at: dir.appendingPathComponent(name))
            reply(id, true)

        case "playVideo":
            guard let key = args["key"] as? String, Paths.isSafeKey(key),
                  let url = videoURL(forKey: key) else { return fail(id, "Video not found") }
            speech.stop()
            let player = LessonPlayerController(url: url, key: key)
            player.onClose = { [weak self] key, fraction, ended in
                self?.emit("videoClosed", ["key": key, "fraction": fraction, "ended": ended])
            }
            present(player, animated: true)
            reply(id, true)

        case "pickPack":
            pickPurpose = .pack
            pickReplyID = id
            presentDocumentPicker(types: [.json], multiple: false)

        case "listPacks":
            let files = (try? FileManager.default.contentsOfDirectory(atPath: Paths.packs.path)) ?? []
            reply(id, files.filter { $0.lowercased().hasSuffix(".json") }.sorted())

        case "deletePack":
            guard let name = args["name"] as? String, Paths.isSafeName(name) else { return fail(id, "Bad name") }
            try? FileManager.default.removeItem(at: Paths.packs.appendingPathComponent(name))
            reply(id, true)

        case "pickBackup":
            pickPurpose = .backup
            pickReplyID = id
            presentDocumentPicker(types: [.json], multiple: false)

        case "shareFile":
            let name = (args["name"] as? String).flatMap { Paths.isSafeName($0) ? $0 : nil } ?? "KidsLearn-backup.json"
            let text = args["text"] as? String ?? ""
            let url = FileManager.default.temporaryDirectory.appendingPathComponent(name)
            do {
                try Data(text.utf8).write(to: url, options: .atomic)
                let sheet = UIActivityViewController(activityItems: [url], applicationActivities: nil)
                sheet.popoverPresentationController?.sourceView = view
                sheet.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: 80, width: 1, height: 1)
                present(sheet, animated: true)
                reply(id, true)
            } catch { fail(id, error.localizedDescription) }

        case "haptic":
            let style = args["style"] as? String ?? "light"
            if style == "success" { UINotificationFeedbackGenerator().notificationOccurred(.success) }
            else if style == "error" { UINotificationFeedbackGenerator().notificationOccurred(.warning) }
            else { UIImpactFeedbackGenerator(style: style == "heavy" ? .heavy : .light).impactOccurred() }
            reply(id, true)

        case "storageInfo":
            fileQueue.async {
                let values = try? Paths.documents.resourceValues(forKeys: [.volumeAvailableCapacityForImportantUsageKey])
                let free = values?.volumeAvailableCapacityForImportantUsage ?? 0
                let used = self.videoFiles(in: Paths.videos).reduce(Int64(0)) { $0 + (($1["size"] as? Int64) ?? 0) }
                DispatchQueue.main.async { self.reply(id, ["free": free, "videos": used]) }
            }

        default:
            fail(id, "Unknown command \(cmd)")
        }
    }

    // MARK: - Videos

    private func videoFiles(in dir: URL) -> [[String: Any]] {
        let fm = FileManager.default
        let names = (try? fm.contentsOfDirectory(atPath: dir.path)) ?? []
        return names.compactMap { name in
            let url = dir.appendingPathComponent(name)
            var isDir: ObjCBool = false
            guard fm.fileExists(atPath: url.path, isDirectory: &isDir), !isDir.boolValue,
                  Paths.videoExtensions.contains(url.pathExtension.lowercased()) else { return nil }
            return ["name": name, "size": Paths.fileSize(url), "from": dir == Paths.videos ? "videos" : "inbox"]
        }
    }

    private func videoURL(forKey key: String) -> URL? {
        let fm = FileManager.default
        for ext in Paths.videoExtensions {
            let url = Paths.videos.appendingPathComponent("\(key).\(ext)")
            if fm.fileExists(atPath: url.path) { return url }
        }
        return nil
    }

    private func removeVideos(forKey key: String, except keep: URL?) {
        let fm = FileManager.default
        for ext in Paths.videoExtensions {
            let url = Paths.videos.appendingPathComponent("\(key).\(ext)")
            if let keep, url.standardizedFileURL == keep.standardizedFileURL { continue }
            if fm.fileExists(atPath: url.path) { try? fm.removeItem(at: url) }
        }
    }

    /// Copies picked/opened files into the Inbox; returns their new names.
    private func copyToInbox(_ urls: [URL], securityScoped: Bool) -> [[String: Any]] {
        var added: [[String: Any]] = []
        for url in urls {
            let scoped = securityScoped && url.startAccessingSecurityScopedResource()
            defer { if scoped { url.stopAccessingSecurityScopedResource() } }
            let name = Paths.isSafeName(url.lastPathComponent) ? url.lastPathComponent : "video.mp4"
            let target = Paths.uniqueURL(in: Paths.inbox, name: name)
            do {
                // Picked copies live in our tmp folder and can be moved; anything else is copied.
                if url.path.hasPrefix(FileManager.default.temporaryDirectory.path) || url.path.contains("-Inbox/") {
                    try FileManager.default.moveItem(at: url, to: target)
                } else {
                    try FileManager.default.copyItem(at: url, to: target)
                }
                added.append(["name": target.lastPathComponent, "size": Paths.fileSize(target), "from": "inbox"])
            } catch {
                NSLog("KidsLearn: could not import \(url.lastPathComponent): \(error)")
            }
        }
        return added
    }

    /// A video or content pack opened with the app from another app.
    func handleOpenedFile(_ url: URL) {
        fileQueue.async {
            if url.pathExtension.lowercased() == "json" {
                let scoped = url.startAccessingSecurityScopedResource()
                defer { if scoped { url.stopAccessingSecurityScopedResource() } }
                let target = Paths.uniqueURL(in: Paths.packs, name: url.lastPathComponent)
                if (try? FileManager.default.copyItem(at: url, to: target)) != nil {
                    DispatchQueue.main.async { self.emit("packAdded", ["name": target.lastPathComponent]) }
                }
            } else {
                let added = self.copyToInbox([url], securityScoped: true)
                DispatchQueue.main.async { self.emit("inboxChanged", ["added": added]) }
            }
        }
    }

    // MARK: - Pickers

    private func presentDocumentPicker(types: [UTType], multiple: Bool) {
        let picker = UIDocumentPickerViewController(forOpeningContentTypes: types, asCopy: true)
        picker.allowsMultipleSelection = multiple
        picker.delegate = self
        picker.modalPresentationStyle = .formSheet
        present(picker, animated: true)
    }

    private func presentPhotoPicker(multiple: Bool) {
        var config = PHPickerConfiguration()
        config.filter = .videos
        config.selectionLimit = multiple ? 0 : 1
        config.preferredAssetRepresentationMode = .current
        let picker = PHPickerViewController(configuration: config)
        picker.delegate = self
        present(picker, animated: true)
    }

    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        guard let id = pickReplyID else { return }
        pickReplyID = nil
        switch pickPurpose {
        case .videos:
            emit("importing", ["count": urls.count])
            fileQueue.async {
                let added = self.copyToInbox(urls, securityScoped: true)
                DispatchQueue.main.async { self.reply(id, added) }
            }
        case .pack:
            guard let url = urls.first else { return reply(id, NSNull()) }
            fileQueue.async {
                let target = Paths.uniqueURL(in: Paths.packs, name: url.lastPathComponent)
                do {
                    try FileManager.default.moveItem(at: url, to: target)
                    DispatchQueue.main.async { self.reply(id, ["name": target.lastPathComponent]) }
                } catch {
                    DispatchQueue.main.async { self.fail(id, error.localizedDescription) }
                }
            }
        case .backup:
            guard let url = urls.first, let text = try? String(contentsOf: url, encoding: .utf8) else {
                return fail(id, "Could not read that file")
            }
            reply(id, ["text": text])
        }
    }

    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
        if let id = pickReplyID {
            if pickPurpose == .videos { reply(id, [Any]()) } else { reply(id, NSNull()) }
        }
        pickReplyID = nil
    }

    func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
        picker.dismiss(animated: true)
        guard let id = pickReplyID else { return }
        pickReplyID = nil
        if results.isEmpty { return reply(id, [Any]()) }
        emit("importing", ["count": results.count])

        let group = DispatchGroup()
        let lock = NSLock()
        var added: [[String: Any]] = []
        for result in results {
            let provider = result.itemProvider
            let type = provider.registeredTypeIdentifiers.first { UTType($0)?.conforms(to: .movie) == true } ?? UTType.movie.identifier
            group.enter()
            provider.loadFileRepresentation(forTypeIdentifier: type) { url, _ in
                defer { group.leave() }
                guard let url else { return }
                // The temporary file is deleted when this block returns, so copy it now.
                let base = provider.suggestedName ?? url.deletingPathExtension().lastPathComponent
                let ext = url.pathExtension.isEmpty ? "mov" : url.pathExtension
                let name = "\(base).\(ext)".replacingOccurrences(of: "/", with: "-")
                let target = Paths.uniqueURL(in: Paths.inbox, name: name)
                if (try? FileManager.default.copyItem(at: url, to: target)) != nil {
                    lock.lock()
                    added.append(["name": target.lastPathComponent, "size": Paths.fileSize(target), "from": "inbox"])
                    lock.unlock()
                }
            }
        }
        group.notify(queue: .main) { self.reply(id, added) }
    }

    // MARK: - Talking to the page

    private func reply(_ id: Int, _ value: Any) {
        run("window.__bridgeReply && window.__bridgeReply(\(id), true, \(Self.jsonLiteral(value)))")
    }

    private func fail(_ id: Int, _ message: String) {
        run("window.__bridgeReply && window.__bridgeReply(\(id), false, \(Self.jsonLiteral(["message": message])))")
    }

    private func emit(_ name: String, _ value: Any) {
        run("window.__bridgeEvent && window.__bridgeEvent(\(Self.jsonLiteral(name)), \(Self.jsonLiteral(value)))")
    }

    private func run(_ js: String) {
        if Thread.isMainThread { webView.evaluateJavaScript(js, completionHandler: nil) }
        else { DispatchQueue.main.async { self.webView.evaluateJavaScript(js, completionHandler: nil) } }
    }

    static func jsonLiteral(_ value: Any) -> String {
        if value is NSNull { return "null" }
        guard JSONSerialization.isValidJSONObject([value]),
              let data = try? JSONSerialization.data(withJSONObject: [value]),
              let text = String(data: data, encoding: .utf8) else { return "null" }
        return String(text.dropFirst().dropLast())
    }

    // MARK: - Web view housekeeping

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        // iPadOS may stop the page in the background to save memory: just load it again.
        webView.load(URLRequest(url: AppSchemeHandler.startURL))
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = navigationAction.request.url else { return decisionHandler(.cancel) }
        if url.scheme == AppSchemeHandler.scheme || url.scheme == "about" || url.scheme == "blob" || url.scheme == "data" {
            decisionHandler(.allow)
        } else {
            // Children stay inside the app: outside links open in Safari only if a parent tapped them.
            if navigationAction.navigationType == .linkActivated { UIApplication.shared.open(url) }
            decisionHandler(.cancel)
        }
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() })
        present(alert, animated: true)
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(false) })
        alert.addAction(UIAlertAction(title: "OK", style: .destructive) { _ in completionHandler(true) })
        present(alert, animated: true)
    }
}

/// Avoids a retain cycle between the web view's content controller and the view controller.
private final class WeakMessageHandler: NSObject, WKScriptMessageHandler {
    weak var target: WebViewController?
    init(_ target: WebViewController) { self.target = target }
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.handle(message)
    }
}
