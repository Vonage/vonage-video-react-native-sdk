const parseStatsString = (rawStats) => {
  if (typeof rawStats !== 'string' || rawStats.length === 0) {
    return undefined;
  }

  try {
    return JSON.parse(rawStats);
  } catch {
    return undefined;
  }
};

const getParsedStatsPayload = (nativeEvent) => {
  if (!nativeEvent || typeof nativeEvent !== 'object') {
    return nativeEvent;
  }

  const parsedJsonStats = parseStatsString(nativeEvent.jsonStats);
  if (parsedJsonStats !== undefined) {
    return parsedJsonStats;
  }

  return nativeEvent.jsonStats ?? nativeEvent;
};

const withParsedJsonStats = (nativeEvent) => {
  if (!nativeEvent || typeof nativeEvent !== 'object') {
    return nativeEvent;
  }

  const { jsonStats } = nativeEvent;

  if (typeof jsonStats !== 'string' || jsonStats.length === 0) {
    return nativeEvent;
  }

  try {
    return {
      ...nativeEvent,
      stats: JSON.parse(jsonStats),
    };
  } catch {
    return nativeEvent;
  }
};

const parseJsonStats = (jsonStats, source) => {
  try {
    return JSON.parse(jsonStats);
  } catch (error) {
    throw new Error(`${source}: invalid jsonStats (${error.message})`, {
      cause: error,
    });
  }
};

const withStats = (nativeEvent, source) => ({
  ...nativeEvent,
  stats: parseJsonStats(nativeEvent.jsonStats, source),
});

export {
  getParsedStatsPayload,
  parseJsonStats,
  parseStatsString,
  withParsedJsonStats,
  withStats,
};
