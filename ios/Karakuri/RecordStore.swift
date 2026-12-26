import Foundation

/// A copy of what the game has written into localStorage (its keys begin with hikyaku- and rb-), in UserDefaults: web storage may be cleared by the system.
/// It stays on the device like the original.
struct RecordStore {
    private let key = "records"

    var json: String? { UserDefaults.standard.string(forKey: key) }

    func save(_ json: String) {
        // Empty means that the page was not ready or the storage is gone. Then the old copy is the better one.
        guard json.utf8.count < 200_000,
              let values = try? JSONSerialization.jsonObject(with: Data(json.utf8)) as? [String: String], !values.isEmpty
        else { return }
        UserDefaults.standard.set(json, forKey: key)
    }
}
