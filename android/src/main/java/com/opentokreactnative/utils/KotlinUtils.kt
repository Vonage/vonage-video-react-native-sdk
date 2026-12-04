// We need to replace Java with Kotlin
// This file to add/migrate the Utility functions from Utils.java to Utils.kt

package com.opentokreactnative.utils

import com.opentok.android.BaseVideoRenderer
import com.opentok.android.Publisher
import com.opentok.android.VideoUtils

private const val DEFAULT_PREFERRED_DIMENSION = 32767

fun String?.toVideoScaleType(): String = when (this) {
    "fit" -> BaseVideoRenderer.STYLE_VIDEO_FIT
    "fill" -> BaseVideoRenderer.STYLE_VIDEO_FILL
    else -> BaseVideoRenderer.STYLE_VIDEO_FILL
}

internal fun parsePreferredResolution(value: String?): Pair<Int, Int> {
    val dimensions = value?.split('x', limit = 3)
    val width = dimensions?.getOrNull(0)?.toIntOrNull()
    val height = dimensions?.getOrNull(1)?.toIntOrNull()
    if (
        dimensions?.size != 2 ||
        width == null || width !in 1..DEFAULT_PREFERRED_DIMENSION ||
        height == null || height !in 1..DEFAULT_PREFERRED_DIMENSION
    ) {
        return DEFAULT_PREFERRED_DIMENSION to DEFAULT_PREFERRED_DIMENSION
    }
    return width to height
}

fun String?.toPreferredResolution(): VideoUtils.Size {
    val (width, height) = parsePreferredResolution(this)
    return VideoUtils.Size(width, height)
}

fun Number?.toCameraCaptureFrameRate(): Publisher.CameraCaptureFrameRate = when (this?.toInt()) {
    1 -> Publisher.CameraCaptureFrameRate.FPS_1
    7 -> Publisher.CameraCaptureFrameRate.FPS_7
    15 -> Publisher.CameraCaptureFrameRate.FPS_15
    else -> Publisher.CameraCaptureFrameRate.FPS_30
}

fun String?.toCameraCaptureResolution(): Publisher.CameraCaptureResolution = when (this) {
    "LOW" -> Publisher.CameraCaptureResolution.LOW
    "HIGH" -> Publisher.CameraCaptureResolution.HIGH
    "HIGH_1080P" -> Publisher.CameraCaptureResolution.HIGH_1080P
    else -> Publisher.CameraCaptureResolution.MEDIUM
}
