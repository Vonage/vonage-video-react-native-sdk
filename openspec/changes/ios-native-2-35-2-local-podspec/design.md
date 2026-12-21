## Context

`OpentokReactNative.podspec` declares `s.dependency 'VonageClientSDKVideo', '2.35.1'`, which CocoaPods resolves from Trunk. Native 2.35.2 is not on Trunk. The zip `https://s3.us-east-1.amazonaws.com/artifact.tokbox.com/rel/otkit-ios-sdk-xcframework/vonage-ios-sdk-2.35.2.zip` contains only `OpenTok.xcframework` (device and simulator slices, with `module.modulemap` and `PrivacyInfo.xcprivacy`). The published 2.35.1 podspec uses the same layout with the 2.35.1 zip.

Android already builds from Maven, so only the version string changes.

## Goals / Non-Goals

**Goals:**
- iOS consumers can install and build native 2.35.2 with CocoaPods and one documented `Podfile` line.
- The Swift/ObjC sources do not change.

**Non-Goals:**
- Migrating to SPM (see `.kiro/specs/ios-spm-migration`).
- Automating the `Podfile` edit for Expo (`app.plugin.js`).
- Changing the CI or publish workflows.

## Decisions

1. **Separate podspec named `VonageClientSDKVideo`, shipped in the npm package.** The wrapper keeps `s.dependency 'VonageClientSDKVideo', '2.35.2'` and CocoaPods resolves the name from the `Podfile` entry that points to the local podspec. Alternatives: (a) vendor the zip inside the wrapper podspec with `prepare_command`: it does not run for `:path` pods, which is how autolinked pods are installed. (b) Commit the XCFramework into the repo: the zip is 26 MB and it would be copied in every npm package. (c) Rename the pod: it would change the lockfile entry and the Xcode module setup for no gain.
2. **Podspec location: `ios/podspecs/VonageClientSDKVideo.podspec`.** React Native autolinking looks for the library podspec in the package root. A second root podspec could be picked instead of `OpentokReactNative.podspec`. `ios/` is already in `package.json` `files`, so no packaging change is needed. The clean-app test confirms autolinking still picks the right podspec.
3. **Consumer line:** `pod 'VonageClientSDKVideo', :podspec => '../node_modules/@vonage/client-sdk-video-react-native/ios/podspecs/VonageClientSDKVideo.podspec'` (path differs for `opentok-react-native`). It must be placed in the app target before `use_native_modules!` resolves the wrapper. Apps that already pin `VonageClientSDKVideo` in their `Podfile` must replace that line.
4. **Zip checksum.** CocoaPods supports `:sha256` for http sources. The podspec pins the sha256 of the zip (`d1e56c899b43b2ce62a85ebcf6a35826c972c9449b943c93c46029ea8127b4d9`, measured on the downloaded file) so a changed object on S3 fails the install.

## Risks / Trade-offs

- [Every iOS consumer must edit their `Podfile`] → Document it in README and release notes; the install fails with a clear "dependency not found" message if missed.
- [The S3 object could change or be removed] → The sha256 pin turns a silent change into a failed install; the follow-up is the SPM or Trunk-free distribution plan.
- [The local podspec can drift from the published pod layout] → The compatibility requirement compares the two podspecs in the review.
- [The `opentok-react-native` package path in the `Podfile` line differs] → Document both paths.

## Migration Plan

Release 2.35.1 with the workaround. When native SPM or another supported distribution is available, remove the local podspec and the `Podfile` line and restore a plain dependency. Rollback: revert to the 2.35.1 pod dependency, which still resolves from Trunk.
