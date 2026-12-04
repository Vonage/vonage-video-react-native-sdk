# Video React Native SDK

<img src="https://assets.tokbox.com/img/vonage/Vonage_VideoAPI_black.svg" height="48px" alt="Tokbox is now known as Vonage" />

React Native library for [Vonage Video API](https://developer.vonage.com/en/video/overview) / [OpenTok](https://tokbox.com/developer/). This library is officially supported by Vonage.

---

## 📦 Unified Monorepo - Two Packages

This repository represents the **consolidated monorepo** that produces both:
- **`@vonage/client-sdk-video-react-native`** - Vonage-branded package
- **`opentok-react-native`** - OpenTok-branded package

We merged previously separate branding-specific repositories into this single codebase to eliminate duplication and streamline maintenance. Bug fixes and features are now automatically available to both packages from a single source of truth.

---

## Quick Start

### Installation

Choose the package that matches your preference:

**Vonage Package:**
```bash
npm install @vonage/client-sdk-video-react-native@<VERSION>
```

**OpenTok Package:**
```bash
npm install opentok-react-native@<VERSION>
```

**Note:** Replace `<VERSION>` with the target version to use.

### Basic Usage

The packages are functionally identical. The only difference is their session prop names:

**Vonage Package:**
```jsx
<OTSession applicationId="your-application-id" sessionId="your-session-id" token="your-session-token">
  <OTPublisher style={{ width: 100, height: 100 }}/>
  <OTSubscriber style={{ width: 100, height: 100 }} />
</OTSession>
```

**OpenTok Package:**
```jsx
<OTSession apiKey="your-api-key" sessionId="your-session-id" token="your-session-token">
  <OTPublisher style={{ width: 100, height: 100 }}/>
  <OTSubscriber style={{ width: 100, height: 100 }} />
</OTSession>
```

---

## Important: React Native New Architecture Support

**Starting from version 2.31.1**, this SDK is built with the [React Native new architecture](https://reactnative.dev/architecture/landing-page).

- ✅ **Supported:** React Native 0.81+ (new architecture)
- ❌ **Not supported:** Older React Native versions (legacy architecture)

Applications using older SDK versions will need to migrate to React Native's new architecture before upgrading.

---

## iOS: Swift 5 and Swift 6 language modes

The iOS native module builds in both the Swift 5 and Swift 6 language modes with complete concurrency checking. The podspec declares `swift_versions = ["5.0", "6.0"]`, so CocoaPods compiles the SDK pod in Swift 6 mode by default. This only affects the SDK pod; your app's own targets keep their language mode. To build the SDK pod in Swift 5 mode, limit the versions on your app target in the `Podfile`:

```ruby
target 'YourApp' do
  supports_swift_versions '< 6.0'
  # ...
end
```

Swift 6 mode requires a Swift 6 compiler (Xcode 16 or later), which React Native 0.81+ already requires. The SDK's native state and OpenTok delegate callbacks are confined to the main thread.

---

## Documentation & Resources

Applications upgrading from 2.x should read the [3.0 migration guide](docs/MigrationGuide-3.0.md).

### Vonage Package

| Resource | Link |
|----------|------|
| **SDK Documentation** | [https://developer.vonage.com/en/video/client-sdks/react-native/overview](https://developer.vonage.com/en/video/client-sdks/react-native/overview) |
| **API Reference** | [https://vonage.github.io/video-docs/video-react-native-reference/latest](https://vonage.github.io/video-docs/video-react-native-reference/latest) |
| **Sample Applications** | [vonage-video-react-native-sdk-samples](https://github.com/Vonage/vonage-video-react-native-sdk-samples) |
| **Release Notes** | [https://developer.vonage.com/en/video/client-sdks/react-native/release-notes](https://developer.vonage.com/en/video/client-sdks/react-native/release-notes) |
| **Developer Guides** | [https://developer.vonage.com/en/video/overview](https://developer.vonage.com/en/video/overview) |

### OpenTok Package

| Resource | Link |
|----------|------|
| **SDK Documentation** | [https://tokbox.com/developer/sdks/react-native/](https://tokbox.com/developer/sdks/react-native/) |
| **API Reference** | [https://tokbox.com/developer/sdks/react-native/reference](https://tokbox.com/developer/sdks/react-native/reference) |
| **Sample Applications** | [opentok-react-native-samples](https://github.com/opentok/opentok-react-native-samples) |
| **Release Notes** | [https://tokbox.com/developer/sdks/react-native/release-notes](https://tokbox.com/developer/sdks/react-native/release-notes) |
| **Developer Guides** | [https://tokbox.com/developer/guides](https://tokbox.com/developer/guides) |

---

## Samples

Sample applications are available for both packages:

- **Vonage:** [vonage-video-react-native-sdk-samples](https://github.com/Vonage/vonage-video-react-native-sdk-samples)
- **OpenTok:** [opentok-react-native-samples](https://github.com/opentok/opentok-react-native-samples)

Both repos include:

- **Basic Video Chat** - Connect, publish, and subscribe to streams
- **Archiving** - Display recording indicators
- **Background Blur** - Apply video transformers
- **Multiparty** - Manage multiple participants
- **Signaling** - Send and receive text signals
- **Screen Sharing** - Publish screen-sharing streams

---

## Development and Contributing

Interested in contributing? We :heart: pull requests! See the [Contribution guidelines](CONTRIBUTING.md).

---

## Getting Help

We love to hear from you! If you have questions, comments, or find a bug in the project, let us know:

- **Open an issue** on this repository
- **Vonage Support:** [https://api.support.vonage.com/hc/en-us/](https://api.support.vonage.com/hc/en-us/)
- **OpenTok Support:** [https://support.tokbox.com/](https://support.tokbox.com/)
- **Tweet at us:** [@VonageDev](https://twitter.com/VonageDev)
- **Join the community:** [Vonage Developer Community Slack](https://developer.nexmo.com/community/slack)

---

## License

This project is licensed under the Adobe-2 License. See the [LICENSE](LICENSE) file for details.
