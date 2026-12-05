import {
  addEventListener,
  addStream,
  claimSession,
  clearStreams,
  clearSession,
  dispatchEvent,
  getPublisherStream,
  getStreams,
  isCurrentSessionOwner,
  sanitizeSessionOptions,
} from '../helpers/OTSessionHelper';

describe('OTSessionHelper', () => {
  it('dispatches publisher stream events and tracks publisher stream', () => {
    const sessionId = 'session-1';
    const listener = jest.fn();

    addEventListener(sessionId, 'publisherStreamCreated', listener);
    dispatchEvent(
      sessionId,
      'publisherStreamCreated',
      { streamId: 'stream-1' },
      'publisher-1'
    );

    expect(listener).toHaveBeenCalledWith({ streamId: 'stream-1' });
    expect(getPublisherStream(sessionId, 'publisher-1')).toBe('stream-1');

    clearStreams(sessionId);
  });

  it('sanitizes session options', () => {
    const result = sanitizeSessionOptions({
      apiUrl: 42,
      connectionEventsSuppressed: true,
    });

    expect(result.apiUrl).toBe('');
    expect(result.connectionEventsSuppressed).toBe(true);
  });

  it('clears only the targeted session registry entries', () => {
    const removedListener = jest.fn();
    const retainedListener = jest.fn();

    addStream('removed-session', 'removed-stream');
    addStream('retained-session', 'retained-stream');
    setIsConnected('removed-session', true);
    setIsConnected('retained-session', true);
    addEventListener('removed-session', 'streamCreated', removedListener);
    addEventListener('retained-session', 'streamCreated', retainedListener);

    clearSession('removed-session');
    dispatchEvent('removed-session', 'streamCreated', { streamId: 'late' });
    dispatchEvent('retained-session', 'streamCreated', { streamId: 'new' });

    expect(getStreams('removed-session')).toEqual([]);
    expect(isConnected('removed-session')).toBeUndefined();
    expect(removedListener).not.toHaveBeenCalled();
    expect(getStreams('retained-session')).toEqual(['retained-stream']);
    expect(isConnected('retained-session')).toBe(true);
    expect(retainedListener).toHaveBeenCalledWith({ streamId: 'new' });

    clearSession('retained-session');
  });

  it('does not let a stale owner clear a replacement session', () => {
    const staleOwner = {};
    const currentOwner = {};
    const listener = jest.fn();

    claimSession('replaced-session', staleOwner);
    claimSession('replaced-session', currentOwner);
    addStream('replaced-session', 'current-stream');
    setIsConnected('replaced-session', true);
    addEventListener('replaced-session', 'streamCreated', listener);

    expect(isCurrentSessionOwner('replaced-session', staleOwner)).toBe(false);
    expect(clearSession('replaced-session', staleOwner)).toBe(false);
    dispatchEvent('replaced-session', 'streamCreated', { streamId: 'new' });

    expect(getStreams('replaced-session')).toEqual(['current-stream']);
    expect(isConnected('replaced-session')).toBe(true);
    expect(listener).toHaveBeenCalledWith({ streamId: 'new' });
    expect(clearSession('replaced-session', currentOwner)).toBe(true);
  });

  describe('addStream', () => {
    afterEach(() => {
      clearStreams('test-session');
    });

    it('initializes array and stores the first stream of a session', () => {
      addStream('test-session', 'stream-1');
      expect(getStreams('test-session')).toEqual(['stream-1']);
    });

    it('does not duplicate an already-added stream', () => {
      addStream('test-session', 'stream-1');
      addStream('test-session', 'stream-1');
      expect(getStreams('test-session')).toEqual(['stream-1']);
    });

    it('stores multiple distinct streams', () => {
      addStream('test-session', 'stream-1');
      addStream('test-session', 'stream-2');
      expect(getStreams('test-session')).toEqual(['stream-1', 'stream-2']);
    });
  });
});

import {
  addEventListener as addListener,
  removeEventListener,
  dispatchEvent as dispatch,
  addStream as trackStream,
  removeStream,
  clearStreams as resetStreams,
  getStreams as readStreams,
  getPublisherStream as readPublisherStream,
  getPublisherStreams,
  setIsConnected,
  isConnected,
} from '../helpers/OTSessionHelper';

// The registry is module-level state keyed by sessionId. To keep tests isolated,
// each test uses a unique sessionId and clears its streams afterwards.
describe('OTSessionHelper registry (stream + event + connection state)', () => {
  describe('stream tracking', () => {
    afterEach(() => {
      resetStreams('reg-streams');
    });

    it('removes a tracked stream while leaving the others', () => {
      trackStream('reg-streams', 'stream-a');
      trackStream('reg-streams', 'stream-b');

      removeStream('reg-streams', 'stream-a');

      expect(readStreams('reg-streams')).toEqual(['stream-b']);
    });

    it('is a no-op when removing from a session with no streams', () => {
      expect(() => removeStream('never-seen', 'stream-x')).not.toThrow();
      expect(readStreams('never-seen')).toEqual([]);
    });

    it('is a no-op when removing a stream id that was never added', () => {
      trackStream('reg-streams', 'stream-a');

      removeStream('reg-streams', 'stream-does-not-exist');

      expect(readStreams('reg-streams')).toEqual(['stream-a']);
    });

    it('clearStreams empties the tracked streams for a session', () => {
      trackStream('reg-streams', 'stream-a');
      trackStream('reg-streams', 'stream-b');

      resetStreams('reg-streams');

      expect(readStreams('reg-streams')).toEqual([]);
    });
  });

  describe('connection state', () => {
    it('round-trips the connected flag per session', () => {
      setIsConnected('reg-conn', true);
      expect(isConnected('reg-conn')).toBe(true);

      setIsConnected('reg-conn', false);
      expect(isConnected('reg-conn')).toBe(false);
    });

    it('tracks connection state independently per session', () => {
      setIsConnected('reg-conn-1', true);
      setIsConnected('reg-conn-2', false);

      expect(isConnected('reg-conn-1')).toBe(true);
      expect(isConnected('reg-conn-2')).toBe(false);
    });

    it('returns undefined for a session that was never set', () => {
      expect(isConnected('reg-conn-unknown')).toBeUndefined();
    });
  });

  describe('event listeners', () => {
    afterEach(() => {
      resetStreams('reg-events');
    });

    it('invokes a registered listener with the dispatched payload', () => {
      const listener = jest.fn();
      addListener('reg-events', 'streamCreated', listener);

      dispatch('reg-events', 'streamCreated', { streamId: 'stream-1' });

      expect(listener).toHaveBeenCalledWith({ streamId: 'stream-1' });
    });

    it('stops invoking a listener after it is removed', () => {
      const listener = jest.fn();
      addListener('reg-events', 'streamCreated', listener);
      removeEventListener('reg-events', 'streamCreated', listener);

      dispatch('reg-events', 'streamCreated', { streamId: 'stream-1' });

      expect(listener).not.toHaveBeenCalled();
    });

    it('does not invoke listeners registered for a different event type', () => {
      const created = jest.fn();
      const destroyed = jest.fn();
      addListener('reg-events', 'streamCreated', created);
      addListener('reg-events', 'streamDestroyed', destroyed);

      dispatch('reg-events', 'streamCreated', { streamId: 'stream-1' });

      expect(created).toHaveBeenCalledTimes(1);
      expect(destroyed).not.toHaveBeenCalled();
    });

    it('does not invoke listeners registered for a different session', () => {
      const listener = jest.fn();
      addListener('reg-events', 'streamCreated', listener);

      dispatch('other-session', 'streamCreated', { streamId: 'stream-1' });

      expect(listener).not.toHaveBeenCalled();
    });

    it('does not throw when dispatching to a session with no listeners', () => {
      expect(() =>
        dispatch('no-listeners', 'streamCreated', { streamId: 'stream-1' })
      ).not.toThrow();
    });
  });

  describe('publisher stream tracking via dispatchEvent', () => {
    afterEach(() => {
      resetStreams('reg-pub');
    });

    // NOTE: dispatchEvent bails out early (before the publisher-stream bookkeeping)
    // when the session has no registered listeners. So publisher-stream tracking
    // only happens once the session has at least one handler — which matches how
    // OTSession/OTSubscriber use it (listeners are always registered first).
    it('records the publisher stream on publisherStreamCreated', () => {
      addListener('reg-pub', 'publisherStreamCreated', jest.fn());

      dispatch('reg-pub', 'publisherStreamCreated', { streamId: 'pub-1' }, 'p1');

      expect(readPublisherStream('reg-pub', 'p1')).toBe('pub-1');
    });

    it('clears the publisher stream on publisherStreamDestroyed', () => {
      addListener('reg-pub', 'publisherStreamCreated', jest.fn());
      addListener('reg-pub', 'publisherStreamDestroyed', jest.fn());

      dispatch('reg-pub', 'publisherStreamCreated', { streamId: 'pub-1' }, 'p1');
      expect(readPublisherStream('reg-pub', 'p1')).toBe('pub-1');

      dispatch('reg-pub', 'publisherStreamDestroyed', { streamId: 'pub-1' }, 'p1');
      expect(readPublisherStream('reg-pub', 'p1')).toBeUndefined();
    });

    it('keeps the stream of each publisher and removes only the destroyed one', () => {
      addListener('reg-pub', 'publisherStreamCreated', jest.fn());
      addListener('reg-pub', 'publisherStreamDestroyed', jest.fn());
      dispatch('reg-pub', 'publisherStreamCreated', { streamId: 'cam-1' }, 'camera');
      dispatch('reg-pub', 'publisherStreamCreated', { streamId: 'screen-1' }, 'screen');
      expect(getPublisherStreams('reg-pub').sort()).toEqual(['cam-1', 'screen-1']);
      expect(readPublisherStream('reg-pub', 'camera')).toBe('cam-1');
      expect(readPublisherStream('reg-pub', 'screen')).toBe('screen-1');
      dispatch('reg-pub', 'publisherStreamDestroyed', { streamId: 'screen-1' }, 'screen');
      expect(getPublisherStreams('reg-pub')).toEqual(['cam-1']);
    });

    it('replaces the stream of a publisher when it publishes again', () => {
      addListener('reg-pub', 'publisherStreamCreated', jest.fn());
      addListener('reg-pub', 'publisherStreamDestroyed', jest.fn());
      dispatch('reg-pub', 'publisherStreamCreated', { streamId: 'cam-1' }, 'camera');
      dispatch('reg-pub', 'publisherStreamCreated', { streamId: 'screen-1' }, 'screen');
      dispatch('reg-pub', 'publisherStreamDestroyed', { streamId: 'cam-1' }, 'camera');
      dispatch('reg-pub', 'publisherStreamCreated', { streamId: 'cam-2' }, 'camera');
      expect(readPublisherStream('reg-pub', 'camera')).toBe('cam-2');
      expect(getPublisherStreams('reg-pub').sort()).toEqual(['cam-2', 'screen-1']);
    });

    it('replaces the stream of a publisher even if the old destroyed event was lost', () => {
      addListener('reg-pub', 'publisherStreamCreated', jest.fn());
      dispatch('reg-pub', 'publisherStreamCreated', { streamId: 'cam-1' }, 'camera');
      dispatch('reg-pub', 'publisherStreamCreated', { streamId: 'cam-2' }, 'camera');
      expect(getPublisherStreams('reg-pub')).toEqual(['cam-2']);
    });

    it('ignores a late destroyed event of an old stream of the same publisher', () => {
      addListener('reg-pub', 'publisherStreamCreated', jest.fn());
      addListener('reg-pub', 'publisherStreamDestroyed', jest.fn());
      dispatch('reg-pub', 'publisherStreamCreated', { streamId: 'cam-1' }, 'camera');
      dispatch('reg-pub', 'publisherStreamCreated', { streamId: 'cam-2' }, 'camera');
      dispatch('reg-pub', 'publisherStreamDestroyed', { streamId: 'cam-1' }, 'camera');
      expect(readPublisherStream('reg-pub', 'camera')).toBe('cam-2');
      expect(getPublisherStreams('reg-pub')).toEqual(['cam-2']);
    });

    it('reads the stream id from a native event wrapper on destroy', () => {
      addListener('reg-pub', 'publisherStreamCreated', jest.fn());
      addListener('reg-pub', 'publisherStreamDestroyed', jest.fn());
      dispatch('reg-pub', 'publisherStreamCreated', { streamId: 'cam-1' }, 'camera');
      dispatch('reg-pub', 'publisherStreamCreated', { streamId: 'screen-1' }, 'screen');
      dispatch('reg-pub', 'publisherStreamDestroyed', { nativeEvent: { streamId: 'cam-1' } }, 'camera');
      expect(getPublisherStreams('reg-pub')).toEqual(['screen-1']);
    });

    it('does not record a stream when the publisher id is missing', () => {
      addListener('reg-pub', 'publisherStreamCreated', jest.fn());
      dispatch('reg-pub', 'publisherStreamCreated', { streamId: 'cam-1' });
      expect(getPublisherStreams('reg-pub')).toEqual([]);
    });
    it('does not record a publisher stream when the session has no listeners', () => {
      // Documents the early-return coupling: with no handler registered, the
      // publisher-stream bookkeeping is skipped entirely.
      // Uses a dedicated sessionId because eventHandlers is module-level state
      // with no reset hook — reusing 'reg-pub' would inherit listeners from
      // earlier tests and defeat the "no listeners" precondition.
      dispatch('reg-pub-empty', 'publisherStreamCreated', { streamId: 'pub-1' }, 'p1');

      expect(readPublisherStream('reg-pub-empty', 'p1')).toBeUndefined();
    });
  });
});
