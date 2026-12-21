//
//  EventUtils.swift
//  OpenTokReactNative
//
//  Created by Manik Sachdeva on 11/3/18.
//

import Foundation
import OpenTok

private extension ISO8601DateFormatter {
    // Shared formatter with millisecond precision for cross-platform consistency.
    // Using a static instance avoids repeated allocation on frequent callsites.
    static let withMilliseconds: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions.insert(.withFractionalSeconds)
        return f
    }()
}

class EventUtils {
    
    static func prepareJSConnectionEventData(_ connection: OTConnection) -> Dictionary<String, Any> {
        var connectionInfo: Dictionary<String, Any> = [:];
        guard connection != nil else { return connectionInfo }
        connectionInfo["connectionId"] = connection.connectionId;
        connectionInfo["creationTime"] = ISO8601DateFormatter.withMilliseconds.string(from: connection.creationTime);
        connectionInfo["data"] = connection.data;
        return connectionInfo;
    }
    
    static func prepareJSStreamEventData(_ stream: OTStream) -> Dictionary<String, Any> {
        var streamInfo: Dictionary<String, Any> = [:];
        guard OTRN.sharedState.sessions[stream.session.sessionId] != nil else { return streamInfo }
        streamInfo["streamId"] = stream.streamId;
        streamInfo["name"] = stream.name;
        streamInfo["connectionId"] = stream.connection.connectionId;
        streamInfo["connection"] = prepareJSConnectionEventData(stream.connection);
        streamInfo["hasAudio"] = stream.hasAudio;
        streamInfo["sessionId"] = stream.session.sessionId;
        streamInfo["hasVideo"] = stream.hasVideo;
        // ISO 8601 UTC format with millisecond precision for cross-platform consistency with Android.
        streamInfo["creationTime"] = ISO8601DateFormatter.withMilliseconds.string(from: stream.creationTime);
        streamInfo["height"] = stream.videoDimensions.height;
        streamInfo["width"] = stream.videoDimensions.width;
        streamInfo["videoType"] = stream.videoType == OTStreamVideoType.screen ? "screen" : "camera"
        return streamInfo;
    }
    
    static func prepareJSErrorEventData(_ error: OTError) -> Dictionary<String, Any> {
        var errorInfo: Dictionary<String, Any> = [:];
        errorInfo["code"] = String(error.code);
        errorInfo["message"] = error.localizedDescription;
        return errorInfo;
    }
    
    static func prepareStreamPropertyChangedEventData(_ changedProperty: String, oldValue: Any, newValue: Any, stream: Dictionary<String, Any>) -> Dictionary<String, Any> {
        var streamPropertyEventData: Dictionary<String, Any> = [:];
        streamPropertyEventData["sessionId"] = stream["sessionId"];
        streamPropertyEventData["oldValue"] = oldValue;
        streamPropertyEventData["newValue"] = newValue;
        streamPropertyEventData["stream"] = stream;
        streamPropertyEventData["changedProperty"] = changedProperty;
        return streamPropertyEventData
    }

    static func preparePublisherRtcStats(_ rtcStatsReport: [OTPublisherRtcStats]) -> [Dictionary<String, Any>] {
        var statsArray:[Dictionary<String, Any>] = [];
        for value in rtcStatsReport {
            var stats:Dictionary<String, Any> = [:];
            stats["connectionId"] = value.connectionId;
            stats["jsonArrayOfReports"] = value.jsonArrayOfReports;
            statsArray.append(stats);
        }
        return statsArray;
    }

    static func prepareTransportStats(_ transport: OTTransportStats) -> Dictionary<String, Any> {
        var transportStats: Dictionary<String, Any> = [:];
        transportStats["connectionEstimatedBandwidth"] = transport.connectionEstimatedBandwidth;
        transportStats["networkCondition"] = Utils.convertNetworkCondition(transport.networkCondition);
        transportStats["networkConditionReason"] = Utils.convertNetworkConditionReason(transport.networkConditionReason);
        return transportStats;
    }

    static func preparePublisherVideoLayerStats(_ layer: OTPublisherKitVideoLayerStats) -> Dictionary<String, Any> {
        var layerStats: Dictionary<String, Any> = [:];
        layerStats["width"] = layer.width;
        layerStats["height"] = layer.height;
        layerStats["encodedFrameRate"] = layer.encodedFrameRate.isFinite ? layer.encodedFrameRate : 0;
        layerStats["bitrate"] = layer.bitrate;
        layerStats["totalBitrate"] = layer.totalBitrate;
        layerStats["qualityLimitationReason"] = Utils.convertQualityLimitationReason(layer.qualityLimitationReason);
        if let scalabilityMode = layer.scalabilityMode {
            layerStats["scalabilityMode"] = scalabilityMode;
        }
        if let codec = layer.codec {
            layerStats["codec"] = codec;
        }
        return layerStats;
    }

    // JSONSerialization raises an Objective-C exception, which Swift can't catch, for values it can't
    // encode (NaN, Date, native objects, enums, non-string keys). Check first, so a bad value drops the event.
    static func jsonString(_ value: Any, file: StaticString = #fileID, line: UInt = #line) -> String? {
        guard JSONSerialization.isValidJSONObject(value),
              let data = try? JSONSerialization.data(withJSONObject: value) else {
            print("ERROR[OpenTok]: stats event dropped, payload is not valid JSON (\(file):\(line))");
            return nil;
        }
        return String(decoding: data, as: UTF8.self);
    }

    static func preparePublisherVideoNetworkStatsItem(_ value: OTPublisherKitVideoNetworkStats) -> Dictionary<String, Any> {
        var stats: Dictionary<String, Any> = [:];
        stats["connectionId"] = value.connectionId;
        stats["subscriberId"] = value.subscriberId;
        stats["videoPacketsLost"] = value.videoPacketsLost;
        stats["videoBytesSent"] = value.videoBytesSent;
        stats["videoPacketsSent"] = value.videoPacketsSent;
        stats["timestamp"] = value.timestamp;
        stats["startTime"] = value.startTime;
        stats["videoLayers"] = value.videoLayers.map { preparePublisherVideoLayerStats($0) };
        if let transport = value.transport {
            stats["transport"] = prepareTransportStats(transport);
        }
        return stats;
    }

    static func preparePublisherVideoNetworkStats(_ videoStats: [OTPublisherKitVideoNetworkStats]) -> [Dictionary<String, Any>] {
        return videoStats.map { preparePublisherVideoNetworkStatsItem($0) };
    }

    static func preparePublisherMediaLinkStats(_ value: OTPublisherKitMediaLinkStats) -> Dictionary<String, Any> {
        var stats: Dictionary<String, Any> = [:];
        stats["connectionId"] = value.connectionId;
        stats["subscriberId"] = value.subscriberId;
        stats["transport"] = prepareTransportStats(value.transport);
        return stats;
    }

    static func prepareSubscriberMediaLinkStats(_ value: OTSubscriberKitMediaLinkStats) -> Dictionary<String, Any> {
        var stats: Dictionary<String, Any> = [:];
        stats["transport"] = prepareTransportStats(value.transport);
        stats["remotePublisherTransport"] = prepareTransportStats(value.remotePublisherTransport);
        stats["networkDegradationSource"] = Utils.convertNetworkDegradationSource(value.networkDegradationSource);
        return stats;
    }

    static func preparePublisherAudioNetworkStats(_ audioStats: [OTPublisherKitAudioNetworkStats]) -> [Dictionary<String, Any>] {
        var statsArray:[Dictionary<String, Any>] = [];
        for value in audioStats {
            var stats: Dictionary<String, Any> = [:];
            stats["connectionId"] = value.connectionId;
            stats["subscriberId"] = value.subscriberId;
            stats["audioPacketsLost"] = value.audioPacketsLost;
            stats["audioPacketsSent"] = value.audioPacketsSent;
            stats["audioBytesSent"] = value.audioBytesSent;
            stats["timestamp"] = value.timestamp;
            stats["startTime"] = value.startTime;
            if let transport = value.transport {
                stats["transport"] = prepareTransportStats(transport);
            }
            statsArray.append(stats);
        }
        return statsArray;
    }
    
    static func prepareJSSenderStatsEventData(_ senderStats: OTSenderStats) -> Dictionary<String, Any> {
        var senderStatsEventData: Dictionary<String, Any> = [:];
        senderStatsEventData["connectionMaxAllocatedBitrate"] = senderStats.connectionMaxAllocatedBitrate;
        senderStatsEventData["connectionEstimatedBandwidth"] = senderStats.connectionEstimatedBandwidth;
        return senderStatsEventData;
    }
    
    static func prepareSubscriberVideoNetworkStatsEventData(_ videoStats: OTSubscriberKitVideoNetworkStats) -> Dictionary<String, Any> {
        var videoStatsEventData: Dictionary<String, Any> = [:];
        videoStatsEventData["videoPacketsLost"] = videoStats.videoPacketsLost;
        videoStatsEventData["videoBytesReceived"] = videoStats.videoBytesReceived;
        videoStatsEventData["videoPacketsReceived"] = videoStats.videoPacketsReceived;
        videoStatsEventData["timestamp"] = videoStats.timestamp;
        if let senderStats = videoStats.senderStats {
            videoStatsEventData["senderStats"] = prepareJSSenderStatsEventData(senderStats);
        }
        videoStatsEventData["width"] = videoStats.width;
        videoStatsEventData["height"] = videoStats.height;
        videoStatsEventData["decodedFrameRate"] = videoStats.decodedFrameRate.isFinite ? videoStats.decodedFrameRate : 0;
        videoStatsEventData["bitrate"] = videoStats.bitrate;
        videoStatsEventData["totalBitrate"] = videoStats.totalBitrate;
        videoStatsEventData["pauseCount"] = videoStats.pauseCount;
        videoStatsEventData["totalPausesDuration"] = videoStats.totalPausesDuration;
        videoStatsEventData["freezeCount"] = videoStats.freezeCount;
        videoStatsEventData["totalFreezesDuration"] = videoStats.totalFreezesDuration;
        if let codec = videoStats.codec {
            videoStatsEventData["codec"] = codec;
        }
        videoStatsEventData["senderQualityRestriction"] = Utils.convertQualityRestriction(videoStats.senderQualityRestriction);
        videoStatsEventData["remotePublisherQualityRestriction"] = Utils.convertQualityRestriction(videoStats.remotePublisherQualityRestriction);

        return videoStatsEventData;
    }
    
    static func prepareSubscriberAudioNetworkStatsEventData(_ audioStats: OTSubscriberKitAudioNetworkStats) -> Dictionary<String, Any> {
        var audioStatsEventData: Dictionary<String, Any> = [:];
        audioStatsEventData["audioPacketsLost"] = audioStats.audioPacketsLost;
        audioStatsEventData["audioBytesReceived"] = audioStats.audioBytesReceived;
        audioStatsEventData["audioPacketsReceived"] = audioStats.audioPacketsReceived;
        audioStatsEventData["timestamp"] = audioStats.timestamp;
        return audioStatsEventData;
    }
    
    static func prepareJSSessionEventData(_ session: OTSession) -> Dictionary<String, Any> {
        var sessionInfo: Dictionary<String, Any> = [:];
        sessionInfo["sessionId"] = session.sessionId;
        guard let connection = session.connection else { return sessionInfo };
        sessionInfo["connection"] = prepareJSConnectionEventData(connection);
        return sessionInfo;
    }
    
    static func createErrorMessage(_ message: String) -> Dictionary<String, String> {
        var errorInfo: Dictionary<String, String> = [:]
        errorInfo["message"] = message
        return errorInfo
    }
    
}
