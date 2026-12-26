#!/bin/bash
# The app on a Mac with Xcode. The same steps as plain commands: README.md
#   ios/build.sh sim  ["iPhone 18 Pro"]     build, install and start on a simulator (name or UDID)
#   ios/build.sh test ["iPhone 18 Pro"]     UI test; pictures in ios/build/pictures
#   TEAM=XXXXXXXXXX ios/build.sh archive    ios/build/Karakuri.xcarchive (BUILD=7 sets the build number, else 1)
#   TEAM=XXXXXXXXXX ios/build.sh upload     sends that archive to App Store Connect
# archive and upload, only if Xcode is not signed in to the account: KEY_PATH=/absolute/AuthKey_ID.p8 KEY_ID=... KEY_ISSUER=...
set -euo pipefail
cd "$(dirname "$0")"

PROJECT=(-project Karakuri.xcodeproj -scheme Karakuri)
ID=com.karakuricourier.app
DATA=build/DerivedData
ARCHIVE=build/Karakuri.xcarchive

fail() { echo "build.sh: $*" >&2; exit 1; }

device() {
  NAME=${1:-iPhone 18 Pro}
  if [[ $NAME =~ ^[0-9A-Fa-f]{8}(-[0-9A-Fa-f]{4}){3}-[0-9A-Fa-f]{12}$ ]]; then DESTINATION="platform=iOS Simulator,id=$NAME"; else DESTINATION="platform=iOS Simulator,name=$NAME"; fi
}

signing() {
  [[ -n ${TEAM:-} ]] || fail "TEAM is missing (the ten characters of the team id)"
  SIGNING=(-allowProvisioningUpdates)
  if [[ -n ${KEY_PATH:-}${KEY_ID:-}${KEY_ISSUER:-} ]]; then
    [[ -n ${KEY_PATH:-} && -n ${KEY_ID:-} && -n ${KEY_ISSUER:-} ]] || fail "KEY_PATH, KEY_ID and KEY_ISSUER belong together"
    [[ $KEY_PATH == /* && -f $KEY_PATH ]] || fail "KEY_PATH must be the absolute path of the .p8 file"
    SIGNING+=(-authenticationKeyPath "$KEY_PATH" -authenticationKeyID "$KEY_ID" -authenticationKeyIssuerID "$KEY_ISSUER")
  fi
}

[[ -f ../index.html ]] || fail "index.html is missing in the repository (node tools/build.mjs)"

case ${1:-} in
  sim)
    device "${2:-}"
    xcodebuild "${PROJECT[@]}" -configuration Debug -destination "$DESTINATION" -derivedDataPath "$DATA" build
    xcrun simctl bootstatus "$NAME" -b
    open -a DeviceHub 2>/dev/null || open -a Simulator 2>/dev/null || true       # only to look at it: since Xcode 27 the window is Device Hub, before that Simulator
    xcrun simctl install "$NAME" "$DATA/Build/Products/Debug-iphonesimulator/Karakuri.app"
    xcrun simctl launch "$NAME" "$ID"
    ;;
  test)
    device "${2:-}"
    rm -rf build/test.xcresult build/pictures
    code=0
    xcodebuild "${PROJECT[@]}" -destination "$DESTINATION" -derivedDataPath "$DATA" -resultBundlePath build/test.xcresult \
      -test-timeouts-enabled YES -maximum-test-execution-time-allowance 600 test || code=$?
    xcrun xcresulttool export attachments --path build/test.xcresult --output-path build/pictures
    exit "$code"
    ;;
  archive)
    signing
    rm -rf "$ARCHIVE"
    xcodebuild "${PROJECT[@]}" -configuration Release -destination 'generic/platform=iOS' -archivePath "$ARCHIVE" \
      "${SIGNING[@]}" DEVELOPMENT_TEAM="$TEAM" CURRENT_PROJECT_VERSION="${BUILD:-1}" archive
    ;;
  upload)
    signing
    [[ -d $ARCHIVE ]] || fail "no archive yet: ios/build.sh archive"
    xcodebuild -exportArchive -archivePath "$ARCHIVE" -exportPath build/export -exportOptionsPlist ExportOptions.plist "${SIGNING[@]}"
    ;;
  *)
    sed -n '2,7p' build.sh
    exit 2
    ;;
esac
