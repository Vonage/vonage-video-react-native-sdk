#import <Foundation/Foundation.h>
#import <UIKit/UIKit.h>
#import <react/renderer/components/RNOpentokReactNativeSpec/ComponentDescriptors.h>
#import <react/renderer/components/RNOpentokReactNativeSpec/EventEmitters.h>
#import <react/renderer/components/RNOpentokReactNativeSpec/Props.h>
#import <react/renderer/components/RNOpentokReactNativeSpec/RCTComponentViewHelpers.h>
#import <RNOpentokReactNativeSpec/RNOpentokReactNativeSpec.h>
#import <React/RCTConversions.h>
#import <React/RCTViewComponentView.h>
#if __has_include(<OpentokReactNative/OpentokReactNative-Swift.h>)
#import <OpentokReactNative/OpentokReactNative-Swift.h>
#else
#import <OpentokReactNative-Swift.h>
#endif

static inline std::string SafeStdStringFromValue(id value) {
    if ([value isKindOfClass:[NSString class]]) {
        return std::string([(NSString *)value UTF8String]);
    }
    return std::string("");
}

static inline bool SafeBoolFromValue(id value) {
    return [value isKindOfClass:[NSNumber class]] ? [(NSNumber *)value boolValue] : false;
}

static inline int SafeIntFromValue(id value) {
    return [value isKindOfClass:[NSNumber class]] ? [(NSNumber *)value intValue] : 0;
}

static folly::dynamic DynamicFromFoundationValue(id value) {
    if (!value || value == [NSNull null]) {
        return nullptr;
    }
    if ([value isKindOfClass:[NSString class]]) {
        return SafeStdStringFromValue(value);
    }
    if ([value isKindOfClass:[NSNumber class]]) {
        if (CFGetTypeID((__bridge CFTypeRef)value) == CFBooleanGetTypeID()) {
            return [(NSNumber *)value boolValue];
        }
        return [(NSNumber *)value doubleValue];
    }
    if ([value isKindOfClass:[NSArray class]]) {
        folly::dynamic result = folly::dynamic::array;
        for (id item in (NSArray *)value) {
            result.push_back(DynamicFromFoundationValue(item));
        }
        return result;
    }
    if ([value isKindOfClass:[NSDictionary class]]) {
        folly::dynamic result = folly::dynamic::object;
        for (id key in (NSDictionary *)value) {
            result[SafeStdStringFromValue(key)] =
                DynamicFromFoundationValue([(NSDictionary *)value objectForKey:key]);
        }
        return result;
    }
    return nullptr;
}

using namespace facebook::react;

template <typename TPayload>
static TPayload StreamPayloadFromEventData(NSDictionary *eventData) {
    TPayload payload{};
    payload.streamId = SafeStdStringFromValue(eventData[@"streamId"]);
    payload.connectionId = SafeStdStringFromValue(eventData[@"connectionId"]);
    payload.creationTime = SafeStdStringFromValue(eventData[@"creationTime"]);
    payload.hasAudio = SafeBoolFromValue(eventData[@"hasAudio"]);
    payload.hasVideo = SafeBoolFromValue(eventData[@"hasVideo"]);
    payload.width = SafeIntFromValue(eventData[@"width"]);
    payload.height = SafeIntFromValue(eventData[@"height"]);
    payload.name = SafeStdStringFromValue(eventData[@"name"]);
    payload.sessionId = SafeStdStringFromValue(eventData[@"sessionId"]);
    payload.videoType = SafeStdStringFromValue(eventData[@"videoType"]);
    id connection = eventData[@"connection"];
    if ([connection isKindOfClass:[NSDictionary class]]) {
        payload.connection.connectionId = SafeStdStringFromValue(connection[@"connectionId"]);
        payload.connection.creationTime = SafeStdStringFromValue(connection[@"creationTime"]);
        payload.connection.data = SafeStdStringFromValue(connection[@"data"]);
    }
    return payload;
}

@interface OTRNPublisherComponentView
    : RCTViewComponentView <RCTOTRNPublisherViewProtocol>
@end

@implementation OTRNPublisherComponentView {
    OTRNPublisherImpl *_impl;
    BOOL _emitAudioLevel;
    BOOL _emitAudioNetworkStats;
    BOOL _emitVideoNetworkStats;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider {
    return concreteComponentDescriptorProvider<
        OTRNPublisherComponentDescriptor>();
}

- (NSDictionary *)createPublisherPropsFromViewProps:
    (const OTRNPublisherProps &)viewProps {
    return @{
        @"sessionId" : RCTNSStringFromString(viewProps.sessionId),
        @"publisherId" : RCTNSStringFromString(viewProps.publisherId),
        @"videoTrack" : @(viewProps.videoTrack),
        @"audioTrack" : @(viewProps.audioTrack),
        @"audioBitrate" : @(viewProps.audioBitrate),
        @"frameRate" : @(viewProps.frameRate),
        @"resolution" : RCTNSStringFromString(viewProps.resolution),
        @"enableDtx" : @(viewProps.enableDtx),
        @"name" : RCTNSStringFromString(viewProps.name),
        @"publisherAudioFallback" : @(viewProps.publisherAudioFallback),
        @"subscriberAudioFallback" : @(viewProps.subscriberAudioFallback),
        @"videoContentHint" : RCTNSStringFromString(viewProps.videoContentHint),
        @"cameraTorch" : @(viewProps.cameraTorch),
        @"cameraZoomFactor" : @(viewProps.cameraZoomFactor),
        @"videoSource" : RCTNSStringFromString(viewProps.videoSource),
        @"cameraPosition" : RCTNSStringFromString(viewProps.cameraPosition),
        @"scalableScreenshare" : @(viewProps.scalableScreenshare),
        @"publishAudio" : @(viewProps.publishAudio),
        @"degradationPreference" : @(viewProps.degradationPreference),
        @"publishVideo" : @(viewProps.publishVideo),
        @"publishCaptions" : @(viewProps.publishCaptions),
        @"inputLanguage" : RCTNSStringFromString(viewProps.inputLanguage),
        @"allowAudioCaptureWhileMuted" : @(viewProps.allowAudioCaptureWhileMuted),
        @"maxVideoBitrate" : @(viewProps.maxVideoBitrate),
        @"videoBitratePreset" : RCTNSStringFromString(viewProps.videoBitratePreset),
        @"scaleBehavior": RCTNSStringFromString(viewProps.scaleBehavior),
        @"publishSenderStats": @(viewProps.publishSenderStats),
        @"preferredVideoCodecs": RCTNSStringFromString(viewProps.preferredVideoCodecs)
    };
}

- (instancetype)initWithFrame:(CGRect)frame {
    if (self = [super initWithFrame:frame]) {
        // React Native 0.87 requires Fabric component-view subclasses to seed
        // `_props` with a concrete default in the constructor; otherwise the
        // first `updateProps:` (which reads `_props` as the old props) trips
        // RCTViewComponentView's assertion and crashes with
        // NSInternalInconsistencyException.
        static const auto defaultProps = std::make_shared<const OTRNPublisherProps>();
        _props = defaultProps;
        _impl = [[OTRNPublisherImpl alloc] initWithView:self];
        self.contentView = nil;
    }
    return self;
}

- (void)updateProps:(const Props::Shared &)props
           oldProps:(const Props::Shared &)oldProps {

    const auto &oldViewProps =
        *std::static_pointer_cast<const OTRNPublisherProps>(_props);
    const auto &newViewProps =
        *std::static_pointer_cast<const OTRNPublisherProps>(props);

    // Check if this is the first update (oldProps will be null/empty)
    if (!oldProps) {
        NSAssert(self.contentView == nil,
                 @"ContentView should be nil on first update");
        NSDictionary *publisherProperties =
            [self createPublisherPropsFromViewProps:newViewProps];
        [_impl createPublisher:publisherProperties];
        self.contentView = _impl.publisherView;
    }

    if (oldViewProps.sessionId != newViewProps.sessionId) {
        [_impl setSessionId:RCTNSStringFromString(newViewProps.sessionId)];
    }

    if (oldViewProps.publisherId != newViewProps.publisherId) {
        [_impl setPublisherId:RCTNSStringFromString(newViewProps.publisherId)];
    }

    if (oldViewProps.publishAudio != newViewProps.publishAudio) {
        [_impl setPublishAudio:newViewProps.publishAudio];
    }

    if (oldViewProps.degradationPreference != newViewProps.degradationPreference) {
        [_impl setDegradationPreference:newViewProps.degradationPreference];
    }

    if (oldViewProps.publishVideo != newViewProps.publishVideo) {
        [_impl setPublishVideo:newViewProps.publishVideo];
    }

    if (oldViewProps.videoContentHint != newViewProps.videoContentHint) {
        [_impl setVideoContentHint:RCTNSStringFromString(newViewProps.videoContentHint)];
    }

    if (oldViewProps.maxVideoBitrate != newViewProps.maxVideoBitrate) {
        [_impl setMaxVideoBitrate:(newViewProps.maxVideoBitrate)];
    }

    if (oldViewProps.videoBitratePreset != newViewProps.videoBitratePreset) {
        [_impl setVideoBitratePreset:RCTNSStringFromString(newViewProps.videoBitratePreset)];
    }

    if (oldViewProps.cameraTorch != newViewProps.cameraTorch) {
        [_impl setCameraTorch:newViewProps.cameraTorch];
    }

    if (oldViewProps.cameraZoomFactor != newViewProps.cameraZoomFactor) {
        [_impl setCameraZoomFactor:newViewProps.cameraZoomFactor];
    }

    if (oldViewProps.scaleBehavior != newViewProps.scaleBehavior) {
        [_impl setScaleBehavior:RCTNSStringFromString(newViewProps.scaleBehavior)];
    }

    if (oldViewProps.inputLanguage != newViewProps.inputLanguage) {
        [_impl setInputLanguage:RCTNSStringFromString(newViewProps.inputLanguage)];
    }

    if (oldViewProps.cameraPosition != newViewProps.cameraPosition) {
        [_impl setCameraPosition:RCTNSStringFromString(newViewProps.cameraPosition)];
    }

    _emitAudioLevel = newViewProps.emitAudioLevel;
    _emitAudioNetworkStats = newViewProps.emitAudioNetworkStats;
    _emitVideoNetworkStats = newViewProps.emitVideoNetworkStats;
    [_impl setEmitAudioLevel:_emitAudioLevel];
    [_impl setEmitAudioNetworkStats:_emitAudioNetworkStats];
    [_impl setEmitVideoNetworkStats:_emitVideoNetworkStats];

    [super updateProps:props oldProps:oldProps];
}

//The view instance (and its _impl) is reused after recycling, not recreated.
- (void)prepareForRecycle {
    if (_impl) {
       [_impl cleanup];
    }
    self.contentView = nil;
    [super prepareForRecycle];
}

- (std::shared_ptr<const OTRNPublisherEventEmitter>)getEventEmitter {
    if (!_eventEmitter) {
        return nullptr;
    }
    return std::static_pointer_cast<const OTRNPublisherEventEmitter>(_eventEmitter);
}

- (void)handleStreamCreated:(NSDictionary *)eventData {
    auto eventEmitter = [self getEventEmitter];
    if (eventEmitter) {
        auto payload = StreamPayloadFromEventData<OTRNPublisherEventEmitter::OnStreamCreated>(eventData);
        eventEmitter->onStreamCreated(std::move(payload));
    }
}

- (void)handleError:(NSDictionary *)eventData {
    auto eventEmitter = [self getEventEmitter];
    if (eventEmitter) {
        OTRNPublisherEventEmitter::OnError payload{
            .code = SafeStdStringFromValue(eventData[@"code"]),
            .message = SafeStdStringFromValue(eventData[@"message"])};
        eventEmitter->onError(std::move(payload));
    }
}

- (void)handleStreamDestroyed:(NSDictionary *)eventData {
    auto eventEmitter = [self getEventEmitter];
    if (eventEmitter) {
        auto payload = StreamPayloadFromEventData<OTRNPublisherEventEmitter::OnStreamDestroyed>(eventData);
        eventEmitter->onStreamDestroyed(std::move(payload));
    }
}

- (void)handleAudioLevel:(float)audioLevel {
    if (!_emitAudioLevel) { return; }
    auto eventEmitter = [self getEventEmitter];
    if (eventEmitter) {
        OTRNPublisherEventEmitter::OnAudioLevel payload{
            .audioLevel = audioLevel};
        eventEmitter->onAudioLevel(std::move(payload));
    }
}

- (void)handleAudioNetworkStats:(NSArray<NSDictionary *> *)stats {
    if (!_emitAudioNetworkStats) { return; }
    auto eventEmitter = [self getEventEmitter];
    if (eventEmitter) {
        OTRNPublisherEventEmitter::OnAudioNetworkStats payload{
            .stats = DynamicFromFoundationValue(stats)};
        eventEmitter->onAudioNetworkStats(std::move(payload));
    }
}

- (void)handleVideoNetworkStats:(NSArray<NSDictionary *> *)stats {
    if (!_emitVideoNetworkStats) { return; }
    auto eventEmitter = [self getEventEmitter];
    if (eventEmitter) {
        OTRNPublisherEventEmitter::OnVideoNetworkStats payload{
            .stats = DynamicFromFoundationValue(stats)};
        eventEmitter->onVideoNetworkStats(std::move(payload));
    }
}

- (void)handleMuteForced {
    auto eventEmitter = [self getEventEmitter];
    if (eventEmitter) {
        OTRNPublisherEventEmitter::OnMuteForced payload{};
        eventEmitter->onMuteForced(std::move(payload));
    }
}

- (void)handleRtcStatsReport:(NSString *)jsonString {
    auto eventEmitter = [self getEventEmitter];
    if (eventEmitter) {
        OTRNPublisherEventEmitter::OnRtcStatsReport payload{
            .jsonStats = SafeStdStringFromValue(jsonString)
        };
        eventEmitter->onRtcStatsReport(std::move(payload));
    }
}

- (void)handleVideoDisableWarning {
    auto eventEmitter = [self getEventEmitter];
    if (eventEmitter) {
        OTRNPublisherEventEmitter::OnVideoDisableWarning payload{};
        eventEmitter->onVideoDisableWarning(std::move(payload));
    }
}

- (void)handleVideoDisableWarningLifted {
    auto eventEmitter = [self getEventEmitter];
    if (eventEmitter) {
        OTRNPublisherEventEmitter::OnVideoDisableWarningLifted payload{};
        eventEmitter->onVideoDisableWarningLifted(std::move(payload));
    }
}

- (void)handleVideoEnabled:(NSDictionary *)eventData {
    NSString *reason = eventData[@"reason"] ?: @"";
    auto eventEmitter = [self getEventEmitter];
    if (eventEmitter) {
        OTRNPublisherEventEmitter::OnVideoEnabled payload{
            .reason = SafeStdStringFromValue(reason)
        };
        eventEmitter->onVideoEnabled(std::move(payload));
    }
}
- (void)handleVideoDisabled:(NSDictionary *)eventData {
    NSString *reason = eventData[@"reason"] ?: @"";
    auto eventEmitter = [self getEventEmitter];
    if (eventEmitter) {
        OTRNPublisherEventEmitter::OnVideoDisabled payload{
            .reason = SafeStdStringFromValue(reason)
        };
        eventEmitter->onVideoDisabled(std::move(payload));
    }
}
@end

Class<RCTComponentViewProtocol> OTRNPublisherCls(void) {
    return OTRNPublisherComponentView.class;
}
