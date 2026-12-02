export const createSubscriberHandlers = (
  updateEvent: (group: string, type: string, value: any) => void,
  subscriberEvents: any,
  logSubscriberVideoStats?: (event: any) => void,
  captureEvent?: (eventType: string, payload: any) => void
) => ({
  audioLevel: (event: any) => {
    updateEvent('subscriberEvents', 'audioLevel', true);
  },
  audioNetworkStats: (event: any) => {
    updateEvent('subscriberEvents', 'audioNetworkStats', true);
    captureEvent?.('subscriberAudioNetworkStats', event);
  },
  reconnected: (event: any) => {
    console.log('Subscriber reconnected event:', event);
    updateEvent('subscriberEvents', 'reconnected', true);
  },
  subscriberConnected: (event: any) => {
    console.log('Subscriber subscriberConnected event:', event);
    updateEvent('subscriberEvents', 'subscriberConnected', true);
  },
  subscriberDisconnected: (event: any) => {
    console.log('Subscriber subscriberDisconnected event:', event);
    updateEvent('subscriberEvents', 'subscriberDisconnected', true);
  },
  videoDataReceived: (event: any) => {
    updateEvent('subscriberEvents', 'videoDataReceived', true);
    captureEvent?.('subscriberVideoDataReceived', { stream: event?.stream });
  },
  videoDisabled: (event: any) => {
    updateEvent('subscriberEvents', 'videoDisabled', true);
  },
  videoEnabled: (event: any) => {
    updateEvent('subscriberEvents', 'videoEnabled', true);
  },
  videoNetworkStats: (event: any) => {
    logSubscriberVideoStats?.(event);
    updateEvent('subscriberEvents', 'videoNetworkStats', true);
    captureEvent?.('subscriberVideoNetworkStats', event);
  },
  mediaLinkStats: (event: any) => {
    updateEvent('subscriberEvents', 'mediaLinkStats', true);
    captureEvent?.('subscriberMediaLinkStats', event);
  },
  networkConditionChanged: (event: any) => {
    updateEvent('subscriberEvents', 'networkConditionChanged', true);
    captureEvent?.('subscriberNetworkConditionChanged', event);
  },
  videoQualityChanged: (event: any) => {
    updateEvent('subscriberEvents', 'videoQualityChanged', true);
    captureEvent?.('subscriberVideoQualityChanged', event);
  },
  rtcStatsReport: (event: any) => {
    updateEvent('subscriberEvents', 'rtcStatsReport', true);
  },
  captionReceived: (event: any) => {
    updateEvent('subscriberEvents', 'captionReceived', true);
    captureEvent?.('captionReceived', {
      text: event?.text,
      isFinal: event?.isFinal,
      stream: event?.stream,
    });
  },
  error: (event: any) => {
    updateEvent('subscriberEvents', 'error', true);
  },
  videoDisableWarning: (event: any) => {
    updateEvent('subscriberEvents', 'videoDisableWarning', true);
  },
  videoDisableWarningLifted: (event: any) => {
    updateEvent('subscriberEvents', 'videoDisableWarningLifted', true);
  },
});
