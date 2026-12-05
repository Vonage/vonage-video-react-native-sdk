import React, { Component } from 'react';
import { View } from 'react-native';
import PropTypes from 'prop-types';
import { OT } from './OT';
import {
  dispatchEvent,
  setIsConnected,
  addStream,
  removeStream,
  clearStreams,
} from './helpers/OTSessionHelper';
import { handleError } from './OTError';
import { logOT } from './helpers/OTHelper';
import OTContext from './contexts/OTContext';
import { sanitizeSessionOptions } from './helpers/OTSessionHelper';
import { OTRN_PACKAGE_INFO } from './generated/packageInfo';
import { registerSessionEventHandlers } from './helpers/OTSessionEventRouter';

export default class OTSession extends Component {
  eventHandlers = {};

  constructor(props) {
    super(props);
    this.validateProps();
    this.eventHandlers = props.eventHandlers;
  }

  componentDidMount() {
    // Side effects (initSession/connect/native event registration) belong in a
    // lifecycle method, not the constructor, so the component is safe under
    // React concurrent rendering / StrictMode (which speculatively constructs
    // and discards instances).
    this.initComponent();
  }

  validateProps() {
    const { apiKey, applicationId } = this.props;
    const packageName = OTRN_PACKAGE_INFO.name;

    // Check if using an OpenTok package
    const isOpentokPackage = packageName.includes('opentok');

    if (isOpentokPackage && applicationId) {
      console.error(
        `[${packageName}] Error: The "applicationId" prop is not supported in OpenTok packages. ` +
          'Please use "apiKey" instead. ' +
          'If you need to use applicationId, install @vonage/client-sdk-video-react-native.'
      );
      throw new Error(
        `applicationId is not supported in ${packageName}. Use apiKey instead.`
      );
    }

    if (isOpentokPackage && apiKey == null) {
      throw new Error(
        `apiKey is required for ${packageName}. Please provide the apiKey prop.`
      );
    }

    if (apiKey == null && applicationId == null) {
      throw new Error('Either apiKey or applicationId must be provided.');
    }
  }

  async initSession(apiKey, sessionId, token) {
    if (apiKey && sessionId && token) {
      logOT({
        apiKey,
        sessionId,
        action: 'rn_initialize',
        proxyUrl: this.props.options?.proxyUrl,
      });
    } else {
      handleError('Please check your credentials.');
    }
    this.unregisterSessionEvents = registerSessionEventHandlers(sessionId, {
      onSessionConnected: (event) => {
        this.connecting = false;
        this.connectionId = event.connectionId;
        setIsConnected(sessionId, true);
        this.eventHandlers?.sessionConnected?.(event);
        dispatchEvent(sessionId, 'sessionConnected', event);
        if (Object.keys(this.props.signal).length > 0) {
          this.signal(this.props.signal);
        }
      },
      onStreamCreated: (event) => {
        this.eventHandlers?.streamCreated?.(event);
        if (event.connectionId !== this.connectionId) {
          addStream(sessionId, event.streamId);
        }
        dispatchEvent(sessionId, 'streamCreated', event);
      },
      onStreamDestroyed: (event) => {
        this.eventHandlers?.streamDestroyed?.(event);
        removeStream(sessionId, event.streamId);
        dispatchEvent(sessionId, 'streamDestroyed', event);
      },
      onSignalReceived: (event) => {
        this.eventHandlers?.signal?.(event);
      },
      onSessionError: (event) => {
        if (this.connecting) {
          this.reportConnectError(event);
          return;
        }
        this.eventHandlers?.error?.(event);
      },
      onConnectionCreated: (event) => {
        this.eventHandlers?.connectionCreated?.(event);
      },
      onConnectionDestroyed: (event) => {
        this.eventHandlers?.connectionDestroyed?.(event);
      },
      onArchiveStarted: (event) => {
        this.eventHandlers?.archiveStarted?.(event);
      },
      onArchiveStopped: (event) => {
        this.eventHandlers?.archiveStopped?.(event);
      },
      onMuteForced: (event) => {
        this.eventHandlers?.muteForced?.(event);
      },
      onSessionReconnecting: (event) => {
        this.eventHandlers?.sessionReconnecting?.(event);
      },
      onSessionReconnected: (event) => {
        this.eventHandlers?.sessionReconnected?.(event);
      },
      onStreamPropertyChanged: (event) => {
        this.eventHandlers?.streamPropertyChanged?.(event);
      },
      onSessionDisconnected: (event) => {
        setIsConnected(sessionId, false);
        this.eventHandlers?.sessionDisconnected?.(event);
      },
    });

    OT.initSession(
      apiKey,
      sessionId,
      sanitizeSessionOptions(this.props.options)
    );
    if (this.props.encryptionSecret) {
      this.setEncryptionSecret(this.props.encryptionSecret);
    }
    this.connecting = true;
    this.connectErrorReported = false;
    Promise.resolve(OT.connect(sessionId, token)).catch((error) => {
      this.reportConnectError({
        code: error?.code,
        message: error?.message,
        sessionId,
      });
    });
  }

  // A failed connect can arrive as a promise rejection, a sessionError event,
  // or both, so report only the first one per connect attempt.
  reportConnectError(error) {
    if (this.connectErrorReported) return;
    this.connectErrorReported = true;
    this.connecting = false;
    this.eventHandlers?.error?.(error);
  }

  initComponent = () => {
    const { apiKey, applicationId, token, sessionId } = this.props;
    this.initSession(applicationId || apiKey, sessionId, token);
  };

  reportIssue() {
    return OT.reportIssue(this.props.sessionId);
  }

  getCapabilities() {
    return OT.getCapabilities(this.props.sessionId);
  }

  forceMuteAll(excludedStreamIds) {
    return OT.forceMuteAll(this.props.sessionId, excludedStreamIds || []);
  }

  forceMuteStream(streamId) {
    return OT.forceMuteStream(this.props.sessionId, streamId);
  }

  disableForceMute() {
    return OT.disableForceMute(this.props.sessionId);
  }

  signal(signalObj) {
    OT.sendSignal(
      this.props.sessionId,
      signalObj.type || '',
      signalObj.data || '',
      signalObj.to || ''
    );
  }

  setEncryptionSecret(value) {
    OT.setEncryptionSecret(this.props.sessionId, value);
  }

  forceDisconnect(connectionId) {
    return OT.forceDisconnect(this.props.sessionId, connectionId);
  }

  disconnectSession(sessionId) {
    OT.disconnect(sessionId);
  }

  componentDidUpdate(previousProps) {
    this.eventHandlers = this.props.eventHandlers;

    const shouldUseDefault = (value, defaultValue) =>
      value === undefined ? defaultValue : value;

    const shouldUpdate = (key, defaultValue) => {
      const previous = shouldUseDefault(previousProps[key], defaultValue);
      const current = shouldUseDefault(this.props[key], defaultValue);
      return previous !== current;
    };

    const updateSessionProperty = (key, defaultValue) => {
      if (shouldUpdate(key, defaultValue)) {
        const value = shouldUseDefault(this.props[key], defaultValue);
        if (key === 'signal') {
          this.signal(value);
        }
        if (key === 'encryptionSecret') {
          this.setEncryptionSecret(value);
        }
      }
    };

    updateSessionProperty('signal', {});
    updateSessionProperty('encryptionSecret', undefined);
  }

  componentWillUnmount() {
    const { sessionId } = this.props;
    const unregisterSessionEvents = this.unregisterSessionEvents;
    const ownsSessionRegistration =
      unregisterSessionEvents?.isCurrent?.() ?? false;
    if (ownsSessionRegistration) {
      setIsConnected(sessionId, false);
      this.disconnectSession(sessionId);
      clearStreams(sessionId);
    }
    unregisterSessionEvents?.();
    this.unregisterSessionEvents = undefined;
  }

  render() {
    const { style, children, sessionId, applicationId, token } = this.props;
    const apiKey = applicationId || this.props.apiKey;

    if (children && sessionId && apiKey && token) {
      return (
        <OTContext.Provider
          value={{ sessionId, connectionId: this.connectionId }}
        >
          <View style={style}>{children}</View>
        </OTContext.Provider>
      );
    }
    return <View />;
  }
}

OTSession.propTypes = {
  apiKey: PropTypes.string,
  applicationId: PropTypes.string,
  sessionId: PropTypes.string.isRequired,
  token: PropTypes.string.isRequired,
  children: PropTypes.oneOfType([
    PropTypes.element,
    PropTypes.arrayOf(PropTypes.element),
  ]),
  style: PropTypes.any,
  eventHandlers: PropTypes.object,
  options: PropTypes.object,
  signal: PropTypes.object,
  encryptionSecret: PropTypes.string,
};

OTSession.defaultProps = {
  eventHandlers: {},
  options: {},
  signal: {},
  style: {
    flex: 1,
  },
};
