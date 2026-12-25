#import "TagLibBridge.h"
#include <exception>
#include <string>
#include "fileref.h"
#include "tag.h"
#include "tstring.h"

namespace {
// Mirrors SanitizeAscii in android/src/main/cpp/taglib_jni.cpp.
std::string SanitizeAscii(const std::string &input) {
  std::string out;
  out.reserve(input.size());
  for (unsigned char c : input) {
    out.push_back(c >= 0x20 && c < 0x7f ? static_cast<char>(c) : '?');
  }
  return out;
}
} // namespace

@implementation TagLibBridge

+ (NSDictionary<NSString *, id> *)writeMetadataAtPath:(NSString *)path
                                                 title:(nullable NSString *)title
                                                artist:(nullable NSString *)artist
                                             albumName:(nullable NSString *)albumName {
  @try {
    NSDictionary<NSString *, id> *result = nil;
    {
      try {
        TagLib::FileRef fileRef(path.fileSystemRepresentation);
        if (fileRef.isNull() || !fileRef.tag()) {
          result = @{@"written": @NO, @"reason": @"unsupported-format"};
        } else {
          TagLib::Tag *tag = fileRef.tag();
          if (title != nil && title.length > 0) {
            tag->setTitle(TagLib::String(title.UTF8String, TagLib::String::UTF8));
          }
          if (artist != nil && artist.length > 0) {
            tag->setArtist(TagLib::String(artist.UTF8String, TagLib::String::UTF8));
          }
          if (albumName != nil && albumName.length > 0) {
            tag->setAlbum(TagLib::String(albumName.UTF8String, TagLib::String::UTF8));
          }
          if (fileRef.save()) {
            result = @{@"written": @YES};
          } else {
            result = @{@"written": @NO, @"reason": @"failed", @"message": @"TagLib save failed"};
          }
        }
      } catch (const std::exception &e) {
        const char *what = e.what();
        std::string sanitized = what != nullptr ? SanitizeAscii(what) : std::string();
        NSString *message = sanitized.empty()
            ? @"TagLib save failed"
            : ([NSString stringWithUTF8String:sanitized.c_str()] ?: @"TagLib save failed");
        result = @{@"written": @NO, @"reason": @"failed", @"message": message};
      } catch (...) {
        result = @{@"written": @NO, @"reason": @"failed", @"message": @"TagLib save failed"};
      }
    }
    return result ?: @{@"written": @NO, @"reason": @"failed", @"message": @"TagLib save failed"};
  } @catch (NSException *exception) {
    return @{@"written": @NO, @"reason": @"failed", @"message": exception.reason ?: @"TagLib save failed"};
  }
}

@end
