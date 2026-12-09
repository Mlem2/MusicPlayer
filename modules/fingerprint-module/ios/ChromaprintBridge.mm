#import "ChromaprintBridge.h"

#import <AVFoundation/AVFoundation.h>
#import <CoreMedia/CoreMedia.h>

#include <algorithm>
#include <cmath>
#include <cstdint>

#include "chromaprint.h"

static NSString *const FingerprintBridgeErrorDomain = @"FingerprintBridgeError";

typedef NS_ENUM(NSInteger, FingerprintBridgeErrorCode) {
  FingerprintBridgeErrorInvalidURL = 1,
  FingerprintBridgeErrorNoAudioTrack = 2,
  FingerprintBridgeErrorReaderCreation = 3,
  FingerprintBridgeErrorReaderOutput = 4,
  FingerprintBridgeErrorReaderStart = 5,
  FingerprintBridgeErrorContextCreation = 6,
  FingerprintBridgeErrorFingerprint = 7,
};

static NSError *ChromaprintBridgeError(FingerprintBridgeErrorCode code, NSString *message) {
  return [NSError errorWithDomain:FingerprintBridgeErrorDomain
                             code:code
                         userInfo:@{NSLocalizedDescriptionKey : message}];
}

@implementation ChromaprintBridge

+ (nullable NSDictionary<NSString *, id> *)fingerprintForURL:(NSURL *)url
                                                 maxDuration:(double)maxDuration
                                                       error:(NSError **)error {
  if (!url || !url.isFileURL) {
    if (error) {
      *error = ChromaprintBridgeError(FingerprintBridgeErrorInvalidURL,
                                       @"Expected a local file URL.");
    }
    return nil;
  }

  AVURLAsset *asset = [AVURLAsset URLAssetWithURL:url options:nil];

  __block NSArray<AVAssetTrack *> *tracks = nil;
  __block NSError *loadError = nil;
  dispatch_semaphore_t semaphore = dispatch_semaphore_create(0);
  [asset loadTracksWithMediaType:AVMediaTypeAudio
               completionHandler:^(NSArray<AVAssetTrack *> *loadedTracks, NSError *trackError) {
                 tracks = loadedTracks;
                 loadError = trackError;
                 dispatch_semaphore_signal(semaphore);
               }];

  dispatch_semaphore_wait(semaphore, DISPATCH_TIME_FOREVER);

  if (loadError || tracks.count == 0) {
    if (error) {
      *error = loadError ?: ChromaprintBridgeError(FingerprintBridgeErrorNoAudioTrack,
                                                   @"No audio track was found in the file.");
    }
    return nil;
  }

  NSError *readerError = nil;
  AVAssetReader *reader = [AVAssetReader assetReaderWithAsset:asset error:&readerError];
  if (!reader) {
    if (error) {
      *error = readerError ?: ChromaprintBridgeError(FingerprintBridgeErrorReaderCreation,
                                                     @"Asset reader creation failed.");
    }
    return nil;
  }

  const int sampleRate = 44100;
  const int channels = 1;

  NSDictionary *outputSettings = @{
    AVFormatIDKey : @(kAudioFormatLinearPCM),
    AVLinearPCMBitDepthKey : @16,
    AVLinearPCMIsFloatKey : @NO,
    AVLinearPCMIsBigEndianKey : @NO,
    AVLinearPCMIsNonInterleaved : @NO,
    AVSampleRateKey : @(sampleRate),
    AVNumberOfChannelsKey : @(channels),
  };

  AVAssetReaderOutput *output =
      [[AVAssetReaderTrackOutput alloc] initWithTrack:tracks.firstObject
                                       outputSettings:outputSettings];
  output.alwaysCopiesSampleData = NO;

  if (![reader canAddOutput:output]) {
    if (error) {
      *error = ChromaprintBridgeError(FingerprintBridgeErrorReaderOutput,
                                       @"Unable to add asset reader output.");
    }
    return nil;
  }

  [reader addOutput:output];

  if (![reader startReading]) {
    if (error) {
      *error = reader.error ?: ChromaprintBridgeError(FingerprintBridgeErrorReaderStart,
                                                      @"Unable to start asset reader.");
    }
    return nil;
  }

  const double requestedDuration = maxDuration > 0 ? maxDuration : 120.0;
  const int64_t maxSamples =
      static_cast<int64_t>(requestedDuration * sampleRate * channels);

  ChromaprintContext *ctx = chromaprint_new(CHROMAPRINT_ALGORITHM_DEFAULT);
  if (!ctx) {
    [reader cancelReading];
    if (error) {
      *error = ChromaprintBridgeError(FingerprintBridgeErrorContextCreation,
                                       @"Unable to create Chromaprint context.");
    }
    return nil;
  }

  if (!chromaprint_start(ctx, sampleRate, channels)) {
    chromaprint_free(ctx);
    [reader cancelReading];
    if (error) {
      *error = ChromaprintBridgeError(FingerprintBridgeErrorContextCreation,
                                       @"Unable to start Chromaprint.");
    }
    return nil;
  }

  int64_t processedSamples = 0;
  BOOL readFailed = NO;
  NSMutableData *pcm = [NSMutableData data];

  while (processedSamples < maxSamples) {
    @autoreleasepool {
      CMSampleBufferRef bufferRef = [output copyNextSampleBuffer];
      if (!bufferRef) {
        if (reader.status == AVAssetReaderStatusFailed) {
          readFailed = YES;
          if (error) {
            *error = reader.error ?: ChromaprintBridgeError(FingerprintBridgeErrorReaderOutput,
                                                            @"Unable to read next sample.");
          }
        }
        break;
      }

      CMBlockBufferRef blockRef = CMSampleBufferGetDataBuffer(bufferRef);
      if (blockRef) {
        size_t length = CMBlockBufferGetDataLength(blockRef);
        if (length > 0) {
          [pcm setLength:length];
          OSStatus status = CMBlockBufferCopyDataBytes(blockRef, 0, length, pcm.mutableBytes);
          if (status == kCMBlockBufferNoErr) {
            const int16_t *samples = static_cast<const int16_t *>(pcm.mutableBytes);
            int64_t sampleCount = static_cast<int64_t>(length / sizeof(int16_t));
            sampleCount = std::min<int64_t>(sampleCount, maxSamples - processedSamples);
            if (sampleCount > 0) {
              if (!chromaprint_feed(ctx, samples, static_cast<int>(sampleCount))) {
                readFailed = YES;
                if (error) {
                  *error = ChromaprintBridgeError(FingerprintBridgeErrorFingerprint,
                                                   @"Failed to feed audio samples to Chromaprint.");
                }
                CFRelease(bufferRef);
                break;
              }
              processedSamples += sampleCount;
            }
          }
        }
      }

      CFRelease(bufferRef);
    }
  }

  if (reader.status == AVAssetReaderStatusReading) {
    [reader cancelReading];
  }

  if (readFailed) {
    chromaprint_free(ctx);
    return nil;
  }

  if (processedSamples == 0) {
    chromaprint_free(ctx);
    if (error) {
      *error = ChromaprintBridgeError(FingerprintBridgeErrorFingerprint,
                                       @"No audio samples were decoded from the file.");
    }
    return nil;
  }

  NSString *fingerprintString = nil;
  uint32_t hash = 0;

  if (chromaprint_finish(ctx)) {
    char *fingerprint = NULL;
    if (chromaprint_get_fingerprint(ctx, &fingerprint) && fingerprint != NULL) {
      fingerprintString = [NSString stringWithUTF8String:fingerprint];
      chromaprint_dealloc(fingerprint);
    }
    chromaprint_get_fingerprint_hash(ctx, &hash);
  }

  chromaprint_free(ctx);

  if (!fingerprintString || fingerprintString.length == 0) {
    if (error) {
      *error = ChromaprintBridgeError(FingerprintBridgeErrorFingerprint,
                                       @"Unable to compute the audio fingerprint.");
    }
    return nil;
  }

  double processedDuration = static_cast<double>(processedSamples) / (sampleRate * channels);
  double trackDuration = CMTimeGetSeconds(asset.duration);
  double reportedDuration =
      (std::isfinite(trackDuration) && trackDuration > 0) ? trackDuration : processedDuration;

  return @{
    @"fingerprint" : fingerprintString,
    @"hash" : [NSString stringWithFormat:@"%08x", hash],
    @"duration" : @(reportedDuration),
  };
}

@end
