#import "TagLibBridge.h"
#include <exception>
#include <fstream>
#include <string>
#include <vector>
#include "attachedpictureframe.h"
#include "fileref.h"
#include "id3v2tag.h"
#include "mpegfile.h"
#include "tag.h"
#include "tbytevector.h"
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

constexpr std::size_t kMaxArtworkBytes = 5 * 1024 * 1024;

struct ArtworkReadResult {
  bool ok = false;
  std::string error;
  std::string mimeType;
  std::vector<unsigned char> bytes;
};

// Mirrors ReadArtworkFile in android/src/main/cpp/taglib_jni.cpp.
ArtworkReadResult ReadArtworkFile(const std::string &path) {
  ArtworkReadResult result;
  std::ifstream in(path, std::ios::binary | std::ios::ate);
  if (!in) {
    result.error = "Invalid artwork file";
    return result;
  }
  std::streampos endPos = in.tellg();
  if (endPos <= 0) {
    result.error = "Invalid artwork file";
    return result;
  }
  auto size = static_cast<std::size_t>(endPos);
  if (size > kMaxArtworkBytes) {
    result.error = "Artwork file too large";
    return result;
  }
  in.seekg(0, std::ios::beg);
  result.bytes.resize(size);
  if (!in.read(reinterpret_cast<char *>(result.bytes.data()),
               static_cast<std::streamsize>(size))) {
    result.error = "Invalid artwork file";
    result.bytes.clear();
    return result;
  }
  const std::vector<unsigned char> &b = result.bytes;
  if (b.size() >= 3 && b[0] == 0xFF && b[1] == 0xD8 && b[2] == 0xFF) {
    result.mimeType = "image/jpeg";
  } else if (b.size() >= 4 && b[0] == 0x89 && b[1] == 0x50 && b[2] == 0x4E &&
             b[3] == 0x47) {
    result.mimeType = "image/png";
  } else if (b.size() >= 12 && b[0] == 'R' && b[1] == 'I' && b[2] == 'F' &&
             b[3] == 'F' && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' &&
             b[11] == 'P') {
    result.mimeType = "image/webp";
  } else if (b.size() >= 6 &&
             ((b[0] == 'G' && b[1] == 'I' && b[2] == 'F' && b[3] == '8' &&
               b[4] == '7' && b[5] == 'a') ||
              (b[0] == 'G' && b[1] == 'I' && b[2] == 'F' && b[3] == '8' &&
               b[4] == '9' && b[5] == 'a'))) {
    result.mimeType = "image/gif";
  } else {
    result.error = "Unsupported artwork type";
    result.bytes.clear();
    return result;
  }
  result.ok = true;
  return result;
}
} // namespace

@implementation TagLibBridge

+ (NSDictionary<NSString *, id> *)writeMetadataAtPath:(NSString *)path
                                                 title:(nullable NSString *)title
                                                artist:(nullable NSString *)artist
                                             albumName:(nullable NSString *)albumName
                                           artworkPath:(nullable NSString *)artworkPath {
  @try {
    NSDictionary<NSString *, id> *result = nil;
    {
      try {
        TagLib::FileRef fileRef(path.fileSystemRepresentation);
        if (fileRef.isNull() || !fileRef.tag()) {
          result = @{@"written": @NO, @"reason": @"unsupported-format"};
        } else {
          TagLib::Tag *tag = fileRef.tag();
          bool textModified = false;
          if (title != nil && title.length > 0) {
            tag->setTitle(TagLib::String(title.UTF8String, TagLib::String::UTF8));
            textModified = true;
          }
          if (artist != nil && artist.length > 0) {
            tag->setArtist(TagLib::String(artist.UTF8String, TagLib::String::UTF8));
            textModified = true;
          }
          if (albumName != nil && albumName.length > 0) {
            tag->setAlbum(TagLib::String(albumName.UTF8String, TagLib::String::UTF8));
            textModified = true;
          }
          bool artworkModified = false;
          bool resultSet = false;
          if (artworkPath != nil && artworkPath.length > 0) {
            auto *mpegFile = dynamic_cast<TagLib::MPEG::File *>(fileRef.file());
            if (mpegFile == nullptr) {
              if (!textModified) {
                result = @{@"written": @NO, @"reason": @"unsupported-format"};
                resultSet = true;
              }
            } else {
              TagLib::ID3v2::Tag *id3v2 = mpegFile->ID3v2Tag(true);
              if (id3v2 == nullptr) {
                if (!textModified) {
                  result = @{@"written": @NO, @"reason": @"unsupported-format"};
                  resultSet = true;
                }
              } else if (!id3v2->frameList("APIC").isEmpty()) {
                if (!textModified) {
                  result = @{@"written": @NO, @"reason": @"no-changes"};
                  resultSet = true;
                }
              } else {
                const char *artworkFsPath = artworkPath.fileSystemRepresentation;
                ArtworkReadResult art =
                    ReadArtworkFile(artworkFsPath != nullptr ? artworkFsPath : "");
                if (!art.ok) {
                  result = @{
                    @"written": @NO,
                    @"reason": @"failed",
                    @"message": [NSString stringWithUTF8String:art.error.c_str()]
                  };
                  resultSet = true;
                } else {
                  TagLib::ByteVector picture(
                      reinterpret_cast<const char *>(art.bytes.data()),
                      static_cast<unsigned int>(art.bytes.size()));
                  auto *frame = new TagLib::ID3v2::AttachedPictureFrame();
                  frame->setTextEncoding(TagLib::String::Latin1);
                  frame->setMimeType(
                      TagLib::String(art.mimeType, TagLib::String::UTF8));
                  frame->setType(TagLib::ID3v2::AttachedPictureFrame::FrontCover);
                  frame->setDescription(TagLib::String());
                  frame->setPicture(picture);
                  id3v2->addFrame(frame);
                  artworkModified = true;
                }
              }
            }
          }
          if (!resultSet) {
            if (textModified || artworkModified) {
              if (fileRef.save()) {
                result = @{@"written": @YES};
              } else {
                result = @{@"written": @NO, @"reason": @"failed", @"message": @"TagLib save failed"};
              }
            } else {
              result = @{@"written": @NO, @"reason": @"no-changes"};
            }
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
