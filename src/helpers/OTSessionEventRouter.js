import { OT } from '../OT';

const eventNames = [
  'onSessionConnected',
  'onSessionDisconnected',
  'onSessionError',
  'onMuteForced',
  'onSessionReconnecting',
  'onSessionReconnected',
  'onStreamPropertyChanged',
  'onStreamCreated',
  'onStreamDestroyed',
  'onSignalReceived',
  'onConnectionCreated',
  'onConnectionDestroyed',
  'onArchiveStarted',
  'onArchiveStopped',
];

const sessionHandlers = new Map();
let nativeSubscriptions = [];

const subscribeToNativeEvents = () => {
  if (nativeSubscriptions.length > 0) return;

  nativeSubscriptions = eventNames.map((eventName) =>
    OT[eventName]((event) => {
      const sessionId = event?.sessionId;
      if (!sessionId) return;
      sessionHandlers.get(sessionId)?.[eventName]?.(event);
    })
  );
};

const unsubscribeFromNativeEvents = () => {
  nativeSubscriptions.forEach((subscription) => subscription?.remove?.());
  nativeSubscriptions = [];
};

const registerSessionEventHandlers = (sessionId, handlers) => {
  sessionHandlers.set(sessionId, handlers);
  subscribeToNativeEvents();

  const unregister = () => {
    if (sessionHandlers.get(sessionId) !== handlers) return false;
    sessionHandlers.delete(sessionId);
    if (sessionHandlers.size === 0) {
      unsubscribeFromNativeEvents();
    }
    return true;
  };
  unregister.isCurrent = () => sessionHandlers.get(sessionId) === handlers;
  return unregister;
};

export { registerSessionEventHandlers };
