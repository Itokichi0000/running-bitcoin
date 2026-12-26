import UIKit

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    private let game = GameViewController()

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: scene)
        window.backgroundColor = Look.lacquer
        window.rootViewController = game
        window.makeKeyAndVisible()
        self.window = window
    }

    func sceneWillEnterForeground(_ scene: UIScene) { game.willEnterForeground() }
    func sceneDidBecomeActive(_ scene: UIScene) { game.didBecomeActive() }
    func sceneWillResignActive(_ scene: UIScene) { game.willResignActive() }
    func sceneDidEnterBackground(_ scene: UIScene) { game.didEnterBackground() }
}
