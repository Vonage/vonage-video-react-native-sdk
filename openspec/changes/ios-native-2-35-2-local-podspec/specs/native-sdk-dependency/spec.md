## Purpose
Define how the React Native SDK resolves the native Vonage Video SDK on iOS and Android, so that a release can ship a native SDK version that is not available on CocoaPods Trunk.

## ADDED Requirements

### Requirement: Android resolves the released native SDK from Maven
The Android module SHALL depend on the final release version of `com.vonage:client-sdk-video` that matches the native SDK version of the React Native release, not a pre-release version.

#### Scenario: Release dependency
- **WHEN** the Android module is built for release 2.35.1
- **THEN** it resolves `com.vonage:client-sdk-video:2.35.2` from Maven

### Requirement: iOS resolves the native SDK from the released XCFramework zip
The iOS module SHALL resolve `VonageClientSDKVideo` 2.35.2 from the released XCFramework zip through a podspec shipped in the npm package, without requiring the version to exist on CocoaPods Trunk.

#### Scenario: Clean consumer app install
- **WHEN** a consumer app with the documented `Podfile` line runs `pod install` from a clean checkout
- **THEN** CocoaPods downloads the 2.35.2 zip, vendors `OpenTok.xcframework` and installs `VonageClientSDKVideo` 2.35.2

#### Scenario: Build with the OpenTok module name
- **WHEN** the consumer app is built for a device and for a simulator
- **THEN** the Swift and Objective-C sources of the SDK compile with `import OpenTok` unchanged

### Requirement: Same pod name and platform floor as the published pod
The local podspec SHALL use the pod name `VonageClientSDKVideo`, require iOS 17.0 and declare the same frameworks, libraries and privacy resource bundle as the published 2.35.1 podspec.

#### Scenario: Compatibility with the published pod
- **WHEN** the local podspec is compared with the published 2.35.1 podspec
- **THEN** only the version and the source URL differ

### Requirement: Consumer setup is documented
The package documentation SHALL state the required `Podfile` line, the pinned versions, the limitations of the workaround and the follow-up needed for a long-term SPM solution.

#### Scenario: Reading the setup
- **WHEN** a consumer reads the iOS setup section
- **THEN** it shows the `Podfile` line with the path to the podspec inside `node_modules`
