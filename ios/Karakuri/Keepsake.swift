import Foundation

/// The picture of a run on its way from the page (a data URL) to the share sheet (a file).
enum Keepsake {
    private static let limit = 30_000_000
    private static let head = "data:image/png;base64,"
    private static let signature: [UInt8] = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]
    private static var folder: URL { FileManager.default.temporaryDirectory.appendingPathComponent("keepsake", isDirectory: true) }

    /// Nil for everything that is not a PNG below 30 MB.
    static func write(_ dataURL: String, name: String) -> URL? {
        guard dataURL.utf8.count < limit, dataURL.hasPrefix(head),
              let png = Data(base64Encoded: String(dataURL.dropFirst(head.count))), png.starts(with: signature)
        else { return nil }
        clear()
        do {
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            let file = folder.appendingPathComponent(clean(name)).appendingPathExtension("png")
            try png.write(to: file, options: .atomic)
            return file
        } catch {
            return nil
        }
    }

    /// The last picture stays until the next one or the next start: an app that got it may still be reading.
    static func clear() {
        try? FileManager.default.removeItem(at: folder)
    }

    private static func clean(_ name: String) -> String {
        let base = name.lowercased().hasSuffix(".png") ? String(name.dropLast(4)) : name
        let kept = String(base.filter { $0.isLetter || $0.isNumber || $0 == "-" || $0 == "_" }.prefix(60))
        return kept.isEmpty ? "karakuri-courier" : kept
    }
}
