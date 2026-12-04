import Foundation
import OpenTok
import React

@MainActor
@objc public class OTRNSubscriberImpl: NSObject {
    private var sessionId: String?
    private var streamId: String?
    fileprivate weak var strictUIViewContainer:
        OTRNSubscriberComponentView?
    fileprivate var subscriberDelegateHandler: SubscriberDelegateHandler?
    fileprivate var subscriberUIView: UIView?
    fileprivate var subscriberRtcStatsDelegateHandler:
        SubscriberRtcStatsDelegateHandler?
    fileprivate var subscriberAudioLevelDelegateHandler:
        SubscriberAudioLevelDelegateHandler?
    fileprivate var subscriberNetworkStatsDelegateHandler:
        SubscriberNetworkStatsDelegateHandler?
    fileprivate var subscriberCaptionsDelegateHandler:
        SubscriberCaptionsDelegateHandler?
    private var emitsAudioNetworkStats = false
    private var emitsVideoNetworkStats = false

    @objc public var subscriberView: UIView {
        if let subscriberUIView = subscriberUIView {
            return subscriberUIView
        }
        return UIView()
    }

    @objc public init(view: OTRNSubscriberComponentView) {
        super.init()
        self.strictUIViewContainer = view
        subscriberDelegateHandler = SubscriberDelegateHandler(impl: self)
        subscriberRtcStatsDelegateHandler = SubscriberRtcStatsDelegateHandler(
            impl: self)
        subscriberAudioLevelDelegateHandler =
            SubscriberAudioLevelDelegateHandler(impl: self)
        subscriberNetworkStatsDelegateHandler =
            SubscriberNetworkStatsDelegateHandler(impl: self)
        subscriberCaptionsDelegateHandler =
            SubscriberCaptionsDelegateHandler(impl: self)
    }

    /// Fabric can recycle this implementation while SDK callbacks for the old
    /// subscriber are still queued. Reject callbacks unless their object is the
    /// subscriber currently registered for this stream.
    fileprivate func isCurrentSubscriber(_ subscriber: OTSubscriberKit) -> Bool {
        guard let streamId,
            let current = OTRN.sharedState.subscribers[streamId]
        else { return false }
        return current === subscriber
    }

    // Copies the latest stream metadata snapshot from the main subscriber
    // delegate into other delegate handlers that also emit stream payloads.
    // This keeps all handlers aligned without each one reading OTKit stream
    // properties independently.
    fileprivate func distributeStreamDataCache() {
        guard let handler = subscriberDelegateHandler,
              let streamData = handler.getCachedStreamData() else {
            return
        }
        subscriberRtcStatsDelegateHandler?.setCachedStreamData(streamData)
        subscriberAudioLevelDelegateHandler?.setCachedStreamData(streamData)
        subscriberNetworkStatsDelegateHandler?.setCachedStreamData(streamData)
        subscriberCaptionsDelegateHandler?.setCachedStreamData(streamData)
    }

    // Clears all cached stream metadata from all delegate handlers.
    // Called on cleanup and before subscribing to a new stream to prevent
    // stale data from previous subscribers (Fabric reuses _impl after recycle).
    // Must be called even if subscriber lookup fails in cleanup().
    fileprivate func clearAllStreamDataCaches() {
        subscriberDelegateHandler?.clearCachedStreamData()
        subscriberRtcStatsDelegateHandler?.clearCachedStreamData()
        subscriberAudioLevelDelegateHandler?.clearCachedStreamData()
        subscriberNetworkStatsDelegateHandler?.clearCachedStreamData()
        subscriberCaptionsDelegateHandler?.clearCachedStreamData()
    }

    @objc public func createSubscriber(_ properties: NSDictionary) {
        // Clear any stale cached stream data from previous subscribers before
        // subscribing to a new stream. This is critical on Fabric where _impl
        // is reused after view recycle; without clearing, early stats/audio/captions
        // callbacks could emit data from a previous stream until subscriberDidConnect
        // repopulates the cache.
        clearAllStreamDataCaches()

        self.sessionId = Utils.sanitizeStringProperty(
            properties["sessionId"] as Any)
        self.streamId = Utils.sanitizeStringProperty(
            properties["streamId"] as Any)
        guard let streamId = self.streamId,
            let stream = OTRN.sharedState.subscriberStreams[streamId]
        else {
            strictUIViewContainer?.handleError([
                "streamId": streamId ?? "",
                "errorMessage": "Could not find stream",
            ])
            return
        }

        guard
            let subscriber = OTSubscriber(
                stream: stream, delegate: subscriberDelegateHandler)
        else {
            strictUIViewContainer?.handleError([
                "streamId": streamId,
                "errorMessage":
                    "Error subscribing. Could not create subscriber.",
            ])
            return
        }

        guard let session = OTRN.sharedState.sessions[sessionId ?? ""] else {
            strictUIViewContainer?.handleError([
                "streamId": streamId,
                "errorMessage":
                    "Error subscribing. Could not find native session instance.",
            ])
            return
        }

        subscriber.rtcStatsReportDelegate = subscriberRtcStatsDelegateHandler
        subscriber.captionsDelegate = subscriberCaptionsDelegateHandler

        subscriber.subscribeToAudio = Utils.sanitizeBooleanProperty(
            properties["subscribeToAudio"] as Any)
        subscriber.subscribeToVideo = Utils.sanitizeBooleanProperty(
            properties["subscribeToVideo"] as Any)
        subscriber.subscribeToCaptions = Utils.sanitizeBooleanProperty(
            properties["subscribeToCaptions"] as Any)
        applyTranslationLanguage(
            properties["translationLanguage"] as? String, to: subscriber)
        subscriber.preferredFrameRate = (properties["preferredFrameRate"] as? NSNumber)?.floatValue
            ?? Float.greatestFiniteMagnitude
        subscriber.preferredResolution = Self.preferredSize(properties["preferredResolution"] as? String)
        subscriber.viewScaleBehavior = Utils.sanitizeStringProperty(properties["scaleBehavior"]).toViewScaleBehavior

        var error: OTError?
        session.subscribe(subscriber, error: &error)
        if let err = error {
            strictUIViewContainer?.handleError([
                "streamId": streamId,
                "errorMessage": err.localizedDescription,
            ])
            return
        }
        OTRN.sharedState.subscribers.updateValue(subscriber, forKey: streamId)

        if let audioVolume = properties["audioVolume"] as? Double {
            subscriber.audioVolume = audioVolume
        }
        if let subView = subscriber.view {
            subView.frame = strictUIViewContainer?.bounds ?? .zero
            subscriberUIView = subView
        }
    }

    @objc public func setSessionId(_ sessionId: String) {
        self.sessionId = sessionId
    }

    @objc public func setEmitAudioLevel(_ enabled: Bool) {
        guard let streamId,
            let subscriber = OTRN.sharedState.subscribers[streamId]
        else { return }
        subscriber.audioLevelDelegate = enabled
            ? subscriberAudioLevelDelegateHandler : nil
    }

    @objc public func setEmitAudioNetworkStats(_ enabled: Bool) {
        emitsAudioNetworkStats = enabled
        updateNetworkStatsDelegate()
    }

    @objc public func setEmitVideoNetworkStats(_ enabled: Bool) {
        emitsVideoNetworkStats = enabled
        updateNetworkStatsDelegate()
    }

    private func updateNetworkStatsDelegate() {
        guard let streamId,
            let subscriber = OTRN.sharedState.subscribers[streamId]
        else { return }
        subscriber.networkStatsDelegate = emitsAudioNetworkStats || emitsVideoNetworkStats
            ? subscriberNetworkStatsDelegateHandler : nil
    }

    @objc public func setStreamId(_ streamId: String) {
        self.streamId = streamId
    }

    @objc public func setSubscribeToAudio(_ subscribeToAudio: Bool) {

        guard let subscriber = OTRN.sharedState.subscribers[streamId ?? ""]
        else {
            return
        }
        subscriber.subscribeToAudio = subscribeToAudio
    }

    @objc public func setSubscribeToVideo(_ subscribeToVideo: Bool) {

        guard let subscriber = OTRN.sharedState.subscribers[streamId ?? ""]
        else { return }
        subscriber.subscribeToVideo = subscribeToVideo

    }

    @objc public func setSubscribeToCaptions(_ subscribeToCaptions: Bool) {
        guard let subscriber = OTRN.sharedState.subscribers[streamId ?? ""]
        else { return }
        subscriber.subscribeToCaptions = subscribeToCaptions
    }

    @objc public func setTranslationLanguage(_ language: String) {
        guard let subscriber = OTRN.sharedState.subscribers[streamId ?? ""]
        else { return }
        applyTranslationLanguage(language, to: subscriber)
    }

    private func applyTranslationLanguage(
        _ value: String?, to subscriber: OTSubscriber
    ) {
        let language = Utils.languageOrNil(value)
        subscriber.captionsTranslationLanguage = language
        // The native setter drops a value it cannot apply without an error, so read it back.
        if !Utils.isSameLanguage(subscriber.captionsTranslationLanguage, language) {
            print("OTRN: translationLanguage not applied: \(language ?? "nil")")
        }
    }

    private static func preferredSize(_ resolution: String?) -> CGSize {
        guard let resolution = resolution else {
            return CGSize(width: CGFloat.greatestFiniteMagnitude, height: CGFloat.greatestFiniteMagnitude)
        }
        let dimensions = resolution.split(separator: "x", omittingEmptySubsequences: false)
        guard dimensions.count == 2,
              let width = Double(dimensions[0]), let height = Double(dimensions[1]),
              width.isFinite, height.isFinite, width > 0, height > 0 else {
            return CGSize(width: CGFloat.greatestFiniteMagnitude, height: CGFloat.greatestFiniteMagnitude)
        }
        return CGSize(width: width, height: height)
    }

    @objc public func setAudioVolume(_ audioVolume: Double) {
        guard let subscriber = OTRN.sharedState.subscribers[streamId ?? ""] else { return }
        subscriber.audioVolume = audioVolume
    }

    @objc public func setPreferredFrameRate(_ preferredFrameRate: Int32) {
        guard let subscriber = OTRN.sharedState.subscribers[streamId ?? ""] else { return }
        subscriber.preferredFrameRate = Float(preferredFrameRate)
    }

    @objc public func setPreferredResolution(_ preferredResolution: String) {
        guard let subscriber = OTRN.sharedState.subscribers[streamId ?? ""] else { return }
        subscriber.preferredResolution = Self.preferredSize(preferredResolution)
    }

    @objc public func setScaleBehavior(_ scaleBehavior: String) {
        guard let subscriber = OTRN.sharedState.subscribers[streamId ?? ""]
        else { return }
        subscriber.viewScaleBehavior = scaleBehavior.toViewScaleBehavior
    }

    @objc public func cleanup() {
        _cleanupImpl()
    }

    private func _cleanupImpl() {
        // Always clear cached stream data on cleanup, even if subscriber lookup fails.
        // This ensures stale cache entries don't leak across recycles on Fabric.
        clearAllStreamDataCaches()

        // NOTE: do NOT remove OTRN.sharedState.streamObservers here. Those KVO
        // observers are session-wide (registered once in session(_:streamCreated:))
        // and are the sole source of onStreamPropertyChanged. This Fabric
        // teardown/recycle path fires when the view is unmounted/recycled while the
        // stream is still alive, so removing them here silently stops
        // onStreamPropertyChanged for a live stream. They are correctly released in
        // session(_:streamDestroyed:), which is tied to the stream's actual lifecycle.

        guard let streamId = self.streamId,
            let subscriber = OTRN.sharedState.subscribers[streamId]
        else {
            // Reset state regardless of whether subscriber exists.
            // Previous early return prevented this, creating state leaks.
            self.streamId = ""
            self.subscriberUIView = nil
            return
        }

        subscriber.view?.removeFromSuperview()
        subscriber.delegate = nil
        subscriber.audioLevelDelegate = nil
        subscriber.networkStatsDelegate = nil
        subscriber.rtcStatsReportDelegate = nil
        subscriber.captionsDelegate = nil
        OTRN.sharedState.subscribers.removeValue(forKey: streamId)
        self.sessionId = ""
        self.streamId = ""
        self.subscriberUIView = nil
    }
}

@MainActor
private final class SubscriberDelegateHandler: NSObject, OTSubscriberDelegate {
    weak var impl: OTRNSubscriberImpl?
    // Cached stream metadata used by high-frequency callbacks.
    // It is optional because callbacks can happen before first successful
    // stream snapshot is captured.
    private var cachedStreamData: [String: Any]?

    init(impl: OTRNSubscriberImpl) {
        super.init()
        self.impl = impl
    }

    // Refreshes snapshot from OTKit stream object.
    private func updateCachedStreamData(_ stream: OTStream) {
        cachedStreamData = EventUtils.prepareJSStreamEventData(stream)
    }

    // Returns the latest stream metadata snapshot.
    // Read path is intentionally lightweight for frequent callers.
    func getCachedStreamData() -> [String: Any]? {
        cachedStreamData
    }

    // Clears the cached stream data.
    func clearCachedStreamData() {
        cachedStreamData = nil
    }

    nonisolated func subscriberDidConnect(toStream subscriber: OTSubscriberKit) {
        MainThread.run(subscriber) { [self] subscriber in
            guard let impl, impl.isCurrentSubscriber(subscriber) else { return }
            if let stream = subscriber.stream {
                // Prime cache on connect, then propagate it to other handlers.
                updateCachedStreamData(stream)
                impl.distributeStreamDataCache()
                let streamInfo: [String: Any] = [
                    "stream": getCachedStreamData() ?? [:]
                ]
                impl.strictUIViewContainer?.handleSubscriberConnected(streamInfo)
            }
        }
    }

    nonisolated func subscriber(
        _ subscriber: OTSubscriberKit, didFailWithError error: OTError
    ) {
        MainThread.run(subscriber, error) { [self] subscriber, error in
            guard let impl, impl.isCurrentSubscriber(subscriber) else { return }
            var subscriberInfo: [String: Any] = [
                "error": EventUtils.prepareJSErrorEventData(error)
            ]

            // Always include "stream" key, even if nil (to match TS definition)
            if let stream = subscriber.stream {
                subscriberInfo["stream"] = EventUtils.prepareJSStreamEventData(
                    stream)
            } else {
                subscriberInfo["stream"] = NSNull()
            }

            impl.strictUIViewContainer?.handleError(subscriberInfo)
        }
    }

    nonisolated func subscriberDidDisconnect(fromStream subscriber: OTSubscriberKit) {
        MainThread.run(subscriber) { [self] subscriber in
            guard let impl, impl.isCurrentSubscriber(subscriber) else { return }
            if let stream = subscriber.stream {
                let streamInfo: [String: Any] = [
                    "stream": EventUtils.prepareJSStreamEventData(stream)
                ]
                impl.strictUIViewContainer?.handleSubscriberDisconnected(streamInfo)
            }
        }
    }

    nonisolated func subscriberVideoEnabled(
        _ subscriber: OTSubscriberKit, reason: OTSubscriberVideoEventReason
    ) {
        MainThread.run(subscriber) { [self] subscriber in
            guard let impl, impl.isCurrentSubscriber(subscriber) else { return }
            var subscriberInfo: [String: Any] = [
                "reason": Utils.convertOTSubscriberVideoEventReasonToString(reason)
            ]

            if let stream = subscriber.stream {
                // Video state change may affect stream metadata; refresh snapshot.
                updateCachedStreamData(stream)
                impl.distributeStreamDataCache()
                subscriberInfo["stream"] = getCachedStreamData() ?? [:]
            } else {
                subscriberInfo["stream"] = NSNull()
            }

            impl.strictUIViewContainer?.handleVideoEnabled(subscriberInfo)
        }
    }

    nonisolated func subscriberVideoDisabled(
        _ subscriber: OTSubscriberKit, reason: OTSubscriberVideoEventReason
    ) {
        MainThread.run(subscriber) { [self] subscriber in
            guard let impl, impl.isCurrentSubscriber(subscriber) else { return }
            var subscriberInfo: [String: Any] = [
                "reason": Utils.convertOTSubscriberVideoEventReasonToString(reason)
            ]

            // Always include "stream" key, even if nil (to match TS definition)
            if let stream = subscriber.stream {
                // Video state change may affect stream metadata; refresh snapshot.
                updateCachedStreamData(stream)
                impl.distributeStreamDataCache()
                subscriberInfo["stream"] = getCachedStreamData() ?? [:]
            } else {
                subscriberInfo["stream"] = NSNull()
            }

            impl.strictUIViewContainer?.handleVideoDisabled(subscriberInfo)
        }
    }

    nonisolated func subscriberVideoDisableWarning(_ subscriber: OTSubscriberKit) {
        MainThread.run(subscriber) { [self] subscriber in
            guard let impl, impl.isCurrentSubscriber(subscriber) else { return }
            var subscriberInfo: [String: Any] = [:]
            if let stream = subscriber.stream {
                subscriberInfo["stream"] = EventUtils.prepareJSStreamEventData(
                    stream)
            } else {
                subscriberInfo["stream"] = NSNull()
            }
            impl.strictUIViewContainer?.handleVideoDisableWarning(subscriberInfo)
        }
    }

    nonisolated func subscriberVideoDisableWarningLifted(_ subscriber: OTSubscriberKit) {
        MainThread.run(subscriber) { [self] subscriber in
            guard let impl, impl.isCurrentSubscriber(subscriber) else { return }
            var subscriberInfo: [String: Any] = [:]
            if let stream = subscriber.stream {
                subscriberInfo["stream"] = EventUtils.prepareJSStreamEventData(
                    stream)
            } else {
                subscriberInfo["stream"] = NSNull()
            }
            impl.strictUIViewContainer?.handleVideoDisableWarningLifted(subscriberInfo)
        }
    }

    nonisolated func subscriberVideoDataReceived(_ subscriber: OTSubscriber) {
        MainThread.run(subscriber) { [self] subscriber in
            guard let impl, impl.isCurrentSubscriber(subscriber) else { return }
            var subscriberInfo: [String: Any] = [:]
            // This callback fires when video data starts arriving, not continuously.
            // Use direct OTKit stream lookup here; cache fast-path is unnecessary.
            if let stream = subscriber.stream {
                subscriberInfo["stream"] = EventUtils.prepareJSStreamEventData(
                    stream)
            } else {
                subscriberInfo["stream"] = NSNull()
            }
            impl.strictUIViewContainer?.handleVideoDataReceived(subscriberInfo)
        }
    }

    nonisolated func subscriberDidReconnect(toStream subscriber: OTSubscriberKit) {
        MainThread.run(subscriber) { [self] subscriber in
            guard let impl, impl.isCurrentSubscriber(subscriber) else { return }
            var subscriberInfo: [String: Any] = [:]
            if let stream = subscriber.stream {
                // Refresh cache on reconnect: stream state may have changed while
                // disconnected. Keep emitted payload aligned with current metadata.
                updateCachedStreamData(stream)
                impl.distributeStreamDataCache()
                subscriberInfo["stream"] = getCachedStreamData() ?? [:]
            } else {
                subscriberInfo["stream"] = NSNull()
            }
            impl.strictUIViewContainer?.handleReconnected(subscriberInfo)
        }
    }
}

@MainActor
private final class SubscriberRtcStatsDelegateHandler: NSObject,
    OTSubscriberKitRtcStatsReportDelegate
{
    weak var impl: OTRNSubscriberImpl?
    // Snapshot copied from SubscriberDelegateHandler to avoid repeated
    // stream object access in stats callbacks.
    private var cachedStreamData: [String: Any]?

    init(impl: OTRNSubscriberImpl) {
        super.init()
        self.impl = impl

    }

    func setCachedStreamData(_ streamData: [String: Any]) {
        cachedStreamData = streamData
    }

    private func getCachedStreamData() -> [String: Any]? {
        cachedStreamData
    }

    func clearCachedStreamData() {
        cachedStreamData = nil
    }

    nonisolated func subscriber(_ subscriber: OTSubscriberKit, rtcStatsReport: String) {
        MainThread.run(subscriber) { [self] subscriber in
            guard let impl, impl.isCurrentSubscriber(subscriber) else { return }
            var subscriberInfo: [String: Any] = [
                "jsonStats": rtcStatsReport
            ]
            if let cachedStream = getCachedStreamData() {
                subscriberInfo["stream"] = cachedStream
            } else {
                subscriberInfo["stream"] = NSNull()
            }
            impl.strictUIViewContainer?.handleRtcStatsReport(subscriberInfo)
        }
    }
}

@MainActor
private final class SubscriberAudioLevelDelegateHandler: NSObject,
    OTSubscriberKitAudioLevelDelegate
{
    weak var impl: OTRNSubscriberImpl?
    // Audio level can be frequent; reuse cached stream metadata.
    private var cachedStreamData: [String: Any]?

    init(impl: OTRNSubscriberImpl) {
        super.init()
        self.impl = impl

    }

    func setCachedStreamData(_ streamData: [String: Any]) {
        cachedStreamData = streamData
    }

    private func getCachedStreamData() -> [String: Any]? {
        cachedStreamData
    }

    func clearCachedStreamData() {
        cachedStreamData = nil
    }

    nonisolated func subscriber(
        _ subscriber: OTSubscriberKit, audioLevelUpdated audioLevel: Float
    ) {
        MainThread.run(subscriber) { [self] subscriber in
            guard let impl, impl.isCurrentSubscriber(subscriber) else { return }
            var subscriberInfo: [String: Any] = [
                "audioLevel": audioLevel
            ]
            if let cachedStream = getCachedStreamData() {
                subscriberInfo["stream"] = cachedStream
            } else {
                subscriberInfo["stream"] = NSNull()
            }
            impl.strictUIViewContainer?.handleAudioLevel(subscriberInfo)
        }
    }
}

@MainActor
private final class SubscriberNetworkStatsDelegateHandler: NSObject,
    OTSubscriberKitNetworkStatsDelegate
{
    weak var impl: OTRNSubscriberImpl?
    // Network stats callbacks reuse the same stream metadata snapshot.
    private var cachedStreamData: [String: Any]?

    init(impl: OTRNSubscriberImpl) {
        super.init()
        self.impl = impl
    }

    func setCachedStreamData(_ streamData: [String: Any]) {
        cachedStreamData = streamData
    }

    private func getCachedStreamData() -> [String: Any]? {
        cachedStreamData
    }

    func clearCachedStreamData() {
        cachedStreamData = nil
    }

    nonisolated func subscriber(
        _ subscriber: OTSubscriberKit,
        videoNetworkStatsUpdated stats: OTSubscriberKitVideoNetworkStats
    ) {
        var statsDict: [String: Any] = [
            "videoPacketsLost": stats.videoPacketsLost,
            "videoBytesReceived": stats.videoBytesReceived,
            "videoPacketsReceived": stats.videoPacketsReceived,
            "timestamp": stats.timestamp,
        ]
        if let senderStats = stats.senderStats {
            statsDict["senderStats"] = [
                "connectionMaxAllocatedBitrate": senderStats.connectionMaxAllocatedBitrate,
                "connectionEstimatedBandwidth": senderStats.connectionEstimatedBandwidth,
            ]
        }
        let jsonString = (try? JSONSerialization.data(withJSONObject: statsDict))
            .flatMap { String(data: $0, encoding: .utf8) } ?? ""

        MainThread.run(subscriber, jsonString) { [self] subscriber, jsonString in
            guard let impl, impl.isCurrentSubscriber(subscriber) else { return }
            var subscriberInfo: [String: Any] = [:]
            subscriberInfo["jsonStats"] = jsonString

            if let cachedStream = getCachedStreamData() {
                subscriberInfo["stream"] = cachedStream
            } else {
                subscriberInfo["stream"] = NSNull()
            }

            impl.strictUIViewContainer?.handleVideoNetworkStats(subscriberInfo)
        }
    }

    nonisolated func subscriber(
        _ subscriber: OTSubscriberKit,
        audioNetworkStatsUpdated stats: OTSubscriberKitAudioNetworkStats
    ) {
        let statsDict: [String: Any] = [
            "audioPacketsLost": stats.audioPacketsLost,
            "audioBytesReceived": stats.audioBytesReceived,
            "audioPacketsReceived": stats.audioPacketsReceived,
            "timestamp": stats.timestamp,
        ]
        let jsonString = (try? JSONSerialization.data(withJSONObject: statsDict))
            .flatMap { String(data: $0, encoding: .utf8) } ?? ""

        MainThread.run(subscriber, jsonString) { [self] subscriber, jsonString in
            guard let impl, impl.isCurrentSubscriber(subscriber) else { return }
            var subscriberInfo: [String: Any] = [:]
            subscriberInfo["jsonStats"] = jsonString

            if let cachedStream = getCachedStreamData() {
                subscriberInfo["stream"] = cachedStream
            } else {
                subscriberInfo["stream"] = NSNull()
            }

            impl.strictUIViewContainer?.handleAudioNetworkStats(subscriberInfo)
        }
    }
}

@MainActor
private final class SubscriberCaptionsDelegateHandler: NSObject,
    OTSubscriberKitCaptionsDelegate
{
    weak var impl: OTRNSubscriberImpl?
    // Captions events include stream payload; reuse cached metadata snapshot.
    private var cachedStreamData: [String: Any]?

    init(impl: OTRNSubscriberImpl) {
        super.init()
        self.impl = impl
    }

    func setCachedStreamData(_ streamData: [String: Any]) {
        cachedStreamData = streamData
    }

    private func getCachedStreamData() -> [String: Any]? {
        cachedStreamData
    }

    func clearCachedStreamData() {
        cachedStreamData = nil
    }

    nonisolated func subscriber(
        _ subscriber: OTSubscriberKit, caption text: String, isFinal: Bool
    ) {
        MainThread.run(subscriber) { [self] subscriber in
            guard let impl, impl.isCurrentSubscriber(subscriber) else { return }
            var subscriberInfo: [String: Any] = [
                "text": text,
                "isFinal": isFinal,
            ]
            if let cachedStream = getCachedStreamData() {
                subscriberInfo["stream"] = cachedStream
            } else {
                subscriberInfo["stream"] = NSNull()
            }
            impl.strictUIViewContainer?.handleCaptionReceived(subscriberInfo)
        }
    }
}
