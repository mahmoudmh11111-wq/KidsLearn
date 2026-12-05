import Foundation
import WebKit

/// Serves the learning app from the app bundle as kidslearn://app/…
/// (a real origin, so fetch(), ES modules and localStorage all work — file:// URLs do not).
///   kidslearn://app/packs/<file>  → Documents/Packs (content packs added in the Parent Zone)
///   kidslearn://app/media/<file>  → caption files in Documents/Videos (.vtt / .srt)
///   kidslearn://app/<anything>    → the bundled Web folder
final class AppSchemeHandler: NSObject, WKURLSchemeHandler {
    static let scheme = "kidslearn"
    static let host = "app"
    static var startURL: URL { URL(string: "\(scheme)://\(host)/index.html")! }

    private let webRoot: URL = Bundle.main.url(forResource: "Web", withExtension: nil)
        ?? Bundle.main.bundleURL.appendingPathComponent("Web")
    private var stopped = Set<ObjectIdentifier>()
    private let queue = DispatchQueue(label: "kidslearn.scheme", qos: .userInitiated, attributes: .concurrent)

    func webView(_ webView: WKWebView, start urlSchemeTask: WKURLSchemeTask) {
        let taskID = ObjectIdentifier(urlSchemeTask)
        guard let url = urlSchemeTask.request.url else {
            urlSchemeTask.didFailWithError(URLError(.badURL))
            return
        }
        let fileURL = resolve(url)
        queue.async { [weak self] in
            let data = fileURL.flatMap { try? Data(contentsOf: $0, options: .mappedIfSafe) }
            DispatchQueue.main.async {
                guard let self else { return }
                if self.stopped.remove(taskID) != nil { return }
                if let data, let fileURL {
                    let headers = [
                        "Content-Type": Self.mimeType(for: fileURL.pathExtension),
                        "Content-Length": String(data.count),
                        "Cache-Control": "no-cache",
                        "Access-Control-Allow-Origin": "*",
                        // Lets the natural voice use several processor cores (needs cross-origin isolation).
                        "Cross-Origin-Opener-Policy": "same-origin",
                        "Cross-Origin-Embedder-Policy": "require-corp",
                        "Cross-Origin-Resource-Policy": "same-origin",
                    ]
                    let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: headers)!
                    urlSchemeTask.didReceive(response)
                    urlSchemeTask.didReceive(data)
                    urlSchemeTask.didFinish()
                } else {
                    let response = HTTPURLResponse(url: url, statusCode: 404, httpVersion: "HTTP/1.1",
                                                   headerFields: ["Content-Type": "text/plain"])!
                    urlSchemeTask.didReceive(response)
                    urlSchemeTask.didReceive(Data("Not found".utf8))
                    urlSchemeTask.didFinish()
                }
            }
        }
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {
        stopped.insert(ObjectIdentifier(urlSchemeTask))
    }

    /// Maps a kidslearn:// URL to a file, refusing anything outside the allowed folders.
    private func resolve(_ url: URL) -> URL? {
        var path = url.path.removingPercentEncoding ?? url.path
        if path.isEmpty || path == "/" { path = "/index.html" }
        let parts = path.split(separator: "/").map(String.init)
        guard !parts.contains(where: { $0 == ".." || $0 == "." }) else { return nil }

        if parts.first == "packs", parts.count == 2, Paths.isSafeName(parts[1]) {
            return Paths.packs.appendingPathComponent(parts[1])
        }
        // Caption files of lesson videos (only captions: the videos themselves play natively).
        if parts.first == "media", parts.count == 2, Paths.isSafeName(parts[1]) {
            let file = Paths.videos.appendingPathComponent(parts[1])
            return Paths.isCaption(file) ? file : nil
        }
        var file = webRoot
        for part in parts { file.appendPathComponent(part) }
        return file
    }

    static func mimeType(for ext: String) -> String {
        switch ext.lowercased() {
        case "html", "htm": return "text/html; charset=utf-8"
        case "js", "mjs": return "text/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json": return "application/json; charset=utf-8"
        case "svg": return "image/svg+xml"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "webp": return "image/webp"
        case "gif": return "image/gif"
        case "mp3": return "audio/mpeg"
        case "m4a": return "audio/mp4"
        case "wav": return "audio/wav"
        case "woff2": return "font/woff2"
        case "wasm": return "application/wasm"
        case "txt", "srt": return "text/plain; charset=utf-8"
        case "vtt": return "text/vtt; charset=utf-8"
        default: return "application/octet-stream"
        }
    }
}
