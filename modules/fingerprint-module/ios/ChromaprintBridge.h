#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

@interface ChromaprintBridge : NSObject

+ (nullable NSDictionary<NSString *, id> *)fingerprintForURL:(NSURL *)url
                                                 maxDuration:(double)maxDuration
                                                       error:(NSError **)error
    NS_SWIFT_NAME(generateFingerprint(for:maxDuration:));

@end

NS_ASSUME_NONNULL_END
