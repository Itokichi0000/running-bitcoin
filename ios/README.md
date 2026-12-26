# からくり飛脚 for iPhone and iPad

A thin shell around the game's page: one `WKWebView`, edge to edge, that shows the repository's `index.html`. Swift, UIKit, no packages, no analytics, no network. Needs Xcode 26 or newer; runs from iOS 17.

`index.html` is not copied into this folder. The project refers to `../index.html` and puts it into the app at build time. After a change of the game: `node tools/build.mjs`, then build the app again.

| | |
|---|---|
| `Karakuri/GameViewController.swift` | web view, life cycle, gestures at the edges, what happens when iOS ends the page |
| `Karakuri/PageSchemeHandler.swift` | serves the page as `karakuri://app/index.html` and forbids it everything outside |
| `Karakuri/Bridge.js`, `Bridge.swift` | `window.RBNative`, the language of the app, the second copy of the records; tells the page how much memory the device has |
| `Karakuri/RecordStore.swift` | that copy, in UserDefaults |
| `Karakuri/Haptics.swift`, `Keepsake.swift`, `CurtainView.swift` | vibration, the picture for the share sheet, the message when nothing else helps |
| `KarakuriUITests` | plays through once in Japanese and once in English, keeps full-screen pictures |
| `store/` | texts and answers for App Store Connect |

## What the page can call

`window.RBNative` is there before the first script of the page. In a browser it is missing, so call it with `?.`

* `haptic('light' | 'medium' | 'heavy' | 'over')`
* `share(dataURL, name)`: opens the share sheet; anything but a PNG data URL below 30 MB is ignored
* `playing(true | false)`: a run is going on. The screen stays awake, and the first swipe up from the lower edge belongs to the game

The app sends the page two events: `blur` on `window` when Control Centre, a call or the app switcher comes (the game opens its pause panel), and `focus` when the player is back (the sound asks to go on).

## Build

`build.sh` has the steps `sim`, `test`, `archive` and `upload`; run it without a word for help. The same as plain commands, from the root of the repository:

On a simulator:

```sh
xcodebuild -project ios/Karakuri.xcodeproj -scheme Karakuri -configuration Debug -destination 'platform=iOS Simulator,name=iPhone 18 Pro' -derivedDataPath ios/build/DerivedData build
xcrun simctl bootstatus 'iPhone 18 Pro' -b
xcrun simctl install 'iPhone 18 Pro' ios/build/DerivedData/Build/Products/Debug-iphonesimulator/Karakuri.app
xcrun simctl launch 'iPhone 18 Pro' com.karakuricourier.app
```

To look at it: `open -a DeviceHub` (Xcode 27; before that `open -a Simulator`). A picture without a window: `xcrun simctl io 'iPhone 18 Pro' screenshot picture.png`.

UI test, and its pictures as files (the names are in `manifest.json`):

```sh
rm -rf ios/build/test.xcresult ios/build/pictures
xcodebuild -project ios/Karakuri.xcodeproj -scheme Karakuri -destination 'platform=iOS Simulator,name=iPhone 18 Pro' -derivedDataPath ios/build/DerivedData -resultBundlePath ios/build/test.xcresult -test-timeouts-enabled YES -maximum-test-execution-time-allowance 300 test
xcrun xcresulttool export attachments --path ios/build/test.xcresult --output-path ios/build/pictures
```

Archive for TestFlight. `XXXXXXXXXX` is the team id; it is not kept in the project:

```sh
xcodebuild -project ios/Karakuri.xcodeproj -scheme Karakuri -configuration Release -destination 'generic/platform=iOS' -archivePath ios/build/Karakuri.xcarchive -allowProvisioningUpdates DEVELOPMENT_TEAM=XXXXXXXXXX CURRENT_PROJECT_VERSION=1 archive
```

If this stops with "Your team has no devices from which to generate a provisioning profile": register one device with the team (plug it in, or enter its identifier on the developer website). Or archive without a signature, `CODE_SIGNING_ALLOWED=NO` in place of `-allowProvisioningUpdates`, and put the team id as `teamID` into `ExportOptions.plist`; the upload then signs the app.

Upload. The app record has to exist in App Store Connect first (`store/`). Xcode counts the build number up by itself:

```sh
xcodebuild -exportArchive -archivePath ios/build/Karakuri.xcarchive -exportPath ios/build/export -exportOptionsPlist ios/ExportOptions.plist -allowProvisioningUpdates
```

If Xcode is not signed in to the account, both commands take an App Store Connect API key (team key, role Admin):

```sh
-authenticationKeyPath /absolute/path/AuthKey_XXXXXXXXXX.p8 -authenticationKeyID XXXXXXXXXX -authenticationKeyIssuerID xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
```

## Good to know

* The build should have no warnings, apart from a possible line "Metadata extraction skipped. No AppIntents.framework dependency found", which means nothing here. "Nearly matches optional requirement" would mean that a delegate method is never called.
* The home indicator hides itself only outside a run. Hiding it and giving the first swipe at the lower edge to the game do not work together, according to Unity's documentation and other developers.
* The sound follows the ring/silent switch, like most games on the iPhone.
* A Debug build can be opened in Safari: Develop > the device > からくり飛脚.
* When iOS ends the page's process for lack of memory, the app loads it again, three times in a row at most. After that it shows a message with a button.
