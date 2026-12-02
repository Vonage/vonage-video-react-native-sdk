//
//  Utils.swift
//  OpenTokReactNative
//
//  Created by Manik Sachdeva on 11/3/18.
//  Copyright © 2018 TokBox Inc. All rights reserved.
//

import Foundation
import OpenTok

class Utils {
    static func sanitizeCameraResolution(_ resolution: Any)
        -> OTCameraCaptureResolution
    {
        guard let cameraResolution = resolution as? String else {
            return .medium
        }
        switch cameraResolution {
        case "HIGH_1080P":
            return .high1080p
        case "HIGH":
            return .high
        case "LOW":
            return .low
        default:
            return .medium
        }
    }

    static func sanitizeFrameRate(_ frameRate: Any) -> OTCameraCaptureFrameRate
    {
        guard let cameraFrameRate = frameRate as? Int else {
            return OTCameraCaptureFrameRate(rawValue: 30)!
        }
        return OTCameraCaptureFrameRate(rawValue: cameraFrameRate)!
    }

    static func sanitizePreferredFrameRate(_ frameRate: Any) -> Float {
        guard let sanitizedFrameRate = frameRate as? Float else {
            return Float.greatestFiniteMagnitude
        }
        return sanitizedFrameRate
    }

    static func sanitizePreferredResolution(_ resolution: Any) -> CGSize {
        guard let preferredRes = resolution as? [String: Any] else {
            return CGSize(
                width: CGFloat.greatestFiniteMagnitude,
                height: CGFloat.greatestFiniteMagnitude)
        }
        return CGSize(
            width: preferredRes["width"] as! CGFloat,
            height: preferredRes["height"] as! CGFloat)
    }

    static func sanitizeCameraZoomFactor(_ cameraZoomFactor: Any) -> Float {
        guard let sanitizedZoomFactor = cameraZoomFactor as? Float else {
            return 1.0
        }
        return sanitizedZoomFactor
    }

    static func sanitizeBooleanProperty(_ property: Any) -> Bool {
        guard let prop = property as? Bool else { return true }
        return prop
    }

    static func sanitizeStringProperty(_ property: Any) -> String {
        guard let prop = property as? String else { return "" }
        return prop
    }

    static func getPublisherId(_ publisher: OTPublisher) -> String {
        let publisherIds = OTRN.sharedState.publishers.filter {
            $0.value == publisher
        }
        guard let publisherId = publisherIds.first else { return "" }
        return publisherId.key
    }

    static func convertOTSubscriberVideoEventReasonToString(
        _ reason: OTSubscriberVideoEventReason
    ) -> String {
        switch reason {
        case OTSubscriberVideoEventReason.publisherPropertyChanged:
            return "PublisherPropertyChanged"
        case OTSubscriberVideoEventReason.subscriberPropertyChanged:
            return "SubscriberPropertyChanged"
        case OTSubscriberVideoEventReason.qualityChanged:
            return "QualityChanged"
        case OTSubscriberVideoEventReason.codecNotSupported:
            return "CodecNotSupported"
        @unknown default:
            return "Unknown"
        }
    }

    static func convertOTPublisherVideoEventReasonToString(
        _ reason: OTPublisherVideoEventReason
    ) -> String {
        switch reason {
        case OTPublisherVideoEventReason.publisherPropertyChanged:
            return "PublisherPropertyChanged"
        case OTPublisherVideoEventReason.qualityChanged:
            return "QualityChanged"
        @unknown default:
            return "Unknown"
        }
    }
    static func convertNetworkCondition(_ condition: OTNetworkCondition)
        -> String
    {
        switch condition {
        case .critical:
            return "critical"
        case .warning:
            return "warning"
        case .fair:
            return "fair"
        case .good:
            return "good"
        case .excellent:
            return "excellent"
        default:
            return "unknown"
        }
    }
    static func convertNetworkConditionReason(_ reason: OTNetworkReason)
        -> String
    {
        switch reason {
        case .none:
            return "none"
        case .bandwidth:
            return "bandwidth"
        case .packetLoss:
            return "packetLoss"
        case .noSubscribers:
            return "noSubscribers"
        case .downstreamConstraint:
            return "downstreamConstraint"
        default:
            return "unknown"
        }
    }
    static func convertQualityLimitationReason(
        _ reason: OTPublisherVideoEventReason
    ) -> String {
        switch reason {
        case .qualityDegradationBandwidth:
            return "bandwidth"
        case .qualityDegradationCPU:
            return "cpu"
        case .qualityDegradationOther:
            return "other"
        default:
            return "none"
        }
    }
    static func convertQualityRestriction(_ restriction: OTQualityRestriction)
        -> String
    {
        switch restriction {
        case .none:
            return "none"
        case .spatial:
            return "spatial"
        case .temporal:
            return "temporal"
        case .spatialAndTemporal:
            return "spatialAndTemporal"
        default:
            return "unknown"
        }
    }
    static func convertNetworkDegradationSource(
        _ source: OTNetworkDegradationSource
    ) -> String {
        switch source {
        case .none:
            return "none"
        case .local:
            return "local"
        case .remote:
            return "remote"
        default:
            return "bothOrUnclear"
        }
    }
    static func convertNetworkConditionChangedReason(
        _ reason: OTNetworkReason
    ) -> String {
        switch reason {
        case .networkConditionChange:
            return "networkConditionChange"
        default:
            return convertNetworkConditionReason(reason)
        }
    }
    static func convertPublisherVideoQualityChangedReason(
        _ reason: OTPublisherVideoEventReason
    ) -> String {
        switch reason {
        case .qualityDegradationBandwidth:
            return "bandwidth"
        case .qualityDegradationCPU:
            return "cpu"
        case .qualityDegradationOther:
            return "other"
        case .codecChange:
            return "codecChange"
        case .resolutionChange:
            return "resolutionChange"
        default:
            return "none"
        }
    }
    static func convertSubscriberVideoQualityChangedReason(
        _ reason: OTSubscriberVideoEventReason
    ) -> String {
        switch reason {
        case .videoInterruption:
            return "videoInterruption"
        case .codecChange:
            return "codecChange"
        case .resolutionChange:
            return "resolutionChange"
        case .senderQualityRestriction:
            return "senderQualityRestriction"
        default:
            return "none"
        }
    }

    static func sanitizeIncludeServer(_ value: Any)
        -> OTSessionICEIncludeServers
    {
        var includeServers = OTSessionICEIncludeServers.all
        if let includeServer = value as? String, includeServer == "custom" {
            includeServers = OTSessionICEIncludeServers.custom
        }
        return includeServers
    }

    static func sanitizeTransportPolicy(_ value: Any)
        -> OTSessionICETransportPolicy
    {
        var transportPolicy = OTSessionICETransportPolicy.all
        if let policy = value as? String, policy == "relay" {
            transportPolicy = OTSessionICETransportPolicy.relay
        }
        return transportPolicy
    }

    static func sanitiseServerList(_ serverList: Any) -> [(
        urls: [String], userName: String, credential: String
    )] {
        var iceServerList: [([String], String, String)] = []

        if let serverList = serverList as? [[String: Any]] {
            for server in serverList {
                if let urls = server["urls"] as? [String],
                    let username = server["username"] as? String,
                    let credential = server["credential"] as? String
                {
                    iceServerList.append((urls, username, credential))
                }
            }
        }
        return iceServerList
    }

    static func sanitizeIceServer(
        _ serverList: Any, _ transportPolicy: Any, _ filterOutLanCandidates: Any, _ includeServer: Any
    ) -> OTSessionICEConfig {
        let myICEServerConfiguration: OTSessionICEConfig = OTSessionICEConfig()
        myICEServerConfiguration.includeServers = Utils.sanitizeIncludeServer(
            includeServer)
        myICEServerConfiguration.transportPolicy =
            Utils.sanitizeTransportPolicy(transportPolicy)
        myICEServerConfiguration.filterOutLanCandidates = Utils.sanitizeBooleanProperty(
            filterOutLanCandidates)
        let serverList = Utils.sanitiseServerList(serverList)
        for server in serverList {
            for url in server.urls {
                myICEServerConfiguration.addICEServer(
                    withURL: url, userName: server.userName,
                    credential: server.credential, error: nil)
            }
        }
        return myICEServerConfiguration
    }

    static func convertVideoContentHint(_ videoContentHint: Any)
        -> OTVideoContentHint
    {
        guard let contentHint = videoContentHint as? String else {
            return OTVideoContentHint.none
        }
        switch contentHint {
        case "motion":
            return OTVideoContentHint.motion
        case "detail":
            return OTVideoContentHint.detail
        case "text":
            return OTVideoContentHint.text
        default:
            return OTVideoContentHint.none
        }
    }

    static func convertVideoBitratePreset(_ videoBitratePreset: Any)
        -> OTVideoBitratePreset
    {
        guard let contentHint = videoBitratePreset as? String else {
            return OTVideoBitratePreset.default
        }
        switch contentHint {
        case "bw_saver":
            return OTVideoBitratePreset.bwSaver
        case "extra_bw_saver":
            return OTVideoBitratePreset.extraBwSaver
        default:
            return OTVideoBitratePreset.default
        }
    }

    static func convertVideoDegradationPreference(_ degradationPreference: Any)
        -> OTDegradationPreference
    {
        let rawValue = (degradationPreference as? Int32).map(Int.init) ?? -1
        return OTDegradationPreference(rawValue: rawValue)
            ?? OTDegradationPreference(rawValue: -1)!
    }

    static func convertPreferredVideoCodecs(_ preferredVideoCodecs: Any)
        -> OTVideoCodecPreference?
    {
        guard let preferredVideoCodecsStr = preferredVideoCodecs as? String else {
            return nil
        }

        print("preferredVideoCodecs: \(preferredVideoCodecsStr)")

        if preferredVideoCodecsStr.isEmpty {
            return nil
        } else if preferredVideoCodecsStr == "automatic" {
            return OTVideoCodecPreference.automatic()
        }

        let codecNames = preferredVideoCodecsStr
            .split(separator: ";")
            .map { $0.trimmingCharacters(in: .whitespaces).uppercased() }

        var codecTypes: [NSNumber] = []

        for codecName in codecNames {
            switch codecName {
            case "VP9":
                codecTypes.append(NSNumber(value: OTVideoCodecType.VP9.rawValue))
            case "VP8":
                codecTypes.append(NSNumber(value: OTVideoCodecType.VP8.rawValue))
            case "H264":
                codecTypes.append(NSNumber(value: OTVideoCodecType.H264.rawValue))
            default:
                break
            }
        }

        if codecTypes.isEmpty {
            return nil
        }
        return OTVideoCodecPreference.manual(withCodecs: codecTypes)
    }

    static func setStreamObservers(stream: OTStream, isPublisherStream: Bool) {
        let streamId = stream.streamId

        // Video dimensions observer
        let dimensionsObserver = stream.observe(
            \.videoDimensions, options: [.old, .new]
        ) { stream, change in
            guard let oldDimensions = change.oldValue,
                let newDimensions = change.newValue,
                oldDimensions != newDimensions
            else { return }

            let oldValue = [
                "width": oldDimensions.width,
                "height": oldDimensions.height,
            ]
            let newValue = [
                "width": newDimensions.width,
                "height": newDimensions.height,
            ]

            checkAndEmitStreamPropertyChangeEvent(
                streamId,
                changedProperty: "videoDimensions",
                oldValue: oldValue,
                newValue: newValue,
                isPublisherStream: isPublisherStream
            )
        }

        // Audio observer
        let audioObserver = stream.observe(\.hasAudio, options: [.old, .new]) {
            stream, change in
            guard let oldValue = change.oldValue,
                let newValue = change.newValue,
                oldValue != newValue
            else { return }

            checkAndEmitStreamPropertyChangeEvent(
                streamId,
                changedProperty: "hasAudio",
                oldValue: oldValue,
                newValue: newValue,
                isPublisherStream: isPublisherStream
            )
        }

        // Video observer
        let videoObserver = stream.observe(\.hasVideo, options: [.old, .new]) {
            stream, change in
            guard let oldValue = change.oldValue,
                let newValue = change.newValue,
                oldValue != newValue
            else { return }

            checkAndEmitStreamPropertyChangeEvent(
                streamId,
                changedProperty: "hasVideo",
                oldValue: oldValue,
                newValue: newValue,
                isPublisherStream: isPublisherStream
            )
        }

        // Captions observer
        let captionsObserver = stream.observe(
            \.hasCaptions, options: [.old, .new]
        ) { stream, change in
            guard let oldValue = change.oldValue,
                let newValue = change.newValue,
                oldValue != newValue
            else { return }

            checkAndEmitStreamPropertyChangeEvent(
                streamId,
                changedProperty: "hasCaptions",
                oldValue: oldValue,
                newValue: newValue,
                isPublisherStream: isPublisherStream
            )
        }

        // Store all observers
        OTRN.sharedState.streamObservers.updateValue(
            [
                dimensionsObserver, audioObserver, videoObserver,
                captionsObserver,
            ],
            forKey: streamId
        )
    }

    static func checkAndEmitStreamPropertyChangeEvent(
        _ streamId: String,
        changedProperty: String,
        oldValue: Any,
        newValue: Any,
        isPublisherStream: Bool
    ) {
        guard
            let stream = isPublisherStream
                ? OTRN.sharedState.publisherStreams[streamId]
                : OTRN.sharedState.subscriberStreams[streamId]
        else { return }

        let streamInfo: [String: Any] = EventUtils.prepareJSStreamEventData(
            stream)
        let eventData: [String: Any] =
            EventUtils.prepareStreamPropertyChangedEventData(
                changedProperty,
                oldValue: oldValue,
                newValue: newValue,
                stream: streamInfo
            )
        OTRN.sharedState.opentokModule?.emit(onStreamPropertyChanged: eventData)
    }
}

extension String {
    var toViewScaleBehavior: OTVideoViewScaleBehavior {
        switch self {
        case "fit":
            return .fit
        default:
            return .fill
        }
    }
}

extension String {
    var toCameraPosition: AVCaptureDevice.Position {
        switch self {
        case "front":
            return .front
        case "back":
            return .back
        default:
            return .back
        }
    }
}
