package com.opentokreactnative.utils

import com.opentok.android.Publisher
import org.junit.Assert.assertEquals
import org.junit.Test

class KotlinUtilsTest {
    @Test
    fun parsesValidPreferredResolution() {
        assertEquals(640 to 480, parsePreferredResolution("640x480"))
    }

    @Test
    fun defaultsMalformedPreferredResolution() {
        val defaultResolution = 32767 to 32767

        assertEquals(defaultResolution, parsePreferredResolution(null))
        assertEquals(defaultResolution, parsePreferredResolution("640"))
        assertEquals(defaultResolution, parsePreferredResolution("640x480x1"))
        assertEquals(defaultResolution, parsePreferredResolution("widthxheight"))
        assertEquals(defaultResolution, parsePreferredResolution("0x480"))
        assertEquals(defaultResolution, parsePreferredResolution("32768x480"))
    }

    @Test
    fun mapsSupportedPublisherFrameRates() {
        assertEquals(Publisher.CameraCaptureFrameRate.FPS_1, 1.toCameraCaptureFrameRate())
        assertEquals(Publisher.CameraCaptureFrameRate.FPS_7, 7.toCameraCaptureFrameRate())
        assertEquals(Publisher.CameraCaptureFrameRate.FPS_15, 15.toCameraCaptureFrameRate())
        assertEquals(Publisher.CameraCaptureFrameRate.FPS_30, 30.toCameraCaptureFrameRate())
    }

    @Test
    fun defaultsUnsupportedPublisherFrameRates() {
        assertEquals(Publisher.CameraCaptureFrameRate.FPS_30, null.toCameraCaptureFrameRate())
        assertEquals(Publisher.CameraCaptureFrameRate.FPS_30, 24.toCameraCaptureFrameRate())
    }

    @Test
    fun mapsSupportedPublisherResolutions() {
        assertEquals(Publisher.CameraCaptureResolution.LOW, "LOW".toCameraCaptureResolution())
        assertEquals(Publisher.CameraCaptureResolution.MEDIUM, "MEDIUM".toCameraCaptureResolution())
        assertEquals(Publisher.CameraCaptureResolution.HIGH, "HIGH".toCameraCaptureResolution())
        assertEquals(
            Publisher.CameraCaptureResolution.HIGH_1080P,
            "HIGH_1080P".toCameraCaptureResolution()
        )
    }

    @Test
    fun defaultsUnsupportedPublisherResolutions() {
        assertEquals(Publisher.CameraCaptureResolution.MEDIUM, null.toCameraCaptureResolution())
        assertEquals(Publisher.CameraCaptureResolution.MEDIUM, "4K".toCameraCaptureResolution())
    }
}
