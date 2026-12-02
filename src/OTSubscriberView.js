import { nativeResolution } from './helpers/OTSubscriberHelper';
import React from 'react';
import PropTypes from 'prop-types';
import { OT } from './OT';
import OTRNSubscriber from './OTSubscriberNativeComponent';
import OTContext from './contexts/OTContext';
import { withParsedJsonStats, withStats } from './helpers/OTStatsHelper';

export default class OTSubscriberView extends React.Component {
  static defaultProps = {
    subscribeToAudio: true,
    subscribeToVideo: true,
    scaleBehavior: 'fill',
    style: {
      flex: 1,
    },
  };

  getRtcStatsReport() {
    //NOSONAR - this method is exposed externally
    OT.getSubscriberRtcStatsReport(this.context.sessionId);
  }

  componentWillUnmount() {
    OT.removeSubscriber(this.context.sessionId, this.props.streamId);
  }

  render() {
    const { streamId } = this.props;
    const subscriberProperties = this.context.subscriberProperties || {};
    const eventHandlers = this.context.eventHandlers;
    const streamProperties = this.context.streamProperties
      ? this.context.streamProperties[streamId]
      : undefined;
    const {
      audioVolume,
      preferredFrameRate,
      preferredResolution,
      subscribeToCaptions,
    } = {
      ...subscriberProperties,
      ...Object.fromEntries(
        Object.entries(streamProperties ?? {}).filter(
          ([, value]) => value !== undefined
        )
      ),
    };
    const subscribeToVideo =
      streamProperties?.subscribeToVideo ??
      subscriberProperties?.subscribeToVideo ??
      true;
    const subscribeToAudio =
      streamProperties?.subscribeToAudio ??
      subscriberProperties?.subscribeToAudio ??
      true;
    const scaleBehavior =
      streamProperties?.scaleBehavior ??
      subscriberProperties?.scaleBehavior ??
      'fill';
    const style = streamProperties?.style || this.context.style;
    return (
      <OTRNSubscriber
        sessionId={this.context.sessionId}
        streamId={streamId}
        emitAudioLevel={!!eventHandlers.audioLevel}
        emitAudioNetworkStats={!!eventHandlers.audioNetworkStats}
        emitVideoNetworkStats={!!eventHandlers.videoNetworkStats}
        emitMediaLinkStats={!!eventHandlers.mediaLinkStats}
        subscribeToAudio={subscribeToAudio}
        subscribeToVideo={subscribeToVideo}
        scaleBehavior={scaleBehavior}
        subscribeToCaptions={subscribeToCaptions ?? false}
        preferredFrameRate={preferredFrameRate ?? 32767}
        preferredResolution={nativeResolution(preferredResolution)}
        audioVolume={audioVolume ?? 100}
        onAudioLevel={
          eventHandlers.audioLevel
            ? (event) => {
                eventHandlers.audioLevel(event.nativeEvent);
              }
            : undefined
        }
        onAudioNetworkStats={
          eventHandlers.audioNetworkStats
            ? (event) => {
                eventHandlers.audioNetworkStats(
                  withParsedJsonStats(event.nativeEvent)
                );
              }
            : undefined
        }
        onSubscriberConnected={(event) => {
          eventHandlers.subscriberConnected?.(event.nativeEvent);
        }}
        onSubscriberDisconnected={(event) => {
          eventHandlers.subscriberDisconnected?.(event.nativeEvent);
        }}
        onSubscriberError={(event) => {
          eventHandlers.error?.(event.nativeEvent);
        }}
        onCaptionReceived={(event) => {
          eventHandlers.captionReceived?.(event.nativeEvent);
        }}
        onMediaLinkStats={
          eventHandlers.mediaLinkStats
            ? (event) => {
                eventHandlers.mediaLinkStats(
                  withStats(event.nativeEvent, 'OTSubscriber mediaLinkStats')
                );
              }
            : undefined
        }
        onNetworkConditionChanged={(event) => {
          eventHandlers.networkConditionChanged?.(
            withStats(event.nativeEvent, 'OTSubscriber networkConditionChanged')
          );
        }}
        onVideoDataReceived={(event) => {
          eventHandlers.videoDataReceived?.(event.nativeEvent);
        }}
        onVideoDisabled={(event) => {
          eventHandlers.videoDisabled?.(event.nativeEvent);
        }}
        onVideoDisableWarning={(event) => {
          eventHandlers.videoDisableWarning?.(event.nativeEvent);
        }}
        onVideoDisableWarningLifted={(event) => {
          eventHandlers.videoDisableWarningLifted?.(event.nativeEvent);
        }}
        onRtcStatsReport={(event) => {
          // The Fabric codegen type for this event is { stream, jsonStats: string }.
          // Keep backward compatibility by passing jsonStats unchanged, and also
          // provide parsed stats when jsonStats is valid JSON.
          eventHandlers.rtcStatsReport?.(
            withParsedJsonStats(event.nativeEvent)
          );
        }}
        onVideoEnabled={(event) => {
          eventHandlers.videoEnabled?.(event.nativeEvent);
        }}
        onReconnected={(event) => {
          eventHandlers.reconnected?.(event.nativeEvent);
        }}
        onVideoNetworkStats={
          eventHandlers.videoNetworkStats
            ? (event) => {
                eventHandlers.videoNetworkStats(
                  withParsedJsonStats(event.nativeEvent)
                );
              }
            : undefined
        }
        onVideoQualityChanged={(event) => {
          eventHandlers.videoQualityChanged?.(
            withStats(event.nativeEvent, 'OTSubscriber videoQualityChanged')
          );
        }}
        style={style}
      />
    );
  }
}

OTSubscriberView.propTypes = {
  streamId: PropTypes.string.isRequired,
};

OTSubscriberView.contextType = OTContext;
