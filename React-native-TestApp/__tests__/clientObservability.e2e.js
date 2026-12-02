'use strict';

const { launchAndWaitForApp } = require('./helpers/waitForApp');
const { TestSession } = require('./helpers/testSession');
const { setCaptureFilter, waitForEvent } = require('./helpers/eventCapture');
const { expect: jestExpect } = require('expect');

/**
 * Client observability events delivered to the app: publisher and subscriber mediaLinkStats.
 */

const NETWORK_CONDITIONS = ['unknown', 'critical', 'warning', 'fair', 'good', 'excellent'];
const NETWORK_CONDITION_REASONS = [
  'none',
  'unknown',
  'bandwidth',
  'packetLoss',
  'noSubscribers',
  'downstreamConstraint',
];
const NETWORK_DEGRADATION_SOURCES = ['none', 'local', 'remote', 'bothOrUnclear'];

const expectTransport = (transport) => {
  jestExpect(transport).toEqual({
    connectionEstimatedBandwidth: jestExpect.any(Number),
    networkCondition: jestExpect.any(String),
    networkConditionReason: jestExpect.any(String),
  });
  jestExpect(NETWORK_CONDITIONS).toContain(transport.networkCondition);
  jestExpect(NETWORK_CONDITION_REASONS).toContain(transport.networkConditionReason);
};

const isNonEmptyArray = (event) => Array.isArray(event) && event.length > 0;

describe('Client observability', () => {
  beforeAll(async () => {
    await launchAndWaitForApp({
      newInstance: true,
      permissions: { camera: 'YES', microphone: 'YES' },
    });
  });

  afterAll(async () => {
    await device.terminateApp();
  });

  describe('routed session', () => {
    let session;

    beforeAll(async () => {
      session = await TestSession.create();
    });

    afterAll(async () => {
      if (session) await session.teardown();
    });

    afterEach(async () => {
      if (session) await session.cleanup();
    });

    it('subscriber mediaLinkStats describes the link to the bot stream', async () => {
      await session.connectApp();
      await setCaptureFilter(['subscriberMediaLinkStats']);
      const bot = await session.addBot();
      const streamId = await bot.getPublisherStreamId();

      const event = await waitForEvent('subscriberMediaLinkStats');
      console.log('[routed-sub] mediaLinkStats:', JSON.stringify(event.stats));

      jestExpect(event.stream.streamId).toBe(streamId);
      expectTransport(event.stats.transport);
      if (event.stats.remotePublisherTransport) {
        expectTransport(event.stats.remotePublisherTransport);
      }
      jestExpect(NETWORK_DEGRADATION_SOURCES).toContain(event.stats.networkDegradationSource);
    });

    it('publisher mediaLinkStats has one entry once the bot subscribes', async () => {
      await session.connectApp();
      await waitFor(element(by.id('publisher'))).toExist().withTimeout(30000);
      await setCaptureFilter(['publisherMediaLinkStats']);
      const bot = await session.addBot();
      await bot.waitForStream({ timeout: 30000 });

      const event = await waitForEvent('publisherMediaLinkStats', 30000, isNonEmptyArray);
      console.log('[routed-pub] mediaLinkStats:', JSON.stringify(event));

      jestExpect(event).toHaveLength(1);
      expectTransport(event[0].transport);
    });
  });

  describe('relayed session', () => {
    let session;

    beforeAll(async () => {
      session = await TestSession.createRelayed({ timeout: 45000 });
    });

    afterAll(async () => {
      if (session) await session.teardown();
    });

    afterEach(async () => {
      if (session) await session.cleanup();
    });

    it('publisher mediaLinkStats has one entry for the subscribing bot', async () => {
      await session.connectApp();
      await waitFor(element(by.id('publisher'))).toExist().withTimeout(30000);
      await setCaptureFilter(['publisherMediaLinkStats']);
      const bot = await session.addBot({ subscriberTimeout: 45000 });
      await bot.waitForStream({ timeout: 45000 });
      const connectionId = await bot.getConnectionId();

      const event = await waitForEvent('publisherMediaLinkStats', 45000, isNonEmptyArray);
      console.log('[relayed-pub] mediaLinkStats:', JSON.stringify(event));

      jestExpect(event).toHaveLength(1);
      jestExpect(event[0].connectionId).toBe(connectionId);
      expectTransport(event[0].transport);
    });
  });

  // No deterministic trigger yet: both events need network or encoder conditions (VIDCS-4594).
  it.todo('publisher and subscriber videoQualityChanged are delivered from native');
  it.todo('publisher and subscriber networkConditionChanged are delivered from native');
});
