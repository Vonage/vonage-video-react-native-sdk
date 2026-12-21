## 1. Android

- [ ] 1.1 Change `com.vonage:client-sdk-video` in `android/build.gradle` to `2.35.2` and verify `./gradlew :app:dependencies` in the TestApp resolves it from Maven

## 2. iOS podspec

- [x] 2.1 Create `ios/podspecs/VonageClientSDKVideo.podspec` from the published 2.35.1 podspec with version 2.35.2, the S3 zip source and `:sha256`; verify `pod spec lint --allow-warnings` passes or `pod ipc spec` parses it
- [ ] 2.2 Change the dependency in `OpentokReactNative.podspec` to `2.35.2`; verify `pod install` in the TestApp resolves it
- [ ] 2.3 Add the `pod 'VonageClientSDKVideo', :podspec => ...` line to `React-native-TestApp/ios/Podfile`; verify `pod install` downloads the zip and the TestApp builds for simulator

## 3. Clean consumer validation

- [x] 3.1 Pack the package (`npm pack`) and verify the tarball includes `ios/podspecs/VonageClientSDKVideo.podspec`
- [x] 3.2 Create a new React Native app outside the repo, install the tarball, add the documented `Podfile` line and verify `pod install` and an iOS simulator build succeed
- [ ] 3.3 Repeat 3.2 for the `opentok-react-native` package name and verify the path in the documented line is correct
- [x] 3.4 Verify a device (arm64) archive build links `OpenTok.xcframework`

## 4. Documentation

- [x] 4.1 Document the `Podfile` line, pinned versions, limitations and the SPM follow-up in `README.md` and `ios/README.md`; verify the text matches the commands used in 3.2
- [ ] 4.2 Add the 2.35.1 notes to `CHANGELOG.md` if the release flow does not generate them; verify with the release owner

## 5. Final checks

- [x] 5.1 Run `npm run typecheck`, `npm run lint` and `npm test` and verify they pass
- [x] 5.2 Run `openspec validate ios-native-2-35-2-local-podspec --strict` and verify it passes
- [ ] 5.3 Verify the iOS CI jobs of the PR pass, including the `Podfile` change
