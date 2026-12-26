# Answers for the forms in App Store Connect

As of 26 December 2026. **None of this is needed for internal TestFlight**, except the encryption key in Info.plist. It is ready for a later release. Check the answers against the app before they are sent: they describe the game as it was on that day.

## Encryption (needed for every build)

`ITSAppUsesNonExemptEncryption` = `NO` in Info.plist. The game makes no connections and has no cryptography of its own. Without the key the build waits as "Missing Compliance" until somebody answers the question on the website.

## App privacy

"Do you or your third-party partners collect data from this app?": **No, we do not collect data from this app.**
Why: records and settings stay in the storage of the web view on the device; no server, no ads, no analytics. This stops being true as soon as anything is sent anywhere, crash services included. What Apple itself collects for TestFlight does not have to be declared.
A public address with the privacy policy is required for the App Store (text in `texts.ja.md` and `texts.en.md`), and guideline 5.1.1(i) also asks for a link inside the app.

## Age rating

| Question | Answer | Why |
|---|---|---|
| Parental controls, age assurance | No | |
| Unrestricted web access | No | only holds while the app shows nothing but its own page |
| User-generated content, social media, messaging and chat | No | the share sheet hands over one picture, nothing is published in the app |
| Shared location (new since 19 November 2026) | No | |
| Advertising | No | |
| Profanity or crude humor | None | |
| Horror or fear themes | None | |
| Alcohol, tobacco, or drug use or references | **Infrequent** | nobody drinks, but there are sake shops, a brewery, signs with 酒, and sake barrels as obstacles |
| Dating and relationships (new since 19 November 2026) | None | |
| Medical information, health or wellness topics | None | |
| Mature or suggestive themes, sexual content, nudity | None | |
| Cartoon or fantasy violence | **Infrequent** | the doll runs into barrels and falls; nobody fights, no blood |
| Realistic violence, graphic violence | None | |
| Guns or other weapons | None | the stall 射的 (shooting gallery) shows only its prizes |
| Gambling, simulated gambling, loot boxes | None | coins are found on the way, nothing is drawn by lot |
| Contests | None | only one's own records |
| Made for Kids | No | |

Result by Apple's table: **13+**, because of the sake alone; without it 9+. Answering "None" for alcohol can be argued (the definition speaks of consumption), but Infrequent is the honest side to err on. The owner decides.

## Other fields for a release

| Field | Value |
|---|---|
| Category | Games; subcategories Action, Casual |
| Price | free |
| Content rights | contains third-party content with the rights to it: three.js (MIT), fonts (SIL Open Font License) |
| Copyright | (year and name of the owner) |
| Support URL | (public page with a way to get in touch, required) |
| Countries | leave out China mainland (games need an approval number) and Vietnam (games need a licence) |
| EU trader status | the owner has to judge this for himself and declare it; a trader's address, phone and mail are shown in the store in the EU |
| Accessibility labels | leave empty until somebody has tested them; voluntary for now |

## Notes for App Review (English, for a release or for external testers)

Karakuri Courier is an endless runner. The whole game is inside the app: it loads nothing from the internet and works in airplane mode. There is no account and no sign-in.

How to play: tap the start button on the title. Swipe up to jump, down to slide, left or right to change boat. The button at the top right pauses; settings and the way back to the title are there. A run ends when he is hit and has too few coins.

About the theme: the story plays with the idea of a chain of blocks. The coins are play coins without any value. They cannot be bought, sold, exchanged or withdrawn. The app has no wallet, no exchange and no payments, and it does not mine: "The Great Mill" (採掘堂) is a place in the game, and the shop signs that offer to change money are scenery.

What the app uses of the device: haptic feedback, the share sheet for the picture of a run, and keeping the screen awake during a run.
