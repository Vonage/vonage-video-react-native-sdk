import Foundation
import OpenTok
import React

@MainActor
@objc public class OTRNPublisherImpl: NSObject {
    private var currentSession: OTSession?
    private var sessionId: String?
    private let OTPublisherError = "OTPublisherError"
    fileprivate var publisherId: String?
    fileprivate weak var strictUIViewContainer:
        OTRNPublisherComponentView?
    fileprivate var publisherDelegateHandler: PublisherDelegateHandler?
    fileprivate var publisherAudioLevelDelegateHandler:
        PublisherAudioLevelDelegateHandler?
    fileprivate var publisherNetworkStatsDelegateHandler:
        PublisherNetworkStatsDelegateHandler?
    fileprivate var publisherRtcStatsDelegateHandler:
        PublisherRtcStatsDelegateHandler?

    fileprivate var publisherUIView: UIView?

    @objc public var publisherView: UIView {
        if let publisherUIView = publisherUIView {
            return publisherUIView
        }
        return UIView()
    }

    @objc public init(
        view: OTRNPublisherComponentView
    ) {
        super.init()
        self.strictUIViewContainer = view
        publisherDelegateHandler = PublisherDelegateHandler(impl: self)
        publisherAudioLevelDelegateHandler = PublisherAudioLevelDelegateHandler(
            impl: self
        )
        publisherNetworkStatsDelegateHandler =
            PublisherNetworkStatsDelegateHandler(impl: self)
        publisherRtcStatsDelegateHandler = PublisherRtcStatsDelegateHandler(
            impl: self
        )
    }

    @objc public func createPublisher(_ properties: NSDictionary) {

        let settings = OTPublisherSettings()

        settings.videoTrack = Utils.sanitizeBooleanProperty(
            properties["videoTrack"] as Any
        )
        settings.audioTrack = Utils.sanitizeBooleanProperty(
            properties["audioTrack"] as Any
        )
        if let audioBitrate = properties["audioBitrate"] as? Int32 {
            settings.audioBitrate = audioBitrate
        }
        settings.cameraFrameRate = Utils.sanitizeFrameRate(
            properties["frameRate"] as Any
        )
        settings.cameraResolution = Utils.sanitizeCameraResolution(
            properties["resolution"] as? String ?? "MEDIUM"
        )
        settings.enableOpusDtx = Utils.sanitizeBooleanProperty(
            properties["enableDtx"] as Any
        )
        settings.name = properties["name"] as? String
        settings.publisherAudioFallbackEnabled =
            Utils.sanitizeBooleanProperty(
                properties["publisherAudioFallback"] as Any
            )
        settings.subscriberAudioFallbackEnabled =
            Utils.sanitizeBooleanProperty(
                properties["subscriberAudioFallback"] as Any
            )
        settings.videoCapture?.videoContentHint =
            Utils.convertVideoContentHint(properties["videoContentHint"] as Any)
        settings.scalableScreenshare = Utils.sanitizeBooleanProperty(
            properties["scalableScreenshare"] as Any
        )
        settings.allowAudioCaptureWhileMuted = Utils.sanitizeBooleanProperty(
            properties["allowAudioCaptureWhileMuted"] as Any
        )
        let publishSenderStats = Utils.sanitizeBooleanProperty(
            properties["publishSenderStats"] as Any
        )
        print("publishSenderStats: \(publishSenderStats)")
        settings.senderStatsTrack = Utils.sanitizeBooleanProperty(
            properties["publishSenderStats"] as Any
        )
        if let videoCodecPreference = properties["preferredVideoCodecs"] as? String {
            if (videoCodecPreference != "") {
                settings.videoCodecPreference = Utils.convertPreferredVideoCodecs(videoCodecPreference)
            }
        }

        self.publisherId = Utils.sanitizeStringProperty(
            properties["publisherId"] as Any
        )

        guard let publisherId = self.publisherId else {
            strictUIViewContainer?.handleError([
                "code": OTPublisherError,
                "message": "Publisher ID is not set",
            ])
            return
        }

        guard
            let publisher = OTPublisher(
                delegate: publisherDelegateHandler,
                settings: settings
            )
        else {
            strictUIViewContainer?.handleError([
                "code": OTPublisherError,
                "message":
                    "There was an error creating the native publisher instance",
            ])
            return
        }

        publisher.audioLevelDelegate = publisherAudioLevelDelegateHandler
        publisher.networkStatsDelegate = publisherNetworkStatsDelegateHandler
        publisher.rtcStatsReportDelegate = publisherRtcStatsDelegateHandler


        if let videoSource = properties["videoSource"] as? String,
            videoSource == "screen"
        {
            guard let screenView = RCTPresentedViewController()?.view else {
                strictUIViewContainer?.handleError([
                    "code": OTPublisherError,
                    "message":
                        "There was an error setting the videoSource as screen",
                ])
                return
            }
            publisher.videoType = .screen
            publisher.videoCapture = OTScreenCapture(view: screenView)
        } else if let cameraPosition = properties["cameraPosition"] as? String {
            publisher.cameraPosition = cameraPosition.toCameraPosition
        }

        publisher.cameraTorch = Utils.sanitizeBooleanProperty(
            properties["cameraTorch"] as Any
        )
        publisher.cameraZoomFactor = Utils.sanitizeCameraZoomFactor(
            properties["cameraZoomFactor"] as Any
        )
        publisher.publishAudio = Utils.sanitizeBooleanProperty(
            properties["publishAudio"] as Any
        )
        publisher.publishVideo = Utils.sanitizeBooleanProperty(
            properties["publishVideo"] as Any
        )
        publisher.publishCaptions = Utils.sanitizeBooleanProperty(
            properties["publishCaptions"] as Any
        )
        applyInputLanguage(
            properties["inputLanguage"] as? String, to: publisher)
        publisher.degradationPreference = Utils.convertVideoDegradationPreference(
            properties["degradationPreference"] as Any
        )

        if let maxVideoBitrate = properties["maxVideoBitrate"] as? Int32 {
            publisher.maxVideoBitrate = maxVideoBitrate
        }

 	    if let videoBitratePreset = properties["videoBitratePreset"] as? String {
            if (videoBitratePreset != "") {
                publisher.videoBitratePreset = Utils.convertVideoBitratePreset(videoBitratePreset)
            }
        }

        if let scaleBehavior = properties["scaleBehavior"] as? String, !scaleBehavior.isEmpty {
            publisher.viewScaleBehavior = scaleBehavior.toViewScaleBehavior
        }

        if let pubView = publisher.view {
            pubView.frame = strictUIViewContainer?.bounds ?? .zero
            publisherUIView = pubView
        }

        OTRN.sharedState.registerPublisher(publisher, publisherId: publisherId)
    }

    /// Delegate callbacks can already be queued when a Fabric view is recycled.
    /// Only the publisher currently registered for this implementation may emit
    /// events or mutate shared state.
    fileprivate func isCurrentPublisher(_ publisher: OTPublisherKit) -> Bool {
        guard let publisher = publisher as? OTPublisher,
            let publisherId,
            let current = OTRN.sharedState.publishers[publisherId]
        else { return false }
        return current === publisher
    }

    @objc public func setSessionId(_ sessionId: String) {
        self.sessionId = sessionId
    }

    @objc public func setPublisherId(_ publisherId: String) {
        self.publisherId = publisherId
    }

    @objc public func setPublishAudio(_ publishAudio: Bool) {
        guard let publisherId = self.publisherId else {
            strictUIViewContainer?.handleError([
                "code": OTPublisherError,
                "message": "Publisher ID is not set",
            ])
            return
        }

        guard let publisher = OTRN.sharedState.publishers[publisherId] else {
            strictUIViewContainer?.handleError([
                "code": OTPublisherError,
                "message": "Could not find publisher instance",
            ])
            return
        }

        publisher.publishAudio = publishAudio
    }

    @objc public func setDegradationPreference(
        _ degradationPreference: Int32
    ) {
        guard let publisherId = self.publisherId else {
            strictUIViewContainer?.handleError([
                "code": OTPublisherError,
                "message": "Publisher ID is not set",
            ])
            return
        }

        guard let publisher = OTRN.sharedState.publishers[publisherId] else {
            strictUIViewContainer?.handleError([
                "code": OTPublisherError,
                "message": "Could not find publisher instance",
            ])
            return
        }

        publisher.degradationPreference = Utils.convertVideoDegradationPreference(
            degradationPreference
        )
    }

    @objc public func setPublishVideo(_ publishVideo: Bool) {
        guard let publisherId = self.publisherId else {
            strictUIViewContainer?.handleError([
                "code": OTPublisherError,
                "message": "Publisher ID is not set",
            ])
            return
        }

        guard let publisher = OTRN.sharedState.publishers[publisherId] else {
            strictUIViewContainer?.handleError([
                "code": OTPublisherError,
                "message": "Could not find publisher instance",
            ])
            return
        }

        publisher.publishVideo = publishVideo
    }

    @objc public func setCameraTorch(_ cameraTorch: Bool) {
        guard let publisherId = self.publisherId else {
            strictUIViewContainer?.handleError([
                "code": OTPublisherError,
                "message": "Publisher ID is not set",
            ])
            return
        }

        guard let publisher = OTRN.sharedState.publishers[publisherId] else {
            strictUIViewContainer?.handleError([
                "code": OTPublisherError,
                "message": "Could not find publisher instance",
            ])
            return
        }

        publisher.cameraTorch = cameraTorch
    }

    @objc public func setCameraZoomFactor(_ cameraZoomFactor: Float) {
        guard let publisherId = self.publisherId else {
            strictUIViewContainer?.handleError([
                "code": OTPublisherError,
                "message": "Publisher ID is not set",
            ])
            return
        }

        guard let publisher = OTRN.sharedState.publishers[publisherId] else {
            strictUIViewContainer?.handleError([
                "code": OTPublisherError,
                "message": "Could not find publisher instance",
            ])
            return
        }

        publisher.cameraZoomFactor = cameraZoomFactor
    }

    @objc public func setInputLanguage(_ language: String) {
        guard let publisherId = self.publisherId,
            let publisher = OTRN.sharedState.publishers[publisherId]
        else { return }
        applyInputLanguage(language, to: publisher)
    }

    private func applyInputLanguage(
        _ value: String?, to publisher: OTPublisher
    ) {
        let language = Utils.languageOrNil(value)
        publisher.captionsInputLanguage = language
        // The native setter drops a value it cannot apply without an error, so read it back.
        if !Utils.isSameLanguage(publisher.captionsInputLanguage, language) {
            print("OTRN: inputLanguage not applied: \(language ?? "nil")")
        }
    }

    @objc public func setVideoContentHint(_ videoContentHint: String) {
        guard let publisherId = self.publisherId else {
            strictUIViewContainer?.handleError([
                "code": OTPublisherError,
                "message": "Publisher ID is not set",
            ])
            return
        }

        guard let publisher = OTRN.sharedState.publishers[publisherId] else {
            strictUIViewContainer?.handleError([
                "code": OTPublisherError,
                "message": "Could not find publisher instance",
            ])
            return
        }

        publisher.videoCapture?.videoContentHint =
            Utils.convertVideoContentHint(videoContentHint)
    }

    @objc public func setMaxVideoBitrate(_ maxVideoBitrate: Int32) {
        guard let publisherId = self.publisherId else {
            strictUIViewContainer?.handleError([
                "code": OTPublisherError,
                "message": "Publisher ID is not set",
            ])
            return
        }

        guard let publisher = OTRN.sharedState.publishers[publisherId] else {
            strictUIViewContainer?.handleError([
                "code": OTPublisherError,
                "message": "Could not find publisher instance",
            ])
            return
        }

        publisher.maxVideoBitrate = maxVideoBitrate
    }

    @objc public func setVideoBitratePreset(_ videoBitratePreset: String) {
        guard let publisherId = self.publisherId else {
            strictUIViewContainer?.handleError([
                "code": OTPublisherError,
                "message": "Publisher ID is not set",
            ])
            return
        }

        guard let publisher = OTRN.sharedState.publishers[publisherId] else {
            strictUIViewContainer?.handleError([
                "code": OTPublisherError,
                "message": "Could not find publisher instance",
            ])
            return
        }

        if (videoBitratePreset != "") {
            publisher.videoBitratePreset = 
                Utils.convertVideoBitratePreset(videoBitratePreset)
        }
    }

    @objc public func setScaleBehavior(_ scaleBehavior: String) {
        guard let publisherId = self.publisherId else {
            strictUIViewContainer?.handleError([
                "code": OTPublisherError,
                "message": "Publisher ID is not set",
            ])
            return
        }

        guard let publisher = OTRN.sharedState.publishers[publisherId] else {
            strictUIViewContainer?.handleError([
                "code": OTPublisherError,
                "message": "Could not find publisher instance",
            ])
            return
        }
        publisher.viewScaleBehavior = scaleBehavior.toViewScaleBehavior
    }

    @objc public func setCameraPosition(_ cameraPosition: String) {
        guard let publisherId = self.publisherId else {
            strictUIViewContainer?.handleError([
                "code": OTPublisherError,
                "message": "Publisher ID is not set",
            ])
            return
        }

        guard let publisher = OTRN.sharedState.publishers[publisherId] else {
            strictUIViewContainer?.handleError([
                "code": OTPublisherError,
                "message": "Could not find publisher instance",
            ])
            return
        }
        publisher.cameraPosition = cameraPosition.toCameraPosition
    }

    @objc public func cleanup() {
        _cleanupImpl()
    }

    private func _cleanupImpl() {
        if let publisherId = self.publisherId {
            OTRN.sharedState.cancelPendingPublish(publisherId: publisherId)
        }

        guard let publisherId = self.publisherId,
            let publisher = OTRN.sharedState.publishers[publisherId]
        else { return }

        var error: OTError?

        if let isPublishing = OTRN.sharedState.isPublishing[publisherId] {
            if isPublishing {
                if let sessionId = publisher.session?.sessionId {
                    guard let session = OTRN.sharedState.sessions[sessionId]
                    else {
                        self.strictUIViewContainer?.handleError([
                            "code": OTPublisherError,
                            "message":
                                "Error destroying publisher. Could not find native session instance",
                        ])
                        return
                    }
                    if session.sessionConnectionStatus == .connected {
                        session.unpublish(publisher, error: &error)
                    }
                }
            }
        }

        if let err = error {
            self.strictUIViewContainer?.handleError([
                "code": String(err.code),
                "message": err.localizedDescription,
            ])
        } else {
            // Clean up publisher resources
            publisher.view?.removeFromSuperview()
            publisher.delegate = nil
            publisher.audioLevelDelegate = nil
            publisher.networkStatsDelegate = nil
            publisher.rtcStatsReportDelegate = nil
            OTRN.sharedState.publishers.removeValue(forKey: publisherId)
            OTRN.sharedState.isPublishing.removeValue(forKey: publisherId)
            self.publisherId = ""
            self.sessionId = ""
            self.currentSession = nil
            self.publisherUIView = nil
        }

    }

}

@MainActor
private final class PublisherDelegateHandler: NSObject, OTPublisherKitDelegate {

    weak var impl: OTRNPublisherImpl?

    init(impl: OTRNPublisherImpl) {
        super.init()
        self.impl = impl
    }

    nonisolated func publisher(_ publisher: OTPublisherKit, streamCreated stream: OTStream) {
        MainThread.run(publisher, stream) { [self] publisher, stream in
            guard let impl, impl.isCurrentPublisher(publisher) else { return }
            OTRN.sharedState.publisherStreams.updateValue(
                stream,
                forKey: stream.streamId
            )
            OTRN.sharedState.subscriberStreams.updateValue(
                stream,
                forKey: stream.streamId
            )
            let publisherId = Utils.getPublisherId(publisher as! OTPublisher)
            if !publisherId.isEmpty {
                OTRN.sharedState.isPublishing[publisherId] = true
                var streamInfo: [String: Any] = EventUtils.prepareJSStreamEventData(
                    stream
                )
                streamInfo["publisherId"] = publisherId
                Utils.setStreamObservers(stream: stream, isPublisherStream: true)
                impl.strictUIViewContainer?.handleStreamCreated(streamInfo)
            }
        }
    }

    nonisolated func publisher(_ publisher: OTPublisherKit, didFailWithError error: OTError) {
        MainThread.run(publisher, error) { [self] publisher, error in
            guard let impl, impl.isCurrentPublisher(publisher) else { return }
            let publisherId = Utils.getPublisherId(publisher as! OTPublisher)
            if !publisherId.isEmpty {
                let errorInfo: [String: Any] = EventUtils.prepareJSErrorEventData(
                    error
                )
                impl.strictUIViewContainer?.handleError(errorInfo)
            }
        }
    }

    nonisolated func publisher(
        _ publisher: OTPublisherKit,
        streamDestroyed stream: OTStream
    ) {
        MainThread.run(publisher, stream) { [self] publisher, stream in
            guard let impl, impl.isCurrentPublisher(publisher) else { return }
            OTRN.sharedState.streamObservers.removeValue(forKey: stream.streamId)
            OTRN.sharedState.publisherStreams.removeValue(forKey: stream.streamId)
            OTRN.sharedState.subscriberStreams.removeValue(forKey: stream.streamId)
            let publisherId = Utils.getPublisherId(publisher as! OTPublisher)
            if !publisherId.isEmpty {
                OTRN.sharedState.isPublishing[publisherId] = false
                var streamInfo: [String: Any] = EventUtils.prepareJSStreamEventData(
                    stream
                )
                streamInfo["publisherId"] = publisherId
                OTRN.sharedState.publishers[publisherId] = nil
                OTRN.sharedState.publishers.removeValue(forKey: publisherId)
                impl.strictUIViewContainer?.handleStreamDestroyed(streamInfo)
            }
        }
    }

    nonisolated func publisher(_ publisher: OTPublisherKit, muteForced: Bool) {
        MainThread.run(publisher) { [self] publisher in
            guard let impl, impl.isCurrentPublisher(publisher) else { return }
            let publisherId = Utils.getPublisherId(publisher as! OTPublisher)
            if !publisherId.isEmpty {
                impl.strictUIViewContainer?.handleMuteForced()
            }
        }
    }

    nonisolated func publisherVideoDisableWarning(_ publisher: OTPublisherKit) {
        MainThread.run(publisher) { [self] publisher in
            guard let impl, impl.isCurrentPublisher(publisher) else { return }
            let publisherId = Utils.getPublisherId(publisher as! OTPublisher)
            if !publisherId.isEmpty {
                impl.strictUIViewContainer?.handleVideoDisableWarning()
            }
        }
    }

    nonisolated func publisherVideoDisableWarningLifted(_ publisher: OTPublisherKit) {
        MainThread.run(publisher) { [self] publisher in
            guard let impl, impl.isCurrentPublisher(publisher) else { return }
            let publisherId = Utils.getPublisherId(publisher as! OTPublisher)
            if !publisherId.isEmpty {
                impl.strictUIViewContainer?.handleVideoDisableWarningLifted()
            }
        }
    }

    nonisolated func publisherVideoEnabled(
        _ publisher: OTPublisherKit,
        reason: OTPublisherVideoEventReason
    ) {
        MainThread.run(publisher) { [self] publisher in
            guard let impl, impl.isCurrentPublisher(publisher) else { return }
            var publisherInfo: [String: Any] = [:]
            publisherInfo["reason"] =
                Utils.convertOTPublisherVideoEventReasonToString(reason)
            let publisherId = Utils.getPublisherId(publisher as! OTPublisher)
            if !publisherId.isEmpty {
                impl.strictUIViewContainer?.handleVideoEnabled(publisherInfo)
            }
        }
    }
    nonisolated func publisherVideoDisabled(
        _ publisher: OTPublisherKit,
        reason: OTPublisherVideoEventReason
    ) {
        MainThread.run(publisher) { [self] publisher in
            guard let impl, impl.isCurrentPublisher(publisher) else { return }
            var publisherInfo: [String: Any] = [:]
            publisherInfo["reason"] =
                Utils.convertOTPublisherVideoEventReasonToString(reason)
            let publisherId = Utils.getPublisherId(publisher as! OTPublisher)
            if !publisherId.isEmpty {
                impl.strictUIViewContainer?
                    .handleVideoDisabled(publisherInfo)
            }

        }
    }
}

@MainActor
private final class PublisherAudioLevelDelegateHandler: NSObject,
    OTPublisherKitAudioLevelDelegate
{
    weak var impl: OTRNPublisherImpl?

    init(impl: OTRNPublisherImpl) {
        super.init()
        self.impl = impl
    }

    nonisolated func publisher(
        _ publisher: OTPublisherKit,
        audioLevelUpdated audioLevel: Float
    ) {
        MainThread.run(publisher) { [self] publisher in
            guard let impl, impl.isCurrentPublisher(publisher) else { return }
            let publisherId = Utils.getPublisherId(publisher as! OTPublisher)
            if !publisherId.isEmpty {
                impl.strictUIViewContainer?.handleAudioLevel(audioLevel)
            }
        }
    }
}

@MainActor
private final class PublisherNetworkStatsDelegateHandler: NSObject,
    OTPublisherKitNetworkStatsDelegate
{
    weak var impl: OTRNPublisherImpl?

    init(impl: OTRNPublisherImpl) {
        super.init()
        self.impl = impl
    }

    nonisolated func publisher(
        _ publisher: OTPublisherKit,
        audioNetworkStatsUpdated stats: [OTPublisherKitAudioNetworkStats]
    ) {
        let statsArray = stats.map { stat -> [String: Any] in
            [
                "connectionId": stat.connectionId,
                "subscriberId": stat.subscriberId,
                "audioPacketsLost": stat.audioPacketsLost,
                "audioBytesSent": stat.audioBytesSent,
                "audioPacketsSent": stat.audioPacketsSent,
                "timestamp": stat.timestamp,
            ]
        }
        guard
            let jsonData = try? JSONSerialization.data(withJSONObject: statsArray),
            let jsonString = String(data: jsonData, encoding: .utf8)
        else { return }

        MainThread.run(publisher, jsonString) { [self] publisher, jsonString in
            guard let impl, impl.isCurrentPublisher(publisher) else { return }
            impl.strictUIViewContainer?.handleAudioNetworkStats(jsonString)
        }
    }

    nonisolated func publisher(
        _ publisher: OTPublisherKit,
        videoNetworkStatsUpdated stats: [OTPublisherKitVideoNetworkStats]
    ) {
        let statsArray = stats.map { stat -> [String: Any] in
            [
                "connectionId": stat.connectionId,
                "subscriberId": stat.subscriberId,
                "videoPacketsLost": stat.videoPacketsLost,
                "videoBytesSent": stat.videoBytesSent,
                "videoPacketsSent": stat.videoPacketsSent,
                "timestamp": stat.timestamp,
            ]
        }
        guard
            let jsonData = try? JSONSerialization.data(withJSONObject: statsArray),
            let jsonString = String(data: jsonData, encoding: .utf8)
        else { return }

        MainThread.run(publisher, jsonString) { [self] publisher, jsonString in
            guard let impl, impl.isCurrentPublisher(publisher) else { return }
            impl.strictUIViewContainer?.handleVideoNetworkStats(jsonString)
        }
    }
}

@MainActor
private final class PublisherRtcStatsDelegateHandler: NSObject,
    OTPublisherKitRtcStatsReportDelegate
{
    weak var impl: OTRNPublisherImpl?

    init(impl: OTRNPublisherImpl) {
        super.init()
        self.impl = impl
    }

    nonisolated func publisher(
        _ publisher: OTPublisherKit,
        rtcStatsReport: [OTPublisherRtcStats]
    ) {
        let statsArray = rtcStatsReport.map { stat -> [String: Any] in
            [
                "connectionId": stat.connectionId,
                "jsonArrayOfReports": stat.jsonArrayOfReports,
            ]
        }
        guard
            let jsonData = try? JSONSerialization.data(withJSONObject: statsArray),
            let jsonString = String(data: jsonData, encoding: .utf8)
        else { return }

        MainThread.run(publisher, jsonString) { [self] publisher, jsonString in
            guard let impl, impl.isCurrentPublisher(publisher) else { return }
            impl.strictUIViewContainer?.handleRtcStatsReport(jsonString)
        }
    }
}
