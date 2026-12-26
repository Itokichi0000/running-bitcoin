import UIKit

enum Look {
    static let lacquer = UIColor(red: 0x0F / 255, green: 0x0B / 255, blue: 0x0A / 255, alpha: 1)       // the page's own background
    static let paper = UIColor(red: 0xF0 / 255, green: 0xE6 / 255, blue: 0xD0 / 255, alpha: 1)
    static let vermilion = UIColor(red: 0xB8 / 255, green: 0x2F / 255, blue: 0x1B / 255, alpha: 1)
}

/// Hangs before the web view while there is nothing to see: plain while the page loads (with a sign of life if that takes long, as reported for the very first start on iOS 27), with a message when it could not be kept running.
final class CurtainView: UIView {
    var onButton: () -> Void = {}
    private let message = UIStackView()
    private let waiting = UIActivityIndicatorView(style: .large)

    override init(frame: CGRect) {
        super.init(frame: frame)
        backgroundColor = Look.lacquer

        let title = label("message.title", .title2, Look.paper)
        title.accessibilityTraits = .header
        let text = label("message.text", .body, Look.paper.withAlphaComponent(0.8))

        var style = UIButton.Configuration.filled()
        style.title = NSLocalizedString("message.button", comment: "")
        style.baseBackgroundColor = Look.vermilion
        style.baseForegroundColor = .white
        style.contentInsets = NSDirectionalEdgeInsets(top: 14, leading: 28, bottom: 14, trailing: 28)
        let button = UIButton(configuration: style, primaryAction: UIAction { [weak self] _ in self?.onButton() })
        button.accessibilityIdentifier = "message.button"

        message.axis = .vertical
        message.alignment = .center
        message.spacing = 16
        message.isHidden = true
        for part in [title, text, button] { message.addArrangedSubview(part) }
        message.setCustomSpacing(28, after: text)
        message.translatesAutoresizingMaskIntoConstraints = false
        addSubview(message)
        waiting.color = Look.paper.withAlphaComponent(0.6)
        waiting.translatesAutoresizingMaskIntoConstraints = false
        addSubview(waiting)
        NSLayoutConstraint.activate([
            waiting.centerXAnchor.constraint(equalTo: centerXAnchor),
            waiting.centerYAnchor.constraint(equalTo: centerYAnchor),
            message.centerXAnchor.constraint(equalTo: centerXAnchor),
            message.centerYAnchor.constraint(equalTo: centerYAnchor),
            message.widthAnchor.constraint(lessThanOrEqualToConstant: 420),
            message.leadingAnchor.constraint(greaterThanOrEqualTo: safeAreaLayoutGuide.leadingAnchor, constant: 24),
        ])
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError("not from a storyboard") }

    func showNothing() {
        message.isHidden = true
        show()
        waiting.layer.removeAllAnimations()
        waiting.alpha = 0
        waiting.startAnimating()
        UIView.animate(withDuration: 0.6, delay: 2, options: [], animations: { self.waiting.alpha = 1 }, completion: nil)
    }

    func showMessage() {
        waiting.stopAnimating()
        message.isHidden = false
        show()
        UIAccessibility.post(notification: .screenChanged, argument: message)
    }

    func lift() {
        guard message.isHidden else { return }
        UIView.animate(withDuration: 0.25, animations: { self.alpha = 0 }, completion: { [weak self] done in
            if done {
                self?.isHidden = true
                self?.waiting.stopAnimating()
            }
        })
    }

    private func show() {
        layer.removeAllAnimations()
        alpha = 1
        isHidden = false
    }

    private func label(_ key: String, _ size: UIFont.TextStyle, _ color: UIColor) -> UILabel {
        let label = UILabel()
        label.text = NSLocalizedString(key, comment: "")
        label.font = .preferredFont(forTextStyle: size)
        label.adjustsFontForContentSizeCategory = true
        label.textColor = color
        label.textAlignment = .center
        label.numberOfLines = 0
        return label
    }
}
