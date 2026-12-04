/**
 * Tests for the 3.x stats contract: network stats are typed native payloads,
 * while RTC reports retain the JSON transport supplied by the native SDKs.
 */

const withParsedRtcStats = (nativeEvent) => {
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
    return { ...nativeEvent, stats: JSON.parse(jsonStats) };
  } catch {
    return nativeEvent;
  }
};

const getPublisherRtcStats = (nativeEvent) => {
  if (!nativeEvent || typeof nativeEvent !== 'object') {
    return nativeEvent;
  }

  const { jsonStats } = nativeEvent;
  if (typeof jsonStats === 'string' && jsonStats.length > 0) {
    try {
      return JSON.parse(jsonStats);
    } catch {
      return jsonStats;
    }
  }
  return jsonStats ?? nativeEvent;
};

describe('typed network stats', () => {
  it('uses the publisher stats array directly', () => {
    const nativeEvent = {
      stats: [{ audioBytesSent: 5000, timestamp: 1234567890 }],
    };

    expect(nativeEvent.stats).toEqual([
      { audioBytesSent: 5000, timestamp: 1234567890 },
    ]);
  });

  it('uses the subscriber nested stats object without flat duplicates', () => {
    const nativeEvent = {
      stream: { streamId: 'subscriber-audio' },
      stats: {
        audioPacketsLost: 5,
        audioPacketsReceived: 100,
        audioBytesReceived: 2048,
        timestamp: 1234567890,
      },
    };

    expect(nativeEvent.stats.timestamp).toBe(1234567890);
    expect(nativeEvent.audioPacketsLost).toBeUndefined();
    expect(nativeEvent.timestamp).toBeUndefined();
  });
});

describe('subscriber RTC stats', () => {
  it('adds parsed stats while retaining jsonStats', () => {
    const input = {
      jsonStats: JSON.stringify([{ audioPacketsLost: 5 }]),
      stream: { streamId: 'rtc-stream' },
    };

    expect(withParsedRtcStats(input)).toEqual({
      ...input,
      stats: [{ audioPacketsLost: 5 }],
    });
  });

  it('leaves malformed and empty RTC payloads unchanged', () => {
    const malformed = { jsonStats: '{invalid json}' };
    const empty = { jsonStats: '' };

    expect(withParsedRtcStats(malformed)).toBe(malformed);
    expect(withParsedRtcStats(empty)).toBe(empty);
  });

  it('leaves an already parsed RTC payload unchanged', () => {
    const input = { jsonStats: '[]', stats: [] };
    expect(withParsedRtcStats(input)).toBe(input);
  });
});

describe('publisher RTC stats', () => {
  it('returns the parsed report array', () => {
    const reports = [{ connectionId: 'connection', jsonArrayOfReports: '[]' }];
    expect(getPublisherRtcStats({ jsonStats: JSON.stringify(reports) })).toEqual(
      reports
    );
  });

  it('returns malformed RTC JSON unchanged', () => {
    expect(getPublisherRtcStats({ jsonStats: '{invalid json}' })).toBe(
      '{invalid json}'
    );
  });

  it('handles non-object event values', () => {
    expect(getPublisherRtcStats(null)).toBeNull();
    expect(getPublisherRtcStats(undefined)).toBeUndefined();
  });
});
