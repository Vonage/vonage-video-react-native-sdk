// Deterministic Android publisher lifecycle and permission error routing.

let mockConnected = false;

jest.mock('react-native', () => ({
  Platform: { OS: 'android' },
  View: ({ children }) => children ?? null,
}));
jest.mock('../OT', () => ({
  OT: { publish: jest.fn(), unpublish: jest.fn() },
  checkAndroidPermissions: jest.fn(),
}));
jest.mock('react-native-uuid', () => ({ v4: () => 'pub-uuid-1' }));
jest.mock('../OTPublisherNativeComponent', () => 'OTRNPublisher');
jest.mock('../helpers/OTPublisherHelper', () => ({
  sanitizeProperties: () => ({
    audioTrack: true,
    videoTrack: true,
    videoSource: 'camera',
  }),
}));
jest.mock('../helpers/OTSessionHelper', () => ({
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
  dispatchEvent: jest.fn(),
  isConnected: jest.fn(() => mockConnected),
  getPublisherStream: jest.fn(() => null),
}));

import { checkAndroidPermissions, OT } from '../OT';
import OTPublisher from '../OTPublisher';

const permissionsError = {
  type: 'Permissions error',
  permissionsDenied: ['android.permission.CAMERA'],
};

const deferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
};

const flush = async () => {
  await Promise.resolve();
  await Promise.resolve();
};

const makePublisher = (eventHandlers = {}) => {
  const publisher = new OTPublisher({ eventHandlers, properties: {} });
  publisher.context = { sessionId: 'sid-1' };
  publisher.setState = jest.fn((update) => {
    const next = typeof update === 'function' ? update(publisher.state) : update;
    publisher.state = { ...publisher.state, ...next };
  });
  return publisher;
};

describe('OTPublisher deterministic lifecycle', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockConnected = false;
  });

  it('has no permission or publish side effects during construction', () => {
    makePublisher();

    expect(checkAndroidPermissions).not.toHaveBeenCalled();
    expect(OT.publish).not.toHaveBeenCalled();
  });

  it('publishes once when an already-connected session receives permissions', async () => {
    mockConnected = true;
    const permission = deferred();
    checkAndroidPermissions.mockReturnValue(permission.promise);
    const publisher = makePublisher();

    publisher.componentDidMount();
    expect(OT.publish).not.toHaveBeenCalled();

    permission.resolve();
    await flush();

    expect(OT.publish).toHaveBeenCalledTimes(1);
    expect(OT.publish).toHaveBeenCalledWith('sid-1', 'pub-uuid-1');
  });

  it('waits for the session when permissions resolve first', async () => {
    checkAndroidPermissions.mockResolvedValue();
    const publisher = makePublisher();

    publisher.componentDidMount();
    await flush();
    expect(OT.publish).not.toHaveBeenCalled();

    publisher.onSessionConnected();
    publisher.onSessionConnected();

    expect(OT.publish).toHaveBeenCalledTimes(1);
  });

  it('requests permissions only once across repeated session events', async () => {
    checkAndroidPermissions.mockRejectedValue(permissionsError);
    const error = jest.fn();
    const publisher = makePublisher({ error });

    publisher.componentDidMount();
    publisher.onSessionConnected();
    publisher.onSessionConnected();
    await flush();

    expect(checkAndroidPermissions).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledTimes(1);
    expect(OT.publish).not.toHaveBeenCalled();
  });

  it('dispatches permission errors to the latest handler', async () => {
    const permission = deferred();
    checkAndroidPermissions.mockReturnValue(permission.promise);
    const errorA = jest.fn();
    const errorB = jest.fn();
    const publisher = makePublisher({ error: errorA });

    publisher.componentDidMount();
    publisher.props = { ...publisher.props, eventHandlers: { error: errorB } };
    permission.reject(permissionsError);
    await flush();

    expect(errorB).toHaveBeenCalledWith(permissionsError);
    expect(errorA).not.toHaveBeenCalled();
  });

  it('ignores a permission result after unmount', async () => {
    const permission = deferred();
    checkAndroidPermissions.mockReturnValue(permission.promise);
    const error = jest.fn();
    const publisher = makePublisher({ error });

    publisher.componentDidMount();
    publisher.componentWillUnmount();
    permission.resolve();
    await flush();

    expect(publisher.setState).not.toHaveBeenCalled();
    expect(OT.publish).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });
});
