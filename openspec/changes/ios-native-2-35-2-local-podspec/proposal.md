## Why

React Native SDK 2.35.1 must ship with native Video SDK 2.35.2. CocoaPods Trunk became read-only on December 2, 2026, so `VonageClientSDKVideo` 2.35.2 cannot be published there and the iOS dependency cannot be resolved by name. The XCFramework zip for 2.35.2 is available on S3. See VIDCS-5402.

## What Changes

- Add a local podspec named `VonageClientSDKVideo` whose source is the 2.35.2 XCFramework zip on S3. It mirrors the published 2.35.1 podspec (same platform, vendored framework, frameworks, libraries and privacy resource bundle).
- Make `OpentokReactNative.podspec` depend on `VonageClientSDKVideo` 2.35.2 and resolve it through the local podspec.
- Document the extra `Podfile` line that consumer apps need, and add it to the TestApp `Podfile`.
- Android: bump `com.vonage:client-sdk-video` from `2.35.2-alpha.0` to `2.35.2`.
- Record the scope of the workaround and the follow-up for a long-term SPM solution.

## Capabilities

### New Capabilities
- `native-sdk-dependency`: how the React Native SDK resolves the native Video SDK on iOS and Android, including the interim iOS workaround.

### Modified Capabilities

## Impact

- `OpentokReactNative.podspec`, new local podspec under `ios/`, `android/build.gradle`.
- `React-native-TestApp/ios/Podfile`, `README.md` and `ios/README.md` (consumer setup).
- Every iOS consumer of 2.35.1 must add one `Podfile` line. This is a visible setup change for a patch release.
- Not in scope: the SPM migration (spike in PR #295, spec `.kiro/specs/ios-spm-migration`).
