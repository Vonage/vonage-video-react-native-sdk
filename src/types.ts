import type React from 'react';
import type { StyleProp, ViewProps, ViewStyle } from 'react-native';

import type {
  ArchiveEvent,
  Connection,
  ConnectionEvent,
  IceConfig,
  MuteForcedEvent,
  SessionConnectEvent,
  SessionDisconnectEvent,
  SessionErrorEvent,
  SessionOptions,
  SessionReconnectEvent,
  SignalEvent,
  Stream,
  StreamEvent,
} from './NativeOpentok';
import type {
  ErrorEvent,
  PublisherRTCStatsReportEvent,
  PublisherVideoNetworkStatsEvent,
  StreamEvent as PublisherStreamEvent,
} from './OTPublisherNativeComponent';
import type {
  StreamErrorEvent,
  SubscriberAudioLevelEvent,
  SubscriberAudioStatsEvent,
  SubscriberCaptionEvent,
  SubscriberRTCStatsReportEvent,
  SubscriberVideoNetworkStatsEvent,
  VideoDisabledEvent,
  VideoEnabledEvent,
} from './OTSubscriberNativeComponent';
import type { LanguageCode, TranslationLanguage } from './helpers/language';

export type {
  LanguageCode,
  TranslationLanguage,
  ArchiveEvent,
  Connection,
  ConnectionEvent,
  IceConfig,
  MuteForcedEvent,
  SessionConnectEvent,
  SessionDisconnectEvent,
  SessionErrorEvent,
  SessionOptions,
  SessionReconnectEvent,
  SignalEvent,
  Stream,
  StreamEvent,
  ErrorEvent,
  PublisherRTCStatsReportEvent,
  PublisherVideoNetworkStatsEvent,
  PublisherStreamEvent,
  StreamErrorEvent,
  SubscriberAudioLevelEvent,
  SubscriberAudioStatsEvent,
  SubscriberCaptionEvent,
  SubscriberRTCStatsReportEvent,
  SubscriberVideoNetworkStatsEvent,
  VideoDisabledEvent,
  VideoEnabledEvent,
};

export type Callback<T = void> = () => T;
export type CallbackWithParam<P, T = void> = (param: P) => T;

export type VideoSource = 'screen' | 'camera';
export type VideoScaleType = 'fill' | 'fit';
export type VideoCodec = 'vp8' | 'vp9' | 'h264';
export type PreferredVideoCodecs = 'automatic' | [VideoCodec, ...VideoCodec[]];
/** SVC scalability mode: number of spatial (L) and temporal (T) layers. Beta. */
export type ScalabilityMode =
  | 'L1T1'
  | 'L1T2'
  | 'L1T3'
  | 'L2T1'
  | 'L2T2'
  | 'L2T3'
  | 'L3T1'
  | 'L3T2'
  | 'L3T3';

export enum DegradationPreference {
  NotSet = -1,
  MaintainFrameRateAndResolution = 0,
  MaintainFrameRate = 1,
  MaintainResolution = 2,
  Balanced = 3,
}

export type ConnectionCreatedEvent = ConnectionEvent;
export type ConnectionDestroyedEvent = ConnectionEvent;
export type StreamCreatedEvent = Stream;
export type StreamDestroyedEvent = Stream;

/**
 * The value of a stream property before/after a change. Polymorphic at runtime:
 * a `{ width, height }` object for `videoDimensions` changes, a boolean for
 * `hasAudio` / `hasVideo` / `hasCaptions`, or a string for `videoType`. Emitted
 * on both iOS and Android; the raw value is delivered as-is through the native
 * event bridge (which is why the codegen spec type in NativeOpentok.ts, that
 * cannot express a non-homogenous union, does not constrain it).
 */
export type StreamPropertyChangedValue =
  | { width?: number; height?: number }
  | boolean
  | string;

export type StreamPropertyChangedEvent = {
  changedProperty: string;
  oldValue: StreamPropertyChangedValue;
  newValue: StreamPropertyChangedValue;
  stream: Stream;
  sessionId: string;
};

export type NetworkCondition =
  | 'unknown'
  | 'critical'
  | 'warning'
  | 'fair'
  | 'good'
  | 'excellent';

export type NetworkConditionReason =
  | 'none'
  | 'unknown'
  | 'bandwidth'
  | 'packetLoss'
  | 'noSubscribers'
  | 'downstreamConstraint';

export type TransportStats = {
  /** Estimated available bandwidth of the connection, in bits per second. */
  connectionEstimatedBandwidth: number;
  networkCondition: NetworkCondition;
  networkConditionReason: NetworkConditionReason;
};

export type QualityLimitationReason = 'none' | 'bandwidth' | 'cpu' | 'other';

export type PublisherVideoLayerStats = {
  width: number;
  height: number;
  encodedFrameRate: number;
  /** Payload bitrate, in bits per second. */
  bitrate: number;
  /** Bitrate including RTP headers and padding, in bits per second. */
  totalBitrate: number;
  /** The scalability mode the encoder reports in use, for example `"L3T3"`. */
  scalabilityMode?: string;
  codec?: string;
  qualityLimitationReason: QualityLimitationReason;
};

export type QualityRestriction =
  | 'unknown'
  | 'none'
  | 'spatial'
  | 'temporal'
  | 'spatialAndTemporal';

export type PublisherAudioNetworkStats = {
  connectionId?: string;
  subscriberId?: string;
  audioPacketsLost: number;
  audioBytesSent: number;
  audioPacketsSent: number;
  timestamp: number;
  /** Unix timestamp (ms) from which the cumulative totals started accumulating. */
  startTime: number;
  transport?: TransportStats;
};

export type PublisherVideoNetworkStats = {
  connectionId?: string;
  subscriberId?: string;
  videoPacketsLost: number;
  videoBytesSent: number;
  videoPacketsSent: number;
  timestamp: number;
  /** Unix timestamp (ms) from which the cumulative totals started accumulating. */
  startTime: number;
  /** Active video encoding layers (simulcast or SVC). */
  videoLayers: PublisherVideoLayerStats[];
  transport?: TransportStats;
};

/**
 * @deprecated Deprecated in the native iOS and Android SDKs in favour of
 * subscriber media link stats.
 */
export type SenderStats = {
  connectionMaxAllocatedBitrate: number;
  connectionEstimatedBandwidth: number;
};

export type VideoNetworkStatsEvent = {
  /** @deprecated Deprecated in the native SDKs in favour of subscriber media link stats. */
  senderStats?: SenderStats;
  videoBytesReceived: number;
  videoPacketsLost: number;
  videoPacketsReceived: number;
  timestamp: number;
  /** Decoded frame width, in pixels. */
  width: number;
  /** Decoded frame height, in pixels. */
  height: number;
  decodedFrameRate: number;
  /** Payload bitrate, in bits per second. */
  bitrate: number;
  /** Bitrate including RTP headers and padding, in bits per second. */
  totalBitrate: number;
  /** Number of video pauses (no frame rendered for 5 seconds or more). */
  pauseCount: number;
  /** Total duration of video pauses, in milliseconds. */
  totalPausesDuration: number;
  freezeCount: number;
  /** Total duration of video freezes, in milliseconds. */
  totalFreezesDuration: number;
  codec?: string;
  /** Restriction applied by the immediate sender (Media Router in routed sessions, the publisher in relayed sessions). */
  senderQualityRestriction: QualityRestriction;
  /** Restriction applied by the originating publisher. */
  remotePublisherQualityRestriction: QualityRestriction;
};

export type SubscriberAudioNetworkStatsEvent = {
  audioPacketsLost: number;
  audioPacketsReceived: number;
  audioBytesReceived: number;
  timestamp?: number;
};

/**
 * Payload shape for subscriber RTC stats reports.
 * `jsonStats` is the canonical transport field from native.
 * `stats` is an optional parsed convenience payload added by the JS layer.
 */
export type SubscriberRtcStatsReportPayload = SubscriberRTCStatsReportEvent & {
  /** Parsed subscriber RTC stats report data. */
  stats?: unknown;
};

/**
 * Android-only flat shape of the subscriber `audioNetworkStats` payload (iOS never sends it).
 * Same shape as `SubscriberAudioNetworkStatsEvent`.
 */
type SubscriberAudioNetworkStatsFlatPayload = {
  /** @deprecated Android-only flat field; use `stats.audioPacketsLost`. */
  audioPacketsLost: number;
  /** @deprecated Android-only flat field; use `stats.audioPacketsReceived`. */
  audioPacketsReceived: number;
  /** @deprecated Android-only flat field; use `stats.audioBytesReceived`. */
  audioBytesReceived: number;
  /** @deprecated Android-only flat field; use `stats.timestamp`. */
  timestamp?: number;
};

/**
 * Android-only flat shape of the subscriber `videoNetworkStats` payload (iOS never sends it).
 * Contains only the baseline fields; newer fields are only available in `stats`.
 */
type SubscriberVideoNetworkStatsFlatPayload = {
  /** @deprecated Android-only flat field; use `stats.senderStats`. */
  senderStats?: SenderStats;
  /** @deprecated Android-only flat field; use `stats.videoBytesReceived`. */
  videoBytesReceived: number;
  /** @deprecated Android-only flat field; use `stats.videoPacketsLost`. */
  videoPacketsLost: number;
  /** @deprecated Android-only flat field; use `stats.videoPacketsReceived`. */
  videoPacketsReceived: number;
  /** @deprecated Android-only flat field; use `stats.timestamp`. */
  timestamp: number;
};

export type SubscriberCaptionReceivedEvent = {
  text: string;
  isFinal: boolean;
};

export type SessionCapabilities = {
  canPublish: boolean;
  canSubscribe: boolean;
  canForceMute: boolean;
  canForceDisconnect: boolean;
};

export type OTSessionSessionOptions = SessionOptions & {
  androidOnTop?: 'publisher' | 'subscriber';
  androidZOrder?: 'mediaOverlay' | 'onTop';
};

export type OTSessionEventHandlers = {
  archiveStarted?: CallbackWithParam<ArchiveEvent>;
  archiveStopped?: CallbackWithParam<ArchiveEvent>;
  connectionCreated?: CallbackWithParam<ConnectionCreatedEvent>;
  connectionDestroyed?: CallbackWithParam<ConnectionDestroyedEvent>;
  error?: CallbackWithParam<SessionErrorEvent | ErrorEvent | unknown>;
  muteForced?: CallbackWithParam<MuteForcedEvent>;
  /** @deprecated Never emitted by the SDK; listen to `error` instead. */
  otrnError?: CallbackWithParam<unknown>;
  sessionConnected?: CallbackWithParam<SessionConnectEvent>;
  sessionDisconnected?: CallbackWithParam<SessionDisconnectEvent>;
  sessionReconnected?: CallbackWithParam<SessionReconnectEvent>;
  sessionReconnecting?: CallbackWithParam<SessionReconnectEvent>;
  signal?: CallbackWithParam<SignalEvent>;
  streamCreated?: CallbackWithParam<StreamCreatedEvent>;
  streamDestroyed?: CallbackWithParam<StreamDestroyedEvent>;
  streamPropertyChanged?: CallbackWithParam<StreamPropertyChangedEvent>;
};

export type OTPublisherProperties = {
  allowAudioCaptureWhileMuted?: boolean;
  audioBitrate?: number;
  audioFallback?: {
    publisher?: boolean;
    subscriber?: boolean;
  };
  audioTrack?: boolean;
  cameraPosition?: 'front' | 'back';
  cameraTorch?: boolean;
  cameraZoomFactor?: number;
  degradationPreference?: DegradationPreference;
  enableDtx?: boolean;
  frameRate?: 30 | 15 | 7 | 1;
  maxVideoBitrate?: number;
  name?: string;
  preferredVideoCodecs?: PreferredVideoCodecs | '';
  publishAudio?: boolean;
  publishCaptions?: boolean;
  inputLanguage?: LanguageCode | null;
  publishSenderStats?: boolean;
  publishVideo?: boolean;
  resolution?: '1920x1080' | '1280x720' | '640x480' | '352x288' | 'MEDIUM';
  scalableScreenshare?: boolean;
  scaleBehavior?: VideoScaleType;
  videoBitratePreset?: 'default' | 'bw_saver' | 'extra_bw_saver';
  videoContentHint?: '' | 'motion' | 'detail' | 'text';
  videoSource?: VideoSource;
  videoTrack?: boolean;
};

/** Sent to the publisher `error` handler when Android camera or microphone permissions are denied. */
export type PublisherPermissionsErrorEvent = {
  type: 'Permissions error';
  permissionsDenied: string[];
};

export type OTPublisherEventHandlers = {
  audioLevel?: CallbackWithParam<{ audioLevel: number }>;
  audioNetworkStats?: CallbackWithParam<PublisherAudioNetworkStats[] | unknown>;
  error?: CallbackWithParam<ErrorEvent | PublisherPermissionsErrorEvent | unknown>;
  muteForced?: Callback;
  /** @deprecated Never emitted by the SDK; listen to `error` instead. */
  otrnError?: CallbackWithParam<unknown>;
  rtcStatsReport?: CallbackWithParam<Array<{ connectionId: string; jsonArrayOfReports: string }> | unknown>;
  streamCreated?: CallbackWithParam<PublisherStreamEvent>;
  streamDestroyed?: CallbackWithParam<PublisherStreamEvent>;
  videoDisabled?: CallbackWithParam<{ reason: string }>;
  videoDisableWarning?: CallbackWithParam<unknown>;
  videoDisableWarningLifted?: CallbackWithParam<unknown>;
  videoEnabled?: CallbackWithParam<{ reason: string }>;
  videoNetworkStats?: CallbackWithParam<PublisherVideoNetworkStats[] | unknown>;
};

export type OTSubscriberProperties = {
  audioVolume?: number;
  preferredFrameRate?: number;
  preferredResolution?:
    | string
    | {
        width?: number;
        height?: number;
      };

  /**
   * Defaults to `true` when omitted.
   */
  subscribeToAudio?: boolean;
  subscribeToCaptions?: boolean;
  translationLanguage?: TranslationLanguage | null;

  /**
   * Defaults to `true` when omitted.
   */
  subscribeToVideo?: boolean;
  scaleBehavior?: VideoScaleType;
  style?: StyleProp<ViewStyle>;
};

export type OTSubscriberEventHandlers = {
  audioLevel?: CallbackWithParam<SubscriberAudioLevelEvent>;
  /**
   * Preferred shape includes parsed `event.stats` when available.
   * The flat fallback shape is deprecated (Android-only).
   */
  audioNetworkStats?: CallbackWithParam<
    | (SubscriberAudioStatsEvent & { stats?: SubscriberAudioNetworkStatsEvent })
    | SubscriberAudioNetworkStatsFlatPayload
  >;
  captionReceived?: CallbackWithParam<SubscriberCaptionEvent | SubscriberCaptionReceivedEvent>;
  error?: CallbackWithParam<StreamErrorEvent | ErrorEvent | unknown>;
  /** @deprecated Never emitted by the SDK; listen to `error` instead. */
  otrnError?: CallbackWithParam<unknown>;
  reconnected?: CallbackWithParam<SubscriberStreamEvent>;
  /**
   * `jsonStats` is the canonical transport field for this callback payload.
   * Use `stats` when available for parsed convenience data.
   */
  rtcStatsReport?: CallbackWithParam<SubscriberRtcStatsReportPayload>;
  subscriberConnected?: CallbackWithParam<SubscriberStreamEvent>;
  subscriberDisconnected?: CallbackWithParam<SubscriberStreamEvent>;
  videoDataReceived?: CallbackWithParam<SubscriberStreamEvent>;
  videoDisabled?: CallbackWithParam<VideoDisabledEvent>;
  videoDisableWarning?: CallbackWithParam<SubscriberStreamEvent>;
  videoDisableWarningLifted?: CallbackWithParam<SubscriberStreamEvent>;
  videoEnabled?: CallbackWithParam<VideoEnabledEvent>;
  /**
   * Preferred shape includes parsed `event.stats` when available.
   * The flat fallback shape is deprecated (Android-only).
   */
  videoNetworkStats?: CallbackWithParam<
    | (SubscriberVideoNetworkStatsEvent & { stats?: VideoNetworkStatsEvent })
    | SubscriberVideoNetworkStatsFlatPayload
  >;
};

export type SubscriberStreamEvent = {
  stream: Stream;
};

export type OTSessionProps = ViewProps & {
  apiKey?: string;
  applicationId?: string;
  sessionId: string;
  token: string;
  options?: OTSessionSessionOptions;
  signal?: {
    type?: string;
    data?: string;
    to?: string;
  };
  eventHandlers?: OTSessionEventHandlers;
  encryptionSecret?: string;
};

export type OTPublisherProps = ViewProps & {
  properties?: OTPublisherProperties;
  eventHandlers?: OTPublisherEventHandlers;
};

export type OTSubscriberProps = ViewProps & {
  sessionId?: string;
  streamId?: string;
  properties?: OTSubscriberProperties;
  streamProperties?: Record<string, OTSubscriberProperties>;
  eventHandlers?: OTSubscriberEventHandlers;
  subscribeToSelf?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
  children?: (streamIds: string[]) => React.ReactElement[] | null;
};

export type OTSubscriberViewProps = ViewProps & {
  streamId: string;
};

export type OTSessionSignal = {
  type?: string;
  data?: string;
  to?: string;
};

export type OTSessionInstance = React.Component<OTSessionProps> & {
  reportIssue: () => Promise<string>;
  getCapabilities: () => Promise<SessionCapabilities>;
  forceMuteAll: (excludedStreamIds?: string[]) => Promise<boolean>;
  forceMuteStream: (streamId: string) => Promise<boolean>;
  disableForceMute: () => Promise<boolean>;
  signal: (signalObj: OTSessionSignal) => void;
  setEncryptionSecret: (value: string) => void;
  forceDisconnect: (connectionId: string) => Promise<boolean>;
};

/**
 * High-level video filter, mirroring the Web SDK's Publisher.applyVideoFilter().
 * NOTE (mobile): for `backgroundReplacement`, `backgroundImgUrl` must be a LOCAL
 * image file path — a remote URL is not fetched by the native media library.
 */
export type VideoFilter =
  | { type: 'backgroundBlur'; blurStrength?: 'Low' | 'High' }
  | { type: 'backgroundReplacement'; backgroundImgUrl: string };

export type OTPublisherInstance = React.Component<OTPublisherProps> & {
  getRtcStatsReport: () => void;
  setVideoTransformers: (
    transformers: Array<{ name: string; properties?: string }>
  ) => Promise<void>;
  setAudioTransformers: (
    transformers: Array<{ name: string; properties?: string }>
  ) => void;
  applyVideoFilter: (filter: VideoFilter) => Promise<void>;
  clearVideoFilter: () => Promise<void>;
  /** The last successfully applied built-in filter, or null. */
  getVideoFilter: () => VideoFilter | null;
  /**
   * Sets the target SVC scalability mode. Beta. Rejects for an unsupported mode,
   * and with `OT_INVALID_STATE` if the native publisher does not exist yet.
   * Calling it after the `streamCreated` event is always safe.
   */
  setTargetScalabilityMode: (mode: ScalabilityMode) => Promise<void>;
  /**
   * The requested target scalability mode, not the mode the encoder applied.
   * Rejects with `OT_INVALID_STATE` if the native publisher does not exist yet.
   */
  getTargetScalabilityMode: () => Promise<ScalabilityMode | undefined>;
};

export type OTSubscriberInstance = React.Component<OTSubscriberProps> & {
  getRtcStatsReport: () => void;
};

export type OTSubscriberViewInstance = React.Component<OTSubscriberViewProps> & {
  getRtcStatsReport: () => void;
};

export type OTSessionComponent = React.ComponentClass<OTSessionProps> & {
  prototype: OTSessionInstance;
};

export type OTPublisherComponent = React.ComponentClass<OTPublisherProps> & {
  prototype: OTPublisherInstance;
};

export type OTSubscriberComponent = React.ComponentClass<OTSubscriberProps> & {
  prototype: OTSubscriberInstance;
};

export type OTSubscriberViewComponent = React.ComponentClass<OTSubscriberViewProps> & {
  prototype: OTSubscriberViewInstance;
};
