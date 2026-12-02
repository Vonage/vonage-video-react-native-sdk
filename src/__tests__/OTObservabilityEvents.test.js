jest.mock('../NativeOpentok', () => ({ __esModule: true, default: {} }));
jest.mock('../OT', () => ({
  OT: { publish: jest.fn(), unpublish: jest.fn(), removeSubscriber: jest.fn() },
  checkAndroidPermissions: jest.fn(() => Promise.resolve()),
  nativeEvents: {},
}));
jest.mock('../OTPublisherNativeComponent', () => 'OTRNPublisher');
jest.mock('../OTSubscriberNativeComponent', () => 'OTRNSubscriber');
jest.mock('react-native', () => ({
  Platform: { OS: 'ios' },
  View: 'View',
}));

import OTPublisher from '../OTPublisher';
import OTSubscriberView from '../OTSubscriberView';

const transport = {
  connectionEstimatedBandwidth: 1500000,
  networkCondition: 'good',
  networkConditionReason: 'none',
};

const publisherMediaLinkStats = {
  connectionId: 'connection-1',
  subscriberId: 'subscriber-1',
  transport,
};

const publisherVideoStats = {
  connectionId: 'connection-1',
  subscriberId: 'subscriber-1',
  videoPacketsLost: 0,
  videoBytesSent: 1000,
  videoPacketsSent: 10,
  timestamp: 1700000000000,
  startTime: 1699999990000,
  videoLayers: [],
  transport,
};

const subscriberMediaLinkStats = {
  transport,
  remotePublisherTransport: transport,
  networkDegradationSource: 'none',
};

const subscriberVideoStats = {
  videoBytesReceived: 1000,
  videoPacketsLost: 0,
  videoPacketsReceived: 10,
  timestamp: 1700000000000,
  width: 640,
  height: 480,
  decodedFrameRate: 30,
  bitrate: 500000,
  totalBitrate: 550000,
  pauseCount: 0,
  totalPausesDuration: 0,
  freezeCount: 0,
  totalFreezesDuration: 0,
  senderQualityRestriction: 'none',
  remotePublisherQualityRestriction: 'none',
};

const stream = { streamId: 'stream-1', connectionId: 'connection-2' };

const nativeProp = (eventName) =>
  `on${eventName.charAt(0).toUpperCase()}${eventName.slice(1)}`;

const renderPublisher = (eventHandlers = {}) => {
  const publisher = new OTPublisher({
    eventHandlers,
    properties: {},
    style: {},
  });
  publisher.context = { sessionId: 'session-1' };
  publisher.state = {
    ...publisher.state,
    permissionsGranted: true,
    componentMounted: true,
  };
  return publisher.render().props;
};

const renderSubscriber = (eventHandlers = {}) => {
  const view = new OTSubscriberView({ streamId: 'stream-1' });
  view.context = {
    sessionId: 'session-1',
    subscriberProperties: {},
    eventHandlers,
  };
  return view.render().props;
};

describe('OTPublisher client observability events', () => {
  it('only requests mediaLinkStats from native when a handler is attached', () => {
    const withoutHandler = renderPublisher();
    expect(withoutHandler.emitMediaLinkStats).toBe(false);
    expect(withoutHandler.onMediaLinkStats).toBeUndefined();

    const withHandler = renderPublisher({ mediaLinkStats: jest.fn() });
    expect(withHandler.emitMediaLinkStats).toBe(true);
    expect(withHandler.onMediaLinkStats).toEqual(expect.any(Function));
  });

  it('passes the parsed array to mediaLinkStats', () => {
    const mediaLinkStats = jest.fn();
    renderPublisher({ mediaLinkStats }).onMediaLinkStats({
      nativeEvent: { jsonStats: JSON.stringify([publisherMediaLinkStats]) },
    });

    expect(mediaLinkStats).toHaveBeenCalledWith([publisherMediaLinkStats]);
  });

  it.each([
    [
      'networkConditionChanged',
      'networkConditionChange',
      publisherMediaLinkStats,
    ],
    ['videoQualityChanged', 'resolutionChange', publisherVideoStats],
  ])(
    'passes reason, jsonStats and parsed stats to %s',
    (eventName, reason, stats) => {
      const handler = jest.fn();
      const jsonStats = JSON.stringify(stats);
      renderPublisher({ [eventName]: handler })[nativeProp(eventName)]({
        nativeEvent: { reason, jsonStats },
      });

      expect(handler).toHaveBeenCalledWith({ reason, jsonStats, stats });
    }
  );

  it.each(['mediaLinkStats', 'networkConditionChanged', 'videoQualityChanged'])(
    'throws an error naming the source when %s has invalid jsonStats',
    (eventName) => {
      const props = renderPublisher({ [eventName]: jest.fn() });

      expect(() =>
        props[nativeProp(eventName)]({
          nativeEvent: { reason: 'none', jsonStats: '' },
        })
      ).toThrow(`OTPublisher ${eventName}: invalid jsonStats`);
    }
  );
});

describe('OTSubscriber client observability events', () => {
  it('only requests mediaLinkStats from native when a handler is attached', () => {
    const withoutHandler = renderSubscriber();
    expect(withoutHandler.emitMediaLinkStats).toBe(false);
    expect(withoutHandler.onMediaLinkStats).toBeUndefined();

    const withHandler = renderSubscriber({ mediaLinkStats: jest.fn() });
    expect(withHandler.emitMediaLinkStats).toBe(true);
    expect(withHandler.onMediaLinkStats).toEqual(expect.any(Function));
  });

  it.each([
    ['mediaLinkStats', undefined, subscriberMediaLinkStats],
    [
      'networkConditionChanged',
      'networkConditionChange',
      subscriberMediaLinkStats,
    ],
    ['videoQualityChanged', 'videoInterruption', subscriberVideoStats],
  ])(
    'passes stream, jsonStats and parsed stats to %s',
    (eventName, reason, stats) => {
      const handler = jest.fn();
      const jsonStats = JSON.stringify(stats);
      const nativeEvent = reason
        ? { stream, reason, jsonStats }
        : { stream, jsonStats };
      renderSubscriber({ [eventName]: handler })[nativeProp(eventName)]({
        nativeEvent,
      });

      expect(handler).toHaveBeenCalledWith({ ...nativeEvent, stats });
    }
  );

  it.each(['mediaLinkStats', 'networkConditionChanged', 'videoQualityChanged'])(
    'throws an error naming the source when %s has invalid jsonStats',
    (eventName) => {
      const props = renderSubscriber({ [eventName]: jest.fn() });

      expect(() =>
        props[nativeProp(eventName)]({
          nativeEvent: { stream, reason: 'none', jsonStats: '{"transport":' },
        })
      ).toThrow(`OTSubscriber ${eventName}: invalid jsonStats`);
    }
  );
});
