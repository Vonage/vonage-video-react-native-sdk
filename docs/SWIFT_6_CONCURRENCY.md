# Swift 6 concurrency model

The iOS bridge supports both Swift 5 with complete concurrency checking and
Swift 6 language mode. CI builds the CocoaPods target in both configurations.

## Isolation boundaries

- React Native invokes the TurboModule on the main queue.
- `OTRN`, the native module, Fabric component implementations, event helpers,
  and UIKit/OpenTok state are isolated to `@MainActor`.
- Every `OTSession` uses the main queue as its OpenTok API queue.
- Delegate methods remain `nonisolated` because Objective-C SDK protocols do
  not express actor isolation. They enter `MainActor` through `MainThread.run`.
- Publisher and subscriber network/RTC statistics are converted to immutable
  JSON on their callback thread. Only the final event emission enters the main
  actor, keeping high-frequency processing away from UI work.

Delegate callbacks revalidate the session, publisher, or subscriber by object
identity after an actor hop. This prevents a queued callback from a retired SDK
object from mutating state or emitting through a recycled Fabric view.

## Explicit unsafe boundaries

`UncheckedSendable` is private to `MainThread`. It borrows SDK-owned callback
values across a dispatch hop; values are only accessed in the main-actor body,
and call sites must validate that the object is still current before using it.

`OTCustomAudioDriver` is `@unchecked Sendable` because OpenTok invokes its
Objective-C audio-device callbacks from SDK-managed realtime threads. Mutable
audio state is serialized by its dedicated safety queue, while the audio bus
reference is guarded by its own lock. Do not add mutable state without using
one of those synchronization mechanisms.

## Validation

Run both language modes locally:

```sh
scripts/ios-swift-language-mode-check.sh 5
scripts/ios-swift-language-mode-check.sh 6
```

Swift 5 mode enables complete strict-concurrency checking. Swift 6 mode treats
the same diagnostics as language errors. The React Native TestApp build remains
the integration check for CocoaPods, Fabric, and the Objective-C++ bridge.
