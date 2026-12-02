
@interface OTRNPublisherComponentView : UIView
- (void)handleStreamCreated:(NSDictionary *)eventData;
- (void)handleStreamDestroyed:(NSDictionary *)eventData;
- (void)handleError:(NSDictionary *)eventData;
- (void)handleAudioLevel:(float)audioLevel;
- (void)handleAudioNetworkStats:(NSString *)jsonString;
- (void)handleVideoNetworkStats:(NSString *)jsonString;
- (void)handleMuteForced;
- (void)handleRtcStatsReport:(NSString *)jsonString;
- (void)handleVideoDisableWarning;
- (void)handleVideoDisableWarningLifted;
- (void)handleVideoEnabled:(NSDictionary *)eventData;
- (void)handleVideoDisabled:(NSDictionary *)eventData;
- (void)handleVideoQualityChanged:(NSDictionary *)eventData;
- (void)handleMediaLinkStats:(NSString *)jsonString;
- (void)handleNetworkConditionChanged:(NSDictionary *)eventData;
@end
