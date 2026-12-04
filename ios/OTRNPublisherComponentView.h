
@interface OTRNPublisherComponentView : UIView
- (void)handleStreamCreated:(NSDictionary *)eventData;
- (void)handleStreamDestroyed:(NSDictionary *)eventData;
- (void)handleError:(NSDictionary *)eventData;
- (void)handleAudioLevel:(float)audioLevel;
- (void)handleAudioNetworkStats:(NSArray<NSDictionary *> *)stats;
- (void)handleVideoNetworkStats:(NSArray<NSDictionary *> *)stats;
- (void)handleMuteForced;
- (void)handleRtcStatsReport:(NSString *)jsonString;
- (void)handleVideoDisableWarning;
- (void)handleVideoDisableWarningLifted;
- (void)handleVideoEnabled:(NSDictionary *)eventData;
- (void)handleVideoDisabled:(NSDictionary *)eventData;
@end
