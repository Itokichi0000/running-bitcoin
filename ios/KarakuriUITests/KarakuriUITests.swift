import UIKit
import XCTest

/// Plays through the app once and keeps full-screen pictures of it. Every button is looked for under several names; if none is there, a tap goes to the place
/// where it stood on 26 Dec 2026. What the pictures show has to be looked at: the test itself only fails if the app dies or never comes back to the title.
final class KarakuriUITests: XCTestCase {
    @MainActor func testJapanesePortrait() { playThrough(language: "ja", region: "JP", .portrait) }
    @MainActor func testEnglishLandscape() { playThrough(language: "en", region: "US", .landscapeLeft) }

    /// `upright` and `flat`: where to tap if the button is not found, as a share of width and height.
    private struct Control {
        let names: [String]
        let upright: CGVector
        let flat: CGVector
    }
    private let start = Control(names: ["走り出す", "タップで走り出す", "はじめる", "スタート", "Run", "Tap to run", "Start", "Play"], upright: CGVector(dx: 0.5, dy: 0.92), flat: CGVector(dx: 0.12, dy: 0.55))
    private let pause = Control(names: ["一時停止", "ポーズ", "Pause"], upright: CGVector(dx: 0.89, dy: 0.1), flat: CGVector(dx: 0.9, dy: 0.09))
    private let settings = Control(names: ["設定", "Settings"], upright: CGVector(dx: 0.77, dy: 0.1), flat: CGVector(dx: 0.84, dy: 0.09))
    private let home = Control(names: ["はじめの画面へ", "はじめの画面", "タイトルへ", "Title screen", "Back to the title", "Title"], upright: CGVector(dx: 0.4, dy: 0.46), flat: CGVector(dx: 0.76, dy: 0.72))

    private var app: XCUIApplication!
    private var deadline = Date()
    private var flat = false

    @MainActor private func playThrough(language: String, region: String, _ orientation: UIDeviceOrientation) {
        continueAfterFailure = true
        executionTimeAllowance = 300            // the hard limit, counts with: xcodebuild -test-timeouts-enabled YES
        deadline = Date().addingTimeInterval(230)       // the soft one: after that nothing is waited for any more
        flat = orientation.isLandscape
        XCUIDevice.shared.orientation = orientation

        app = XCUIApplication()
        app.launchArguments = ["-AppleLanguages", "(\(language))", "-AppleLocale", "\(language)_\(region)"]
        app.launch()

        // The world is built first: some 10 s on a simulator, 35 s at the very first start after the installation.
        let ready = find(start, within: 90)
        keep("\(language)-1-title")
        XCTAssertNotNil(ready, "the start button did not appear")
        XCTAssertFalse(app.buttons["message.button"].exists, "the app shows its trouble message")

        point(0.5, 0.5).tap()                   // touches the courier
        rest(1.2)
        keep("\(language)-2-touched")

        press(start)
        let begun = Date()
        rest(1.5)
        for (dx, dy) in [(0.0, -1.0), (-1.0, 0.0), (1.0, 0.0), (0.0, 1.0)] {
            swipe(dx, dy)
            rest(0.5)
        }
        rest(6 - Date().timeIntervalSince(begun))
        keep("\(language)-3-running")

        press(pause)                            // if the run is over by now, its panel has the way back as well
        rest(1)
        keep("\(language)-4-pause")

        press(home)
        let back = find(start, within: 60)
        rest(1)
        keep("\(language)-5-title-again")
        XCTAssertNotNil(back, "no way back to the title")

        press(settings)
        rest(1.5)
        keep("\(language)-6-settings")
        XCTAssertEqual(app.state, .runningForeground)
        XCUIDevice.shared.orientation = .portrait
    }

    // MARK: Finding and touching

    /// The first thing on the screen that has one of the names and can be touched: exact names before beginnings, buttons before everything else.
    @MainActor private func find(_ control: Control, within seconds: TimeInterval) -> XCUIElement? {
        let limit = min(Date().addingTimeInterval(seconds), deadline)
        func any(_ comparison: String) -> NSPredicate {
            NSCompoundPredicate(andPredicateWithSubpredicates: [
                NSCompoundPredicate(orPredicateWithSubpredicates: control.names.map { NSPredicate(format: "label \(comparison) %@", $0) }),
                NSPredicate(format: "NOT (label ==[c] %@ OR label ==[c] %@)", "Run on", "Start again"),     // in the pause panel; they begin like the start button
            ])
        }
        let web = app.webViews.firstMatch
        repeat {
            if web.exists {
                for candidate in [web.buttons.matching(any("==[c]")).firstMatch, web.buttons.matching(any("BEGINSWITH[c]")).firstMatch, web.descendants(matching: .any).matching(any("==[c]")).firstMatch]
                where candidate.exists && candidate.isHittable {
                    return candidate
                }
            }
            rest(1)
        } while Date() < limit
        return nil
    }

    @MainActor private func press(_ control: Control) {
        if let button = find(control, within: 4) {
            button.tap()
        } else {
            let place = flat ? control.flat : control.upright
            point(place.dx, place.dy).tap()
        }
    }

    @MainActor private func point(_ x: CGFloat, _ y: CGFloat) -> XCUICoordinate {
        app.coordinate(withNormalizedOffset: CGVector(dx: x, dy: y))
    }

    @MainActor private func swipe(_ dx: CGFloat, _ dy: CGFloat) {
        let from = point(0.5, 0.55)
        from.press(forDuration: 0.02, thenDragTo: from.withOffset(CGVector(dx: dx * 120, dy: dy * 120)), withVelocity: .fast, thenHoldForDuration: 0)
    }

    @MainActor private func rest(_ seconds: TimeInterval) {
        if seconds > 0 { RunLoop.current.run(until: Date().addingTimeInterval(seconds)) }
    }

    @MainActor private func keep(_ name: String) {
        let picture = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        picture.name = name
        picture.lifetime = .keepAlways
        add(picture)
    }
}
