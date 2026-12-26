import UIKit

@MainActor
final class Haptics {
    enum Kind: String { case light, medium, heavy, over }

    private let light, medium, heavy: UIImpactFeedbackGenerator
    private let over: UINotificationFeedbackGenerator
    private var last = Date.distantPast

    /// Since iOS 17.5 a generator belongs to a view; the way without one is deprecated in iOS 27.
    init(view: UIView) {
        if #available(iOS 17.5, *) {
            light = UIImpactFeedbackGenerator(style: .light, view: view)
            medium = UIImpactFeedbackGenerator(style: .medium, view: view)
            heavy = UIImpactFeedbackGenerator(style: .heavy, view: view)
            over = UINotificationFeedbackGenerator(view: view)
        } else {
            light = UIImpactFeedbackGenerator(style: .light)
            medium = UIImpactFeedbackGenerator(style: .medium)
            heavy = UIImpactFeedbackGenerator(style: .heavy)
            over = UINotificationFeedbackGenerator()
        }
    }

    /// The motor needs a moment to wake up. Called when a run begins; after that every beat prepares the next one.
    func prepare() {
        light.prepare()
        medium.prepare()
        heavy.prepare()
    }

    func play(_ kind: Kind) {
        // A row of coins must not turn into a buzz.
        let now = Date()
        if kind == .light && now.timeIntervalSince(last) < 0.045 { return }
        last = now
        switch kind {
        case .light: light.impactOccurred(); light.prepare()
        case .medium: medium.impactOccurred(); medium.prepare()
        case .heavy: heavy.impactOccurred(); heavy.prepare(); over.prepare()
        case .over: over.notificationOccurred(.warning)
        }
    }
}
