# React Native SDK 3.0 migration

Version 3.0 removes APIs that were deprecated or never emitted in the 2.x SDK.

## Error callbacks

Remove `otrnError` handlers from session, publisher, and subscriber event maps.
Use the corresponding `error` handler instead:

```js
const eventHandlers = {
  error: (error) => console.error(error),
};
```

## Subscriber network statistics

Android no longer duplicates subscriber network statistics at the top level of
the event. Both platforms now use the same `stats` object:

```js
const eventHandlers = {
  audioNetworkStats: ({ stream, stats }) => {
    console.log(stream.streamId, stats.audioPacketsReceived);
  },
  videoNetworkStats: ({ stream, stats }) => {
    console.log(stream.streamId, stats.videoPacketsReceived);
  },
};
```

Network statistics must come from a 3.x native binary. The JavaScript layer no
longer parses the legacy JSON network-stats payload. RTC stats reports continue
to expose their native JSON payload and parsed `stats` convenience value.
The subscriber audio `stats.timestamp` field is now required in TypeScript,
matching the value always emitted by the native SDKs.

## Session options

Remove `isCamera2Capable` from session options. It had no runtime effect.

## Sender statistics

The native SDKs deprecate sender statistics in favour of subscriber media-link
statistics, but version 3.0 continues to expose `publishSenderStats` and the
optional `senderStats` payload for applications that still use them.
