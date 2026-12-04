import { nativeResolution } from './helpers/OTSubscriberHelper';
import React from 'react';
import PropTypes from 'prop-types';
import { OT } from './OT';
import OTRNSubscriber from './OTSubscriberNativeComponent';
import OTContext from './contexts/OTContext';
import { createTranslationLanguageResolver } from './helpers/language';

const withParsedJsonStats = (nativeEvent) => {
  if (!nativeEvent || typeof nativeEvent !== 'object') {
    return nativeEvent;
  }

  if (nativeEvent.stats !== undefined) {
    return nativeEvent;
  }

  const { jsonStats } = nativeEvent;

  if (typeof jsonStats !== 'string' || jsonStats.length === 0) {
    return nativeEvent;
  }

  try {
    return {
      ...nativeEvent,
      stats: JSON.parse(jsonStats),
    };
  } catch {
    return nativeEvent;
  }
};

export default class OTSubscriberView extends React.PureComponent {
  static defaultProps = {
    subscribeToAudio: true,
    subscribeToVideo: true,
    scaleBehavior: 'fill',
    style: {
      flex: 1,
    },
  };

  resolveTranslationLanguage = createTranslationLanguageResolver();

  getRtcStatsReport() {
    //NOSONAR - this method is exposed externally
    OT.getSubscriberRtcStatsReport(this.context.sessionId);
  }

  componentWillUnmount() {
    OT.removeSubscriber(this.context.sessionId, this.props.streamId);
  }

  getEventHandlers = () => this.context.eventHandlers ?? {};

  onAudioLevel = (event) => {
    this.getEventHandlers().audioLevel?.(event.nativeEvent);
  };

  onAudioNetworkStats = (event) => {
    this.getEventHandlers().audioNetworkStats?.(
      withParsedJsonStats(event.nativeEvent)
    );
  };

  onSubscriberConnected = (event) => {
    this.getEventHandlers().subscriberConnected?.(event.nativeEvent);
  };

  onSubscriberDisconnected = (event) => {
    this.getEventHandlers().subscriberDisconnected?.(event.nativeEvent);
  };

  onSubscriberError = (event) => {
    this.getEventHandlers().error?.(event.nativeEvent);
  };

  onCaptionReceived = (event) => {
    this.getEventHandlers().captionReceived?.(event.nativeEvent);
  };

  onVideoDataReceived = (event) => {
    this.getEventHandlers().videoDataReceived?.(event.nativeEvent);
  };

  onVideoDisabled = (event) => {
    this.getEventHandlers().videoDisabled?.(event.nativeEvent);
  };

  onVideoDisableWarning = (event) => {
    this.getEventHandlers().videoDisableWarning?.(event.nativeEvent);
  };

  onVideoDisableWarningLifted = (event) => {
    this.getEventHandlers().videoDisableWarningLifted?.(event.nativeEvent);
  };

  onRtcStatsReport = (event) => {
    this.getEventHandlers().rtcStatsReport?.(
      withParsedJsonStats(event.nativeEvent)
    );
  };

  onVideoEnabled = (event) => {
    this.getEventHandlers().videoEnabled?.(event.nativeEvent);
  };

  onReconnected = (event) => {
    this.getEventHandlers().reconnected?.(event.nativeEvent);
  };

  onVideoNetworkStats = (event) => {
    this.getEventHandlers().videoNetworkStats?.(
      withParsedJsonStats(event.nativeEvent)
    );
  };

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
      translationLanguage,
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
        subscribeToAudio={subscribeToAudio}
        subscribeToVideo={subscribeToVideo}
        scaleBehavior={scaleBehavior}
        subscribeToCaptions={subscribeToCaptions ?? false}
        translationLanguage={this.resolveTranslationLanguage(
          translationLanguage
        )}
        preferredFrameRate={preferredFrameRate ?? 32767}
        preferredResolution={nativeResolution(preferredResolution)}
        audioVolume={audioVolume ?? 100}
        onAudioLevel={
          eventHandlers.audioLevel
            ? this.onAudioLevel
            : undefined
        }
        onAudioNetworkStats={
          eventHandlers.audioNetworkStats
            ? this.onAudioNetworkStats
            : undefined
        }
        onSubscriberConnected={this.onSubscriberConnected}
        onSubscriberDisconnected={this.onSubscriberDisconnected}
        onSubscriberError={this.onSubscriberError}
        onCaptionReceived={this.onCaptionReceived}
        onVideoDataReceived={this.onVideoDataReceived}
        onVideoDisabled={this.onVideoDisabled}
        onVideoDisableWarning={this.onVideoDisableWarning}
        onVideoDisableWarningLifted={this.onVideoDisableWarningLifted}
        onRtcStatsReport={this.onRtcStatsReport}
        onVideoEnabled={this.onVideoEnabled}
        onReconnected={this.onReconnected}
        onVideoNetworkStats={
          eventHandlers.videoNetworkStats
            ? this.onVideoNetworkStats
            : undefined
        }
        style={style}
      />
    );
  }
}

OTSubscriberView.propTypes = {
  streamId: PropTypes.string.isRequired,
};

OTSubscriberView.contextType = OTContext;
