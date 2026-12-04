import React, { PureComponent } from 'react';
import { View } from 'react-native';
import PropTypes from 'prop-types';
import { isEqual } from 'underscore';
import { OT } from './OT';
import {
  addEventListener,
  removeEventListener,
  getStreams,
  getPublisherStreams,
} from './helpers/OTSessionHelper';
import OTSubscriberView from './OTSubscriberView';

import { sanitizeStreamProperties } from './helpers/OTSubscriberHelper';

import OTContext from './contexts/OTContext';

export default class OTSubscriber extends PureComponent {
  constructor(props, context) {
    super(props, context);
    let initialStreams = [...getStreams(this.context.sessionId)];
    if (props.subscribeToSelf) {
      getPublisherStreams(this.context.sessionId).forEach((streamId) => {
        if (!initialStreams.includes(streamId)) {
          initialStreams.push(streamId);
        }
      });
    }
    this.state = {
      streams: initialStreams,
    };
    this.streamPropertiesInput = props.streamProperties;
    this.sanitizedStreamProperties = this.sanitizeStreamProperties(
      props.streamProperties
    );
    this.initComponent();
  }

  sanitizeStreamProperties(streamProperties) {
    const sanitized = Object.fromEntries(
      Object.entries(streamProperties ?? {}).map(([streamId, properties]) => [
        streamId,
        { ...properties },
      ])
    );
    sanitizeStreamProperties(sanitized);
    return sanitized;
  }

  getStreamProperties() {
    if (this.streamPropertiesInput === this.props.streamProperties) {
      return this.sanitizedStreamProperties;
    }

    const next = this.sanitizeStreamProperties(this.props.streamProperties);
    this.streamPropertiesInput = this.props.streamProperties;
    if (!isEqual(this.sanitizedStreamProperties, next)) {
      this.sanitizedStreamProperties = next;
    }
    return this.sanitizedStreamProperties;
  }

  getContextValue() {
    const streamProperties = this.getStreamProperties();
    const sessionId = this.context.sessionId;
    if (
      !this.contextValue ||
      this.contextValue.sessionId !== sessionId ||
      this.contextValue.subscriberProperties !== this.props.properties ||
      this.contextValue.streamProperties !== streamProperties ||
      this.contextValue.eventHandlers !== this.props.eventHandlers ||
      this.contextValue.style !== this.props.style
    ) {
      this.contextValue = {
        sessionId,
        subscriberProperties: this.props.properties,
        streamProperties,
        eventHandlers: this.props.eventHandlers,
        style: this.props.style,
      };
    }
    return this.contextValue;
  }

  initComponent = () => {
    addEventListener(
      this.context.sessionId,
      'streamCreated',
      this.streamCreatedHandler
    );
    addEventListener(
      this.context.sessionId,
      'publisherStreamCreated',
      this.publisherStreamCreatedHandler
    );
    addEventListener(
      this.context.sessionId,
      'publisherStreamDestroyed',
      this.publisherStreamDestroyedHandler
    );
    addEventListener(
      this.context.sessionId,
      'streamDestroyed',
      this.streamDestroyedHandler
    );
    addEventListener(
      this.context.sessionId,
      'subscriberConnected',
      this.subscriberConnectedHandler
    );
  };

  publisherStreamCreatedHandler = (stream) => {
    if (this.props.subscribeToSelf) {
      this.streamCreatedHandler(stream);
    }
  };

  streamCreatedHandler = (stream) => {
    this.setState((prevState) => {
      if (prevState.streams.includes(stream.streamId)) {
        return null;
      }
      return { streams: [...prevState.streams, stream.streamId] };
    });
  };
  streamDestroyedHandler = (stream) => {
    this.setState((prevState) => {
      const streams = prevState.streams.filter(
        (item) => item !== stream.streamId
      );
      return streams.length === prevState.streams.length ? null : { streams };
    });
  };

  subscriberConnectedHandler = (event) => {
    this.props.eventHandlers?.subscriberConnected?.(event.nativeEvent);
  };

  publisherStreamDestroyedHandler = (stream) => {
    if (this.props.subscribeToSelf) {
      const streamId = stream.streamId ?? stream.nativeEvent?.streamId;
      this.streamDestroyedHandler({ streamId });
    }
  };
  getRtcStatsReport() {
    OT.getSubscriberRtcStatsReport(this.context.sessionId);
  }

  componentWillUnmount() {
    removeEventListener(
      this.context.sessionId,
      'streamCreated',
      this.streamCreatedHandler
    );
    removeEventListener(
      this.context.sessionId,
      'publisherStreamCreated',
      this.publisherStreamCreatedHandler
    );
    removeEventListener(
      this.context.sessionId,
      'publisherStreamDestroyed',
      this.publisherStreamDestroyedHandler
    );
    removeEventListener(
      this.context.sessionId,
      'streamDestroyed',
      this.streamDestroyedHandler
    );
    removeEventListener(
      this.context.sessionId,
      'subscriberConnected',
      this.subscriberConnectedHandler
    );
  }

  render() {
    const contextValue = this.getContextValue();

    // `children` is a render-prop function. Only invoke it when it actually is
    // one; any other value (undefined, or element children passed by mistake)
    // falls back to the default subscriber-view rendering instead of throwing
    // "children is not a function" from render.
    if (typeof this.props.children !== 'function') {
      const containerStyle = this.props.containerStyle;
      const childrenWithStreams = this.state.streams.map((streamId) => (
        <OTSubscriberView
          key={streamId}
          streamId={streamId}
          style={this.props.style}
        />
      ));
      return (
        <OTContext.Provider value={contextValue}>
          <View style={containerStyle}>{childrenWithStreams}</View>
        </OTContext.Provider>
      );
    }

    const renderedChildren = this.props.children(this.state.streams);
    if (renderedChildren) {
      return (
        <OTContext.Provider value={contextValue}>
          {renderedChildren}
        </OTContext.Provider>
      );
    }

    return null;
  }
}

const viewPropTypes = View.propTypes;
OTSubscriber.propTypes = {
  ...viewPropTypes,
  children: PropTypes.func,
  properties: PropTypes.object,
  eventHandlers: PropTypes.object,
  streamProperties: PropTypes.object,
  containerStyle: PropTypes.object,
  getRtcStatsReport: PropTypes.object,
  subscribeToSelf: PropTypes.bool,
};

OTSubscriber.defaultProps = {
  properties: {},
  eventHandlers: {},
  streamProperties: {},
  containerStyle: {},
  subscribeToSelf: false,
  getRtcStatsReport: {},
};

OTSubscriber.contextType = OTContext;
