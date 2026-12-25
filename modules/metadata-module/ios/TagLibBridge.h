#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

@interface TagLibBridge : NSObject

+ (NSDictionary<NSString *, id> *)writeMetadataAtPath:(NSString *)path
                                                 title:(nullable NSString *)title
                                                artist:(nullable NSString *)artist
                                             albumName:(nullable NSString *)albumName
    NS_SWIFT_NAME(writeMetadata(atPath:title:artist:albumName:));

@end

NS_ASSUME_NONNULL_END
