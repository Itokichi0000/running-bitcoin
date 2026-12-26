import UIKit
import WebKit

/// The whole app: one web view with the game's page, edge to edge.
final class GameViewController: UIViewController {
    private let page = PageSchemeHandler()
    private let content = WKUserContentController()
    private let records = RecordStore()
    private let curtain = CurtainView()
    private lazy var haptics = Haptics(view: view)
    private lazy var webView = makeWebView()

    /// The page says so with RBNative.playing(...).
    private var playing = false { didSet { if playing != oldValue { playingChanged() } } }
    private var active = false
    private var inBackground = false

    // The page runs in a process of its own, which iOS ends when memory is short.
    private var losses = 0
    private var loadedAt = Date()
    private var loadWhenBack = false

    // MARK: Full screen

    override var prefersStatusBarHidden: Bool { true }
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .all }
    /// The first swipe from an edge belongs to the game, only the second one to iOS. That does not work at the lower edge while the
    /// home indicator hides itself, so during a run it stays (dimmed by iOS), and everywhere else it may go.
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { .all }
    override var prefersHomeIndicatorAutoHidden: Bool { !playing }
    /// No undo and copy gestures with three fingers.
    override var editingInteractionConfiguration: UIEditingInteractionConfiguration { .none }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = Look.lacquer
        for child in [webView, curtain] {
            child.frame = view.bounds
            child.autoresizingMask = [.flexibleWidth, .flexibleHeight]
            view.addSubview(child)
        }
        curtain.onButton = { [weak self] in
            self?.losses = 0
            self?.load()
        }
        Keepsake.clear()
        load()
    }

    private func makeWebView() -> WKWebView {
        content.add(WeakMessageHandler(self), name: Bridge.name)

        let configuration = WKWebViewConfiguration()
        configuration.userContentController = content
        configuration.setURLSchemeHandler(page, forURLScheme: PageSchemeHandler.scheme)
        configuration.allowsInlineMediaPlayback = true
        configuration.mediaTypesRequiringUserActionForPlayback = []
        configuration.allowsAirPlayForMediaPlayback = false
        configuration.allowsPictureInPictureMediaPlayback = false
        configuration.dataDetectorTypes = []
        configuration.defaultWebpagePreferences.preferredContentMode = .mobile
        configuration.preferences.isTextInteractionEnabled = false
        configuration.preferences.javaScriptCanOpenWindowsAutomatically = false
        configuration.preferences.isFraudulentWebsiteWarningEnabled = false     // would ask a server; there is no foreign page here

        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.allowsLinkPreview = false
        webView.allowsBackForwardNavigationGestures = false
        webView.isOpaque = false                                                // else it is white until the page has painted
        webView.backgroundColor = Look.lacquer
        webView.underPageBackgroundColor = Look.lacquer
        webView.scrollView.backgroundColor = Look.lacquer
        webView.scrollView.contentInsetAdjustmentBehavior = .never              // the page asks for the safe area itself: env(safe-area-inset-*)
        webView.scrollView.isScrollEnabled = false
        webView.scrollView.bounces = false
        webView.scrollView.bouncesZoom = false
        webView.scrollView.showsVerticalScrollIndicator = false
        webView.scrollView.showsHorizontalScrollIndicator = false
        #if DEBUG
        webView.isInspectable = true
        #endif
        return webView
    }

    // MARK: Loading

    private func load() {
        loadWhenBack = false
        playing = false
        loadedAt = Date()
        curtain.showNothing()
        // Written anew each time, so that it carries the records as they are now.
        content.removeAllUserScripts()
        content.addUserScript(WKUserScript(source: Bridge.script(records: records.json), injectionTime: .atDocumentStart, forMainFrameOnly: true))
        webView.load(URLRequest(url: PageSchemeHandler.home))
    }

    private func pageLost() {
        playing = false
        curtain.showNothing()
        // Behind other apps that is the normal way of iOS to get memory back: not a fault, and no hurry.
        guard !inBackground else { loadWhenBack = true; return }
        if Date().timeIntervalSince(loadedAt) > 120 { losses = 0 }
        losses += 1
        if losses <= 3 { load() } else { curtain.showMessage() }
    }

    // MARK: Life of the scene

    func willEnterForeground() {
        inBackground = false
        if loadWhenBack { load() }
    }

    func didBecomeActive() {
        active = true
        updateIdleTimer()
        // After a call or Siri the sound stands in the state "interrupted". The page asks for it again at every "focus" (src/audio/audio.js).
        tellPage("focus")
    }

    func willResignActive() {
        active = false
        updateIdleTimer()
        // Control Centre, a call, the app switcher: the page still counts as visible, but nobody plays. "blur" opens the pause panel.
        tellPage("blur")
        saveRecords()
    }

    func didEnterBackground() {
        inBackground = true
        saveRecords()
    }

    private func tellPage(_ event: String) {
        webView.evaluateJavaScript("window.dispatchEvent(new Event('\(event)')); null", completionHandler: nil)
    }

    private func saveRecords() {
        let time = BackgroundTime(name: "records")
        webView.evaluateJavaScript(Bridge.readRecords) { [records] result, _ in
            if let json = result as? String { records.save(json) }
            time.end()
        }
    }

    private func playingChanged() {
        if playing { haptics.prepare() }
        updateIdleTimer()
        setNeedsUpdateOfHomeIndicatorAutoHidden()
        setNeedsUpdateOfScreenEdgesDeferringSystemGestures()
    }

    private func updateIdleTimer() {
        UIApplication.shared.isIdleTimerDisabled = playing && active
    }

    // MARK: The picture of a run

    private func share(_ dataURL: String, name: String) {
        guard presentedViewController == nil else { return }
        Task { [weak self] in
            let file = await Task.detached(priority: .userInitiated) { Keepsake.write(dataURL, name: name) }.value
            if let file { self?.offer(file) }
        }
    }

    private func offer(_ file: URL) {
        guard presentedViewController == nil else { return }
        let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
        if let popover = sheet.popoverPresentationController {      // iPad
            popover.sourceView = view
            popover.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 0, height: 0)
            popover.permittedArrowDirections = []
        }
        present(sheet, animated: true)
    }
}

// MARK: - What the page calls (Bridge.js)

extension GameViewController: WKScriptMessageHandler {
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, let body = message.body as? [String: Any] else { return }
        switch body["call"] as? String {
        case "haptic":
            if let kind = (body["kind"] as? String).flatMap(Haptics.Kind.init(rawValue:)) { haptics.play(kind) }
        case "playing":
            playing = body["on"] as? Bool ?? false
        case "share":
            if let data = body["data"] as? String { share(data, name: body["name"] as? String ?? "") }
        default:
            break
        }
    }
}

// MARK: - Nothing but the one page

extension GameViewController: WKNavigationDelegate, WKUIDelegate {
    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction) async -> WKNavigationActionPolicy {
        PageSchemeHandler.isHome(navigationAction.request.url) ? .allow : .cancel
    }

    func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) {
        playing = false                     // also when the page loads itself again, for another language or picture quality
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        webView.scrollView.pinchGestureRecognizer?.isEnabled = false
        for part in webView.scrollView.subviews {
            for case let drag as UIDragInteraction in part.interactions { drag.isEnabled = false }
        }
        webView.becomeFirstResponder()      // keys of a keyboard reach the page before the first touch
        curtain.lift()
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: any Error) {
        failed(error)
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: any Error) {
        failed(error)
    }

    private func failed(_ error: any Error) {
        // Only a load that broke off counts, not one that was replaced (-999) or refused by decidePolicyFor (102).
        let code = (error as NSError).code
        if code != NSURLErrorCancelled && code != 102 { curtain.showMessage() }
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        pageLost()
    }

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        nil
    }

    func webView(_ webView: WKWebView, contextMenuConfigurationFor elementInfo: WKContextMenuElementInfo) async -> UIContextMenuConfiguration? {
        nil
    }
}

/// WKUserContentController keeps its handler for ever; this one lets go of the controller.
private final class WeakMessageHandler: NSObject, WKScriptMessageHandler {
    private weak var target: (any WKScriptMessageHandler)?
    init(_ target: any WKScriptMessageHandler) { self.target = target }
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.userContentController(userContentController, didReceive: message)
    }
}

/// A few seconds to finish something after the app has gone to the background.
@MainActor
private final class BackgroundTime {
    private var id = UIBackgroundTaskIdentifier.invalid
    init(name: String) {
        id = UIApplication.shared.beginBackgroundTask(withName: name) { [weak self] in self?.end() }
    }
    func end() {
        guard id != .invalid else { return }
        UIApplication.shared.endBackgroundTask(id)
        id = .invalid
    }
}
