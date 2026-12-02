// We need to replace Java with Kotlin
// This file to add/migrate the Utility functions from Utils.java to Utils.kt

package com.opentokreactnative.utils

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableMap
import com.opentok.android.BaseVideoRenderer
import com.opentok.android.NetworkDegradationSource
import com.opentok.android.PublisherKit
import com.opentok.android.SubscriberKit
import com.opentok.android.TransportStats
import org.json.JSONObject

fun String?.toVideoScaleType(): String = when (this) {
    "fit" -> BaseVideoRenderer.STYLE_VIDEO_FIT
    "fill" -> BaseVideoRenderer.STYLE_VIDEO_FILL
    else -> BaseVideoRenderer.STYLE_VIDEO_FILL
}

fun Int.toNetworkConditionString(): String = when (this) {
    TransportStats.NETWORK_CONDITION_CRITICAL -> "critical"
    TransportStats.NETWORK_CONDITION_WARNING -> "warning"
    TransportStats.NETWORK_CONDITION_FAIR -> "fair"
    TransportStats.NETWORK_CONDITION_GOOD -> "good"
    TransportStats.NETWORK_CONDITION_EXCELLENT -> "excellent"
    else -> "unknown"
}

fun String?.toNetworkConditionReasonString(): String = when (this) {
    TransportStats.NETWORK_CONDITION_REASON_NONE -> "none"
    TransportStats.NETWORK_CONDITION_REASON_BANDWIDTH -> "bandwidth"
    TransportStats.NETWORK_CONDITION_REASON_PACKET_LOSS -> "packetLoss"
    TransportStats.NETWORK_CONDITION_REASON_NO_SUBSCRIBERS -> "noSubscribers"
    TransportStats.NETWORK_CONDITION_REASON_DOWNSTREAM_CONSTRAINT -> "downstreamConstraint"
    else -> "unknown"
}

fun String?.toQualityLimitationReasonString(): String = when (this) {
    PublisherKit.VIDEO_REASON_QUALITY_DEGRADATION_BANDWIDTH -> "bandwidth"
    PublisherKit.VIDEO_REASON_QUALITY_DEGRADATION_CPU -> "cpu"
    PublisherKit.VIDEO_REASON_QUALITY_DEGRADATION_OTHER -> "other"
    else -> "none"
}

fun Int.toQualityRestrictionString(): String = when (this) {
    SubscriberKit.SubscriberVideoStats.QUALITY_RESTRICTION_NONE -> "none"
    SubscriberKit.SubscriberVideoStats.QUALITY_RESTRICTION_SPATIAL -> "spatial"
    SubscriberKit.SubscriberVideoStats.QUALITY_RESTRICTION_TEMPORAL -> "temporal"
    SubscriberKit.SubscriberVideoStats.QUALITY_RESTRICTION_SPATIAL_AND_TEMPORAL -> "spatialAndTemporal"
    else -> "unknown"
}

fun Int.toNetworkDegradationSourceString(): String = when (this) {
    NetworkDegradationSource.NONE -> "none"
    NetworkDegradationSource.LOCAL -> "local"
    NetworkDegradationSource.REMOTE -> "remote"
    else -> "bothOrUnclear"
}

fun String?.toNetworkConditionChangedReasonString(): String = when (this) {
    PublisherKit.NETWORK_REASON_NETWORK_CONDITION_CHANGE -> "networkConditionChange"
    else -> toNetworkConditionReasonString()
}

fun String?.toPublisherVideoQualityChangedReasonString(): String = when (this) {
    PublisherKit.VIDEO_REASON_QUALITY_DEGRADATION_BANDWIDTH -> "bandwidth"
    PublisherKit.VIDEO_REASON_QUALITY_DEGRADATION_CPU -> "cpu"
    PublisherKit.VIDEO_REASON_QUALITY_DEGRADATION_OTHER -> "other"
    PublisherKit.VIDEO_REASON_CODEC_CHANGE -> "codecChange"
    PublisherKit.VIDEO_REASON_RESOLUTION_CHANGE -> "resolutionChange"
    else -> "none"
}

fun String?.toSubscriberVideoQualityChangedReasonString(): String = when (this) {
    SubscriberKit.VIDEO_REASON_INTERRUPTION -> "videoInterruption"
    SubscriberKit.VIDEO_REASON_CODEC_CHANGE -> "codecChange"
    SubscriberKit.VIDEO_REASON_RESOLUTION_CHANGE -> "resolutionChange"
    SubscriberKit.VIDEO_REASON_SENDER_QUALITY_RESTRICTION -> "senderQualityRestriction"
    else -> "none"
}

fun TransportStats.toWritableMap(): WritableMap = Arguments.createMap().apply {
    putDouble("connectionEstimatedBandwidth", connectionEstimatedBandwidth.toDouble())
    putString("networkCondition", networkCondition.toNetworkConditionString())
    putString("networkConditionReason", networkConditionReason.toNetworkConditionReasonString())
}

fun PublisherKit.VideoLayerStats.toWritableMap(): WritableMap = Arguments.createMap().apply {
    putInt("width", width)
    putInt("height", height)
    putDouble("encodedFrameRate", if (encodedFrameRate.isFinite()) encodedFrameRate else 0.0)
    putDouble("bitrate", bitrate.toDouble())
    putDouble("totalBitrate", totalBitrate.toDouble())
    putString("qualityLimitationReason", qualityLimitationReason.toQualityLimitationReasonString())
    scalabilityMode?.let { putString("scalabilityMode", it) }
    codec?.let { putString("codec", it) }
}

fun PublisherKit.PublisherAudioStats.toWritableMap(): WritableMap = Arguments.createMap().apply {
    putString("connectionId", connectionId)
    putString("subscriberId", subscriberId)
    putDouble("audioPacketsLost", audioPacketsLost.toDouble())
    putDouble("audioPacketsSent", audioPacketsSent.toDouble())
    putDouble("audioBytesSent", audioBytesSent.toDouble())
    // Sample time (native timeStamp), matching iOS. Previously this key carried startTime.
    putDouble("timestamp", timeStamp)
    putDouble("startTime", startTime)
    transport?.let { putMap("transport", it.toWritableMap()) }
}

fun PublisherKit.PublisherVideoStats.toWritableMap(): WritableMap = Arguments.createMap().apply {
    putString("connectionId", connectionId)
    putString("subscriberId", subscriberId)
    putDouble("videoPacketsLost", videoPacketsLost.toDouble())
    putDouble("videoBytesSent", videoBytesSent.toDouble())
    putDouble("videoPacketsSent", videoPacketsSent.toDouble())
    // Sample time (native timeStamp), matching iOS. Previously this key carried startTime.
    putDouble("timestamp", timeStamp)
    putDouble("startTime", startTime)
    val layers = Arguments.createArray()
    videoLayers?.forEach { layer -> layers.pushMap(layer.toWritableMap()) }
    putArray("videoLayers", layers)
    transport?.let { putMap("transport", it.toWritableMap()) }
}

fun PublisherKit.PublisherMediaLinkStats.toWritableMap(): WritableMap = Arguments.createMap().apply {
    putString("connectionId", connectionId)
    putString("subscriberId", subscriberId)
    transport?.let { putMap("transport", it.toWritableMap()) }
}

fun SubscriberKit.SubscriberMediaLinkStats.toWritableMap(): WritableMap = Arguments.createMap().apply {
    transport?.let { putMap("transport", it.toWritableMap()) }
    remotePublisherTransport?.let { putMap("remotePublisherTransport", it.toWritableMap()) }
    putString("networkDegradationSource", networkDegradationSource.toNetworkDegradationSourceString())
}

fun SubscriberKit.SubscriberVideoStats?.toStatsJson(): JSONObject {
    val stats = this
    return JSONObject().apply {
        put("videoPacketsLost", stats?.videoPacketsLost ?: 0)
        put("videoBytesReceived", stats?.videoBytesReceived ?: 0)
        put("videoPacketsReceived", stats?.videoPacketsReceived ?: 0)
        put("timestamp", stats?.timeStamp ?: 0.0)
        stats?.senderStats?.let { sender ->
            put("senderStats", JSONObject().apply {
                put("connectionMaxAllocatedBitrate", sender.connectionMaxAllocatedBitrate)
                put("connectionEstimatedBandwidth", sender.connectionEstimatedBandwidth)
            })
        }
        put("width", stats?.width ?: 0)
        put("height", stats?.height ?: 0)
        put("decodedFrameRate", stats?.decodedFrameRate?.takeIf { it.isFinite() } ?: 0.0)
        put("bitrate", stats?.bitrate ?: 0L)
        put("totalBitrate", stats?.totalBitrate ?: 0L)
        put("pauseCount", stats?.pauseCount ?: 0L)
        put("totalPausesDuration", stats?.totalPausesDuration ?: 0L)
        put("freezeCount", stats?.freezeCount ?: 0L)
        put("totalFreezesDuration", stats?.totalFreezesDuration ?: 0L)
        stats?.codec?.let { put("codec", it) }
        put(
            "senderQualityRestriction",
            (stats?.senderQualityRestriction
                ?: SubscriberKit.SubscriberVideoStats.QUALITY_RESTRICTION_UNKNOWN).toQualityRestrictionString()
        )
        put(
            "remotePublisherQualityRestriction",
            (stats?.remotePublisherQualityRestriction
                ?: SubscriberKit.SubscriberVideoStats.QUALITY_RESTRICTION_UNKNOWN).toQualityRestrictionString()
        )
    }
}
