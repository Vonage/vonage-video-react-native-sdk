import type { CodegenTypes, HostComponent, ViewProps } from 'react-native';
import { codegenNativeComponent } from 'react-native';

export type StreamEvent = {
  streamId: string;
  connectionId: string;
  creationTime: string;
  hasAudio: boolean;
  hasVideo: boolean;
  width: CodegenTypes.Int32;
  height: CodegenTypes.Int32;
  name: string;
  sessionId: string;
  videoType: string;
  connection: {
    connectionId: string;
    creationTime: string;
    data: string;
  };
};

export type ErrorEvent = {
  code: string;
  message: string;
};

export type EmptyEvent = {};

export type PublisherVideoNetworkStatsEvent = {
  jsonStats: string; // JSON string containing all video stats
};

export type AudioLevelEvent = {
  audioLevel: CodegenTypes.Float;
};

export type AudioNetworkStatsEvent = {
  jsonStats: string; // JSON string containing all audio stats
};

export type PublisherVideoStateEvent = {
  reason: string;
};

export type PublisherRTCStatsReportEvent = {
  jsonStats: string; // JSON string containing all event data
};

export type PublisherMediaLinkStatsEvent = {
  jsonStats: string; // JSON array of PublisherMediaLinkStats
};

export type PublisherNetworkConditionChangedEvent = {
  reason: string;
  jsonStats: string; // JSON object PublisherMediaLinkStats
};

export type PublisherVideoQualityChangedEvent = {
  reason: string;
  jsonStats: string; // JSON object PublisherVideoNetworkStats
};

export interface NativeProps extends ViewProps {
  sessionId: string;
  publisherId: string;
  degradationPreference?: CodegenTypes.Int32;
  publishAudio?: boolean;
  publishVideo?: boolean;
  publishCaptions?: boolean;
  audioBitrate?: CodegenTypes.Int32;
  publisherAudioFallback?: boolean;
  subscriberAudioFallback?: boolean;
  audioTrack?: boolean;
  cameraPosition?: string;
  cameraTorch?: boolean;
  cameraZoomFactor?: CodegenTypes.Float;
  enableDtx?: boolean;
  frameRate?: CodegenTypes.Int32;
  name?: string;
  resolution?: string;
  scalableScreenshare?: boolean;
  allowAudioCaptureWhileMuted?: boolean;
  videoTrack?: boolean;
  videoSource?: string;
  videoContentHint?: string;
  maxVideoBitrate?: CodegenTypes.Int32;
  videoBitratePreset?: string;
  scaleBehavior?: string;
  publishSenderStats?: boolean;
  preferredVideoCodecs?: string;
  emitAudioLevel?: boolean;
  emitAudioNetworkStats?: boolean;
  emitVideoNetworkStats?: boolean;
  emitMediaLinkStats?: boolean;

  onError?: CodegenTypes.BubblingEventHandler<ErrorEvent> | null;
  onStreamCreated?: CodegenTypes.BubblingEventHandler<StreamEvent> | null;
  onStreamDestroyed?: CodegenTypes.BubblingEventHandler<StreamEvent> | null;
  onAudioLevel?: CodegenTypes.BubblingEventHandler<AudioLevelEvent> | null;
  onAudioNetworkStats?: CodegenTypes.BubblingEventHandler<AudioNetworkStatsEvent> | null;
  onMediaLinkStats?: CodegenTypes.BubblingEventHandler<PublisherMediaLinkStatsEvent> | null;
  onMuteForced?: CodegenTypes.BubblingEventHandler<EmptyEvent> | null;
  onNetworkConditionChanged?: CodegenTypes.BubblingEventHandler<PublisherNetworkConditionChangedEvent> | null;
  onRtcStatsReport?: CodegenTypes.BubblingEventHandler<PublisherRTCStatsReportEvent> | null;
  onVideoDisabled?: CodegenTypes.BubblingEventHandler<PublisherVideoStateEvent> | null;
  onVideoDisableWarning?: CodegenTypes.BubblingEventHandler<EmptyEvent> | null;
  onVideoDisableWarningLifted?: CodegenTypes.BubblingEventHandler<EmptyEvent> | null;
  onVideoEnabled?: CodegenTypes.BubblingEventHandler<PublisherVideoStateEvent> | null;
  onVideoNetworkStats?: CodegenTypes.BubblingEventHandler<PublisherVideoNetworkStatsEvent> | null;
  onVideoQualityChanged?: CodegenTypes.BubblingEventHandler<PublisherVideoQualityChangedEvent> | null;
}

export default codegenNativeComponent<NativeProps>(
  'OTRNPublisher'
) as HostComponent<NativeProps>;
