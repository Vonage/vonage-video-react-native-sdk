jest.mock('../OTPublisherNativeComponent', () => 'OTRNPublisher');
jest.mock('../OTSubscriberNativeComponent', () => 'OTRNSubscriber');
jest.mock('../OT', () => ({
  OT: { publish: jest.fn(), removeSubscriber: jest.fn(), unpublish: jest.fn() },
  checkAndroidPermissions: jest.fn(() => Promise.resolve()),
  nativeEvents: {},
}));
jest.mock('../helpers/OTSessionHelper', () => ({
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
  dispatchEvent: jest.fn(),
  getStreams: jest.fn(() => []),
  getPublisherStreams: jest.fn(() => []),
  getPublisherStream: jest.fn(() => null),
  isConnected: jest.fn(() => false),
}));

import OTPublisher from '../OTPublisher';
import OTSubscriber from '../OTSubscriber';
import OTSubscriberView from '../OTSubscriberView';
import {
  addEventListener,
  removeEventListener,
} from '../helpers/OTSessionHelper';

describe('React render stability', () => {
  it('registers subscriber listeners only after commit and removes the captured session', () => {
    jest.clearAllMocks();
    const subscriber = new OTSubscriber(
      {
        properties: {},
        eventHandlers: {},
        streamProperties: {},
        style: {},
        containerStyle: {},
        subscribeToSelf: false,
      },
      { sessionId: 'session-a' }
    );
    subscriber.context = { sessionId: 'session-a' };

    expect(addEventListener).not.toHaveBeenCalled();

    subscriber.componentDidMount();
    expect(addEventListener).toHaveBeenCalledTimes(5);
    expect(addEventListener).toHaveBeenCalledWith(
      'session-a',
      'streamCreated',
      subscriber.streamCreatedHandler
    );

    subscriber.context = { sessionId: 'session-b' };
    subscriber.componentWillUnmount();
    expect(removeEventListener).toHaveBeenCalledTimes(5);
    expect(removeEventListener).toHaveBeenCalledWith(
      'session-a',
      'streamCreated',
      subscriber.streamCreatedHandler
    );
  });

  it('moves subscriber listeners when the session context changes', () => {
    jest.clearAllMocks();
    const subscriber = new OTSubscriber(
      {
        properties: {},
        eventHandlers: {},
        streamProperties: {},
        style: {},
        containerStyle: {},
        subscribeToSelf: false,
      },
      { sessionId: 'session-a' }
    );
    subscriber.context = { sessionId: 'session-a' };
    subscriber.componentDidMount();
    subscriber.setState = jest.fn();

    subscriber.context = { sessionId: 'session-b' };
    subscriber.componentDidUpdate();

    expect(removeEventListener).toHaveBeenCalledWith(
      'session-a',
      'streamCreated',
      subscriber.streamCreatedHandler
    );
    expect(addEventListener).toHaveBeenCalledWith(
      'session-b',
      'streamCreated',
      subscriber.streamCreatedHandler
    );
    expect(subscriber.setState).toHaveBeenCalledWith({ streams: [] });
  });

  it('derives publisher properties without mirrored state or a second update', () => {
    const publisher = new OTPublisher({
      eventHandlers: {},
      properties: { publishVideo: true },
      style: {},
    });
    publisher.context = { sessionId: 'session' };
    publisher.state = {
      ...publisher.state,
      permissionsGranted: true,
    };
    const setState = jest.spyOn(publisher, 'setState');

    publisher.props = {
      ...publisher.props,
      properties: { publishVideo: false },
    };
    publisher.componentDidMount();
    const rendered = publisher.render();

    expect(rendered.props.publishVideo).toBe(false);
    expect(publisher.state.publisherProperties).toBeUndefined();
    expect(setState).not.toHaveBeenCalled();
  });

  it('keeps publisher native event callbacks stable and dispatches to the latest handler', () => {
    const first = jest.fn();
    const second = jest.fn();
    const publisher = new OTPublisher({
      eventHandlers: { videoEnabled: first },
      properties: {},
      style: {},
    });
    publisher.context = { sessionId: 'session' };
    publisher.state = {
      ...publisher.state,
      permissionsGranted: true,
    };

    const firstRender = publisher.render();
    publisher.props = {
      ...publisher.props,
      eventHandlers: { videoEnabled: second },
    };
    const secondRender = publisher.render();

    expect(secondRender.props.onVideoEnabled).toBe(
      firstRender.props.onVideoEnabled
    );
    secondRender.props.onVideoEnabled({ nativeEvent: { reason: 'quality' } });
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledWith({ reason: 'quality' });
  });

  it('reuses subscriber context when only the stream list changes', () => {
    const properties = {};
    const eventHandlers = {};
    const subscriber = new OTSubscriber(
      {
        properties,
        eventHandlers,
        streamProperties: {},
        style: {},
        containerStyle: {},
        subscribeToSelf: false,
      },
      { sessionId: 'session' }
    );
    subscriber.context = { sessionId: 'session' };

    const firstContext = subscriber.render().props.value;
    subscriber.state = { streams: ['stream-a'] };
    const secondContext = subscriber.render().props.value;

    expect(secondContext).toBe(firstContext);
    expect(subscriber.state.properties).toBeUndefined();
    expect(subscriber.state.streamProperties).toBeUndefined();
  });

  it('keeps subscriber native callbacks stable and dispatches to the latest handler', () => {
    const first = jest.fn();
    const second = jest.fn();
    const view = new OTSubscriberView({ streamId: 'stream-a' });
    view.context = {
      sessionId: 'session',
      subscriberProperties: {},
      streamProperties: {},
      eventHandlers: { videoEnabled: first },
    };

    const firstRender = view.render();
    view.context = {
      ...view.context,
      eventHandlers: { videoEnabled: second },
    };
    const secondRender = view.render();

    expect(secondRender.props.onVideoEnabled).toBe(
      firstRender.props.onVideoEnabled
    );
    secondRender.props.onVideoEnabled({ nativeEvent: { reason: 'quality' } });
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledWith({ reason: 'quality' });
  });

  it('dispatches publisher network stats from the typed stats field', () => {
    const audioNetworkStats = jest.fn();
    const publisher = new OTPublisher({
      eventHandlers: { audioNetworkStats },
      properties: {},
      style: {},
    });
    publisher.context = { sessionId: 'session' };
    publisher.state = { ...publisher.state, permissionsGranted: true };
    const stats = [{ audioPacketsReceived: 100, timestamp: 1234567890 }];

    publisher.render().props.onAudioNetworkStats({ nativeEvent: { stats } });

    expect(audioNetworkStats).toHaveBeenCalledWith(stats);
  });

  it('dispatches subscriber network stats without a compatibility transform', () => {
    const audioNetworkStats = jest.fn();
    const view = new OTSubscriberView({ streamId: 'stream-a' });
    view.context = {
      sessionId: 'session',
      subscriberProperties: {},
      streamProperties: {},
      eventHandlers: { audioNetworkStats },
    };
    const nativeEvent = {
      stream: { streamId: 'stream-a' },
      stats: { audioPacketsReceived: 100, timestamp: 1234567890 },
    };

    view.render().props.onAudioNetworkStats({ nativeEvent });

    expect(audioNetworkStats).toHaveBeenCalledWith(nativeEvent);
  });
});
