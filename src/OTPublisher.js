import React from 'react';
import { Platform, View } from 'react-native';
import PropTypes from 'prop-types';
import { isEqual } from 'underscore';
import uuid from 'react-native-uuid';
import { checkAndroidPermissions, OT } from './OT';
import OTRNPublisher from './OTPublisherNativeComponent';
import {
  addEventListener,
  removeEventListener,
  dispatchEvent,
  isConnected,
  getPublisherStream,
} from './helpers/OTSessionHelper';
import { sanitizeProperties } from './helpers/OTPublisherHelper';
import { createInputLanguageResolver } from './helpers/language';
import OTContext from './contexts/OTContext';

const parseStatsString = (rawStats) => {
  if (typeof rawStats !== 'string' || rawStats.length === 0) {
    return undefined;
  }

  try {
    return JSON.parse(rawStats);
  } catch {
    return undefined;
  }
};

const getParsedStatsPayload = (nativeEvent) => {
  if (!nativeEvent || typeof nativeEvent !== 'object') {
    return nativeEvent;
  }

  if (nativeEvent.stats !== undefined) {
    return nativeEvent.stats;
  }

  const parsedJsonStats = parseStatsString(nativeEvent.jsonStats);
  if (parsedJsonStats !== undefined) {
    return parsedJsonStats;
  }

  return nativeEvent.jsonStats ?? nativeEvent;
};

export default class OTPublisher extends React.Component {
  eventHandlers = {};
  publisherProperties = {};
  unmounted = false;
  videoTransformerQueue = Promise.resolve();
  videoTransformers = [];
  videoFilter = null;
  videoFiltersDisposed = false;
  resolveInputLanguage = createInputLanguageResolver();

  constructor(props) {
    super(props);
    const mergedProperties = {
      ...OTPublisher.defaultProps.properties,
      ...props.properties,
    };
    this.state = {
      publisherId: uuid.v4(),
      permissionsGranted: Platform.OS === 'ios',
    };
    this.publisherPropertiesInput = props.properties;
    this.publisherProperties = this.getPublisherProperties(mergedProperties);
    this.eventHandlers = props.eventHandlers;
    this.initComponent(props.eventHandlers);
  }

  componentDidMount() {
    addEventListener(
      this.context.sessionId,
      'sessionConnected',
      this.onSessionConnected
    );
  }

  getPublisherProperties(properties) {
    return {
      ...sanitizeProperties(properties),
      inputLanguage: this.resolveInputLanguage(properties?.inputLanguage),
    };
  }

  getCurrentPublisherProperties() {
    if (this.publisherPropertiesInput === this.props.properties) {
      return this.publisherProperties;
    }

    const nextProperties = this.getPublisherProperties(this.props.properties);
    this.publisherPropertiesInput = this.props.properties;
    if (!isEqual(this.publisherProperties, nextProperties)) {
      this.publisherProperties = nextProperties;
    }
    return this.publisherProperties;
  }

  onSessionConnected = () => {
    if (Platform.OS === 'android') {
      const { audioTrack, videoTrack, videoSource } =
        this.getCurrentPublisherProperties();
      const isScreenSharing = videoSource === 'screen';
      checkAndroidPermissions(audioTrack, videoTrack, isScreenSharing)
        .then(() => {
          OT.publish(this.context.sessionId, this.state.publisherId);
          this.setState({
            permissionsGranted: true,
          });
        })
        .catch(this.reportPermissionsError);
    } else {
      OT.publish(this.context.sessionId, this.state.publisherId);
    }
  };

  reportPermissionsError = (error) => {
    if (this.permissionsErrorReported) return;
    this.permissionsErrorReported = true;
    this.props.eventHandlers?.error?.(error);
  };

  initComponent = () => {
    this.eventHandlers.streamCreated = this.props.eventHandlers?.streamCreated;
    this.eventHandlers.streamDestroyed =
      this.props.eventHandlers?.streamDestroyed;
    this.eventHandlers.error = this.props.eventHandlers?.error;
    this.eventHandlers.audioLevel = this.props.eventHandlers?.audioLevel;
    this.eventHandlers.audioNetworkStats =
      this.props.eventHandlers?.audioNetworkStats;
    this.eventHandlers.rtcStatsReport =
      this.props.eventHandlers?.rtcStatsReport;
    this.eventHandlers.videoDisabled = this.props.eventHandlers?.videoDisabled;
    this.eventHandlers.videoDisableWarning =
      this.props.eventHandlers?.videoDisableWarning;
    this.eventHandlers.videoDisableWarningLifted =
      this.props.eventHandlers?.videoDisableWarningLifted;
    this.eventHandlers.videoEnabled = this.props.eventHandlers?.videoEnabled;
    this.eventHandlers.videoNetworkStats =
      this.props.eventHandlers?.videoNetworkStats;
    if (Platform.OS === 'android') {
      const { audioTrack, videoTrack, videoSource } = this.publisherProperties;
      const isScreenSharing = videoSource === 'screen';
      checkAndroidPermissions(audioTrack, videoTrack, isScreenSharing)
        .then(() => {
          if (this.context && isConnected(this.context.sessionId)) {
            setTimeout(
              () => OT.publish(this.context.sessionId, this.state.publisherId),
              0
            );
          }
          this.setState({
            permissionsGranted: true,
          });
        })
        .catch(this.reportPermissionsError);
    } else {
      // Context and publisherId might not be available immediately
      // So we delay the publish call slightly
      setTimeout(() => {
        if (this.context && isConnected(this.context.sessionId)) {
          OT.publish(this.context.sessionId, this.state.publisherId);
        }
      }, 100);
    }
  };

  getRtcStatsReport() {
    //NOSONAR - this method is exposed externally
    OT.getPublisherRtcStatsReport(
      this.context.sessionId,
      this.state.publisherId
    );
  }

  assertVideoFilterPublisherAvailable() {
    if (this.videoFiltersDisposed) {
      throw Object.assign(new Error('Publisher has been removed.'), {
        code: 'OT_INVALID_STATE',
      });
    }
  }

  queueVideoTransformerUpdate(update) {
    // Serialize both APIs, including calls made before an earlier promise settles.
    const pending = this.videoTransformerQueue.then(async () => {
      this.assertVideoFilterPublisherAvailable();
      await update();
    });
    // A failed operation must not prevent the next operation from running.
    this.videoTransformerQueue = pending.catch(() => {});
    return pending;
  }

  setVideoTransformers(transformers = []) {
    //NOSONAR - this method is exposed externally
    const snapshot = transformers.map((transformer) => ({ ...transformer }));
    return this.queueVideoTransformerUpdate(async () => {
      await OT.setVideoTransformers(
        this.context.sessionId,
        this.state.publisherId,
        snapshot
      );
      this.assertVideoFilterPublisherAvailable();
      this.videoTransformers = snapshot;
      this.videoFilter = null;
    });
  }

  setAudioTransformers(transformers = []) {
    //NOSONAR - this method is exposed externally
    OT.setAudioTransformers(
      this.context.sessionId,
      this.state.publisherId,
      transformers
    );
  }

  // Mirrors the Web SDK's Publisher.applyVideoFilter().
  // NOTE (mobile): backgroundReplacement expects a LOCAL image file path — unlike
  // the Web SDK's backgroundImgUrl, a remote URL is not fetched by the native
  // media library, so download the image to a local file first.
  async applyVideoFilter(filter) {
    //NOSONAR - this method is exposed externally
    let transformer;
    let appliedFilter;
    if (filter && filter.type === 'backgroundBlur') {
      // Default only when omitted — '', null, false and 0 are invalid inputs and
      // must reach the check below rather than being silently treated as 'High'.
      const blurStrength =
        filter.blurStrength === undefined ? 'High' : filter.blurStrength;
      if (blurStrength !== 'Low' && blurStrength !== 'High') {
        throw new Error(
          `applyVideoFilter: blurStrength must be "Low" or "High" (got "${filter.blurStrength}").`
        );
      }
      appliedFilter = { type: 'backgroundBlur', blurStrength };
      // Values match the Vonage Media Library's radius and are sent unchanged.
      transformer = {
        name: 'BackgroundBlur',
        properties: JSON.stringify({ radius: blurStrength }),
      };
    } else if (filter && filter.type === 'backgroundReplacement') {
      if (
        typeof filter.backgroundImgUrl !== 'string' ||
        filter.backgroundImgUrl.length === 0
      ) {
        throw new Error(
          'applyVideoFilter: backgroundReplacement requires a non-empty ' +
            'backgroundImgUrl (a local image file path on mobile).'
        );
      }
      appliedFilter = {
        type: 'backgroundReplacement',
        backgroundImgUrl: filter.backgroundImgUrl,
      };
      transformer = {
        name: 'BackgroundReplacement',
        properties: JSON.stringify({
          image_file_path: filter.backgroundImgUrl,
        }),
      };
    } else {
      throw new Error(
        `applyVideoFilter: unsupported filter type "${
          filter && filter.type
        }". Use "backgroundBlur" or "backgroundReplacement".`
      );
    }
    await this.queueVideoTransformerUpdate(async () => {
      if (this.videoTransformers.length > 0 && this.videoFilter === null) {
        throw Object.assign(
          new Error(
            'Remove custom video transformers before applying a video filter.'
          ),
          { name: 'OT_NOT_SUPPORTED', code: 'OT_NOT_SUPPORTED' }
        );
      }
      await OT.setVideoTransformers(
        this.context.sessionId,
        this.state.publisherId,
        [transformer]
      );
      this.assertVideoFilterPublisherAvailable();
      this.videoTransformers = [transformer];
      this.videoFilter = appliedFilter;
    });
  }

  async clearVideoFilter() {
    //NOSONAR - this method is exposed externally
    await this.queueVideoTransformerUpdate(async () => {
      // Clearing a built-in filter never removes a custom transformer pipeline.
      if (this.videoFilter === null) {
        return;
      }
      await OT.setVideoTransformers(
        this.context.sessionId,
        this.state.publisherId,
        []
      );
      this.assertVideoFilterPublisherAvailable();
      this.videoTransformers = [];
      this.videoFilter = null;
    });
  }

  getVideoFilter() {
    //NOSONAR - this method is exposed externally
    // Report only the last successful update and never expose mutable state.
    return this.videoFilter === null ? null : { ...this.videoFilter };
  }

  componentWillUnmount() {
    this.videoFiltersDisposed = true;
    this.videoTransformers = [];
    this.videoFilter = null;
    OT.unpublish(this.context.sessionId, this.state.publisherId);
    const publisherStreamId = getPublisherStream(
      this.context.sessionId,
      this.state.publisherId
    );
    if (publisherStreamId) {
      const event = {
        streamId: publisherStreamId,
        nativeEvent: {
          streamId: publisherStreamId,
        },
      };
      this.onStreamDestroyed(event);
    }
    this.unmounted = true;
    removeEventListener(
      this.context.sessionId,
      'sessionConnected',
      this.onSessionConnected
    );
  }

  getPrePermissionViewStyle = () => ({
    backgroundColor: '#000',
    ...this.props.style,
  });

  onStreamDestroyed = (event) => {
    if (this.unmounted) return;
    dispatchEvent(
      this.context.sessionId,
      'publisherStreamDestroyed',
      event,
      this.state.publisherId
    );
    this.props.eventHandlers?.streamDestroyed?.(event.nativeEvent);
  };

  onError = (event) => {
    this.props.eventHandlers?.error?.(event.nativeEvent);
  };

  onStreamCreated = (event) => {
    dispatchEvent(
      this.context.sessionId,
      'publisherStreamCreated',
      event.nativeEvent,
      this.state.publisherId
    );
    this.props.eventHandlers?.streamCreated?.(event.nativeEvent);
  };

  onAudioLevel = (event) => {
    this.props.eventHandlers?.audioLevel?.(event.nativeEvent);
  };

  onMuteForced = () => {
    this.props.eventHandlers?.muteForced?.();
  };

  onAudioNetworkStats = (event) => {
    this.props.eventHandlers?.audioNetworkStats?.(
      getParsedStatsPayload(event.nativeEvent)
    );
  };

  onRtcStatsReport = (event) => {
    this.props.eventHandlers?.rtcStatsReport?.(
      getParsedStatsPayload(event.nativeEvent)
    );
  };

  onVideoDisabled = (event) => {
    this.props.eventHandlers?.videoDisabled?.(event.nativeEvent);
  };

  onVideoDisableWarning = (event) => {
    this.props.eventHandlers?.videoDisableWarning?.(event.nativeEvent);
  };

  onVideoDisableWarningLifted = (event) => {
    this.props.eventHandlers?.videoDisableWarningLifted?.(event.nativeEvent);
  };

  onVideoEnabled = (event) => {
    this.props.eventHandlers?.videoEnabled?.(event.nativeEvent);
  };

  onVideoNetworkStats = (event) => {
    this.props.eventHandlers?.videoNetworkStats?.(
      getParsedStatsPayload(event.nativeEvent)
    );
  };

  render() {
    const publisherProperties = this.getCurrentPublisherProperties();
    return this.state.permissionsGranted ? (
      <OTRNPublisher
        sessionId={this.context.sessionId}
        publisherId={this.state.publisherId}
        emitAudioLevel={!!this.props.eventHandlers?.audioLevel}
        emitAudioNetworkStats={!!this.props.eventHandlers?.audioNetworkStats}
        emitVideoNetworkStats={!!this.props.eventHandlers?.videoNetworkStats}
        onError={this.onError}
        onStreamCreated={this.onStreamCreated}
        onStreamDestroyed={this.onStreamDestroyed}
        onAudioLevel={
          this.props.eventHandlers?.audioLevel ? this.onAudioLevel : undefined
        }
        onMuteForced={this.onMuteForced}
        onAudioNetworkStats={
          this.props.eventHandlers?.audioNetworkStats
            ? this.onAudioNetworkStats
            : undefined
        }
        onRtcStatsReport={this.onRtcStatsReport}
        onVideoDisabled={this.onVideoDisabled}
        onVideoDisableWarning={this.onVideoDisableWarning}
        onVideoDisableWarningLifted={this.onVideoDisableWarningLifted}
        onVideoEnabled={this.onVideoEnabled}
        onVideoNetworkStats={
          this.props.eventHandlers?.videoNetworkStats
            ? this.onVideoNetworkStats
            : undefined
        }
        style={this.props.style}
        {...publisherProperties}
      />
    ) : (
      <View style={this.getPrePermissionViewStyle()} />
    );
  }
}

OTPublisher.propTypes = {
  eventHandlers: PropTypes.object,
  properties: PropTypes.object,
  style: PropTypes.any,
};

OTPublisher.defaultProps = {
  eventHandlers: {},
  properties: {
    degradationPreference: -1,
    publishAudio: true,
    publishVideo: true,
    audioBitrate: 40000,
    audioFallback: {
      publisher: false,
      subscriber: true,
    },
    audioTrack: true,
    cameraPosition: 'front',
    enableDtx: false,
    frameRate: 30,
    name: '',
    publishCaptions: false,
    scalableScreenshare: false,
    allowAudioCaptureWhileMuted: false,
    publishSenderStats: false,
    resolution: 'MEDIUM',
    videoTrack: true,
    videoSource: 'camera',
    videoContentHint: '',
    maxVideoBitrate: 0,
    videoBitratePreset: 'default',
    scaleBehavior: 'fill',
    preferredVideoCodecs: '',
  },
  style: {
    flex: 1,
  },
};

OTPublisher.contextType = OTContext;
