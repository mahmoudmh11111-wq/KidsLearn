import SwiftUI
import AVFoundation

/// Kids Learn — a thin native shell around the learning app in the Web folder.
/// The native side does what a web page cannot do well on iPad:
///   • stores lesson videos in the app's own folder and plays them with the system player
///   • reads text aloud with the iPad's voices (works with the silent switch on)
///   • saves progress to a file so it survives WebKit storage clean-ups
@main
struct KidsLearnApp: App {
    init() {
        // .playback = speech, game sounds and videos are heard even when the silent switch is on.
        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .spokenAudio, options: [.duckOthers])
        try? AVAudioSession.sharedInstance().setActive(true)
        Paths.prepare()
    }

    var body: some Scene {
        WindowGroup {
            WebContainer()
                .ignoresSafeArea()
                .statusBarHidden(true)
                .persistentSystemOverlays(.hidden)
                .onOpenURL { url in
                    // A video or content pack opened with Kids Learn (Files, AirDrop, "Open in…").
                    WebViewController.current?.handleOpenedFile(url)
                }
        }
    }
}

struct WebContainer: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> WebViewController { WebViewController() }
    func updateUIViewController(_ controller: WebViewController, context: Context) {}
}

/// Every folder the app keeps in its Documents (visible in Files > On My iPad > Kids Learn).
enum Paths {
    static let documents = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
    /// Lesson videos, one file per lesson, named after the lesson key.
    static let videos = documents.appendingPathComponent("Videos", isDirectory: true)
    /// New videos waiting to be matched to lessons (also where to drop files from a PC).
    static let inbox = videos.appendingPathComponent("Inbox", isDirectory: true)
    /// Extra content packs (new stages/subjects) imported in the Parent Zone.
    static let packs = documents.appendingPathComponent("Packs", isDirectory: true)
    /// Children, progress and settings.
    static let state = documents.appendingPathComponent("progress.json")
    static let stateBackup = documents.appendingPathComponent("progress-backup.json")

    static let videoExtensions: Set<String> = ["mp4", "m4v", "mov", "3gp", "avi", "mkv"]
    /// Caption / subtitle files (WebVTT and SubRip), e.g. from oak_video_downloader.py.
    static let captionExtensions: Set<String> = ["vtt", "srt"]
    static let mediaExtensions: Set<String> = videoExtensions.union(captionExtensions)

    static func isCaption(_ url: URL) -> Bool { captionExtensions.contains(url.pathExtension.lowercased()) }

    static func prepare() {
        let fm = FileManager.default
        for dir in [videos, inbox, packs] where !fm.fileExists(atPath: dir.path) {
            try? fm.createDirectory(at: dir, withIntermediateDirectories: true)
        }
        // A short guide in the folder the parent sees in the Files app.
        let readme = videos.appendingPathComponent("READ ME.txt")
        if !fm.fileExists(atPath: readme.path) {
            let text = """
            Kids Learn videos
            -----------------
            Put new lesson videos and their caption files (.vtt or .srt) in the "Inbox" folder
            (from the Files app, or from a PC with iTunes/Apple Devices File Sharing), then open
            Kids Learn > Parent Zone > Videos and tap Refresh. Files named like the lesson (for
            example "01 - Naming mammals.mp4" and "01 - Naming mammals.vtt") are matched
            automatically. Matched files are renamed and kept here.
            """
            try? text.write(to: readme, atomically: true, encoding: .utf8)
        }
    }

    /// Lesson keys only use a-z, 0-9, "-" and "_" so they are safe file names.
    static func isSafeKey(_ key: String) -> Bool {
        !key.isEmpty && key.count < 200 && key.allSatisfy { $0.isLetter || $0.isNumber || $0 == "-" || $0 == "_" }
    }

    static func isSafeName(_ name: String) -> Bool {
        !name.isEmpty && !name.contains("/") && !name.contains("\\") && name != "." && name != ".."
    }

    /// A free file name in `dir` based on `name` ("x.mp4", "x (2).mp4", …).
    static func uniqueURL(in dir: URL, name: String) -> URL {
        let fm = FileManager.default
        var url = dir.appendingPathComponent(name)
        let base = (name as NSString).deletingPathExtension
        let ext = (name as NSString).pathExtension
        var n = 2
        while fm.fileExists(atPath: url.path) {
            url = dir.appendingPathComponent(ext.isEmpty ? "\(base) (\(n))" : "\(base) (\(n)).\(ext)")
            n += 1
        }
        return url
    }

    static func fileSize(_ url: URL) -> Int64 {
        ((try? FileManager.default.attributesOfItem(atPath: url.path))?[.size] as? NSNumber)?.int64Value ?? 0
    }
}
