import Foundation

/// Bridge.js makes window.RBNative before the first script of the page runs. Here it gets its settings.
enum Bridge {
    static let name = "karakuri"
    static let readRecords = "window.__karakuriRecords ? window.__karakuriRecords() : null"

    /// Gigabytes as on the box: iOS keeps a little for itself and reports 3.7 or so for 4.
    private static var memory: Int { Int((Double(ProcessInfo.processInfo.physicalMemory) / 1_073_741_824).rounded(.up)) }

    /// `records`: what RecordStore has kept, put back only if the web storage is empty.
    static func script(records: String?) -> String {
        // The language that iOS has chosen for this app, so that page, icon and dialogs always speak the same one.
        let japanese = Bundle.main.preferredLocalizations.first?.hasPrefix("ja") ?? false
        var settings = ["handler": name, "language": japanese ? "ja-JP" : "en-US"]
        settings["records"] = records
        settings["memory"] = String(memory)
        guard let file = Bundle.main.url(forResource: "Bridge", withExtension: "js"),
              let source = try? String(contentsOf: file, encoding: .utf8),
              let data = try? JSONSerialization.data(withJSONObject: settings)
        else {
            assertionFailure("Bridge.js is missing in the bundle")
            return ""
        }
        return source + "(" + String(decoding: data, as: UTF8.self) + ");"
    }
}
