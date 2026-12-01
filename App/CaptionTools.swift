import AVFoundation
import CoreMedia

/// One caption line: shown from `start` to `end` seconds.
struct Cue {
    let start: Double
    let end: Double
    let text: String

    /// Cues arrive from the page already parsed (Web/js/captions.js): [{s, e, t}].
    static func list(from value: Any?) -> [Cue] {
        guard let items = value as? [[String: Any]] else { return [] }
        return items.compactMap { item in
            guard let s = (item["s"] as? NSNumber)?.doubleValue,
                  let e = (item["e"] as? NSNumber)?.doubleValue,
                  let t = item["t"] as? String, !t.isEmpty else { return nil }
            return Cue(start: s, end: max(e, s + 0.5), text: t)
        }.sorted { $0.start < $1.start }
    }
}

enum CaptionTools {
    /// Some downloaded MP4s carry their captions inside the file (an MP4 "mov_text"/tx3g
    /// subtitle track). This reads that track and returns it as WebVTT text, or nil.
    static func extractEmbedded(from url: URL) -> String? {
        let asset = AVURLAsset(url: url)
        let tracks = asset.tracks(withMediaType: .subtitle) + asset.tracks(withMediaType: .text)
            + asset.tracks(withMediaType: .closedCaption)
        guard let track = tracks.first, let reader = try? AVAssetReader(asset: asset) else { return nil }
        let output = AVAssetReaderTrackOutput(track: track, outputSettings: nil)
        output.alwaysCopiesSampleData = false
        guard reader.canAdd(output) else { return nil }
        reader.add(output)
        guard reader.startReading() else { return nil }

        var cues: [Cue] = []
        while let sample = output.copyNextSampleBuffer() {
            let start = CMSampleBufferGetPresentationTimeStamp(sample).seconds
            let duration = CMSampleBufferGetDuration(sample).seconds
            guard start.isFinite, let block = CMSampleBufferGetDataBuffer(sample) else { continue }
            let length = CMBlockBufferGetDataLength(block)
            guard length > 2 else { continue }
            var bytes = [UInt8](repeating: 0, count: length)
            guard CMBlockBufferCopyDataBytes(block, atOffset: 0, dataLength: length, destination: &bytes) == kCMBlockBufferNoErr else { continue }
            // tx3g sample: 2-byte big-endian text length, then UTF-8 text (style boxes may follow).
            let textLength = Int(bytes[0]) << 8 | Int(bytes[1])
            guard textLength > 0, textLength + 2 <= bytes.count else { continue }
            guard let text = String(bytes: bytes[2..<(2 + textLength)], encoding: .utf8)?
                .trimmingCharacters(in: .whitespacesAndNewlines), !text.isEmpty else { continue }
            let end = start + (duration.isFinite && duration > 0 ? duration : 2)
            cues.append(Cue(start: start, end: end, text: text))
        }
        guard reader.status != .failed, !cues.isEmpty else { return nil }
        return webVTT(cues)
    }

    static func webVTT(_ cues: [Cue]) -> String {
        var out = "WEBVTT\n\n"
        for (i, cue) in cues.enumerated() {
            out += "\(i + 1)\n\(stamp(cue.start)) --> \(stamp(cue.end))\n\(cue.text)\n\n"
        }
        return out
    }

    private static func stamp(_ seconds: Double) -> String {
        let ms = Int((max(0, seconds) * 1000).rounded())
        return String(format: "%02d:%02d:%02d.%03d", ms / 3_600_000, (ms / 60_000) % 60, (ms / 1000) % 60, ms % 1000)
    }
}
