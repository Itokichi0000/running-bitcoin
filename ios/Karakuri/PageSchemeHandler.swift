import Foundation
import WebKit

/// karakuri://app/index.html, the game's page from the bundle. A scheme of its own instead of file:// gives the page a stable origin, and with it a localStorage that lasts.
@MainActor
final class PageSchemeHandler: NSObject, WKURLSchemeHandler {
    static let scheme = "karakuri"
    static let home = URL(string: "karakuri://app/index.html")!

    /// Everything the page needs is inside of it. Whatever would go out into the net is refused by WebKit itself.
    private static let policy = [
        "default-src 'none'", "script-src 'unsafe-inline' blob:", "worker-src blob:", "style-src 'unsafe-inline'", "img-src data: blob:",
        "font-src data: blob:", "media-src data: blob:", "connect-src data: blob:", "base-uri 'none'", "form-action 'none'",
    ].joined(separator: "; ")

    private var running: Set<ObjectIdentifier> = []

    static func isHome(_ url: URL?) -> Bool {
        url?.scheme == scheme && url?.host == home.host && url?.path == home.path
    }

    func webView(_ webView: WKWebView, start urlSchemeTask: any WKURLSchemeTask) {
        let id = ObjectIdentifier(urlSchemeTask)
        running.insert(id)
        defer { running.remove(id) }

        guard let url = urlSchemeTask.request.url, Self.isHome(url),
              let file = Bundle.main.url(forResource: "index", withExtension: "html"),
              let html = try? Data(contentsOf: file, options: .mappedIfSafe),
              let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: [
                  "Content-Type": "text/html; charset=utf-8",
                  "Content-Length": String(html.count),
                  "Content-Security-Policy": Self.policy,
                  "Cache-Control": "no-store",
              ])
        else {
            urlSchemeTask.didFailWithError(URLError(.fileDoesNotExist))
            return
        }
        // A task that WebKit has stopped must not be answered any more: that raises an exception.
        if running.contains(id) { urlSchemeTask.didReceive(response) }
        if running.contains(id) { urlSchemeTask.didReceive(html) }
        if running.contains(id) { urlSchemeTask.didFinish() }
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: any WKURLSchemeTask) {
        running.remove(ObjectIdentifier(urlSchemeTask))
    }
}
