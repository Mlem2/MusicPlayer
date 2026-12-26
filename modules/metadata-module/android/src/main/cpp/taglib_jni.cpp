#include <jni.h>
#include <fstream>
#include <optional>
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

std::optional<std::string> JByteArrayToString(JNIEnv *env, jbyteArray arr) {
  if (arr == nullptr) {
    return std::nullopt;
  }
  jsize len = env->GetArrayLength(arr);
  std::string result;
  result.resize(static_cast<size_t>(len));
  if (len > 0) {
    env->GetByteArrayRegion(arr, 0, len, reinterpret_cast<jbyte *>(result.data()));
    if (env->ExceptionCheck()) {
      env->ExceptionClear();
      return std::nullopt;
    }
  }
  return result;
}

std::string SanitizeAscii(const std::string &input) {
  std::string out;
  out.reserve(input.size());
  for (unsigned char c : input) {
    out.push_back(c >= 0x20 && c < 0x7f ? static_cast<char>(c) : '?');
  }
  return out;
}

jstring ToJString(JNIEnv *env, const std::string &s) {
  return env->NewStringUTF(s.c_str());
}

constexpr std::size_t kMaxArtworkBytes = 5 * 1024 * 1024;

struct ArtworkReadResult {
  bool ok = false;
  std::string error;
  std::string mimeType;
  std::vector<unsigned char> bytes;
};

// Mirrors ReadArtworkFile in ios/TagLibBridge.mm.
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

extern "C" JNIEXPORT jstring JNICALL Java_expo_modules_metadatamodule_TagLibNative_nativeWriteMetadata(
    JNIEnv *env, jobject /*thiz*/, jbyteArray pathUtf8, jbyteArray titleUtf8,
    jbyteArray artistUtf8, jbyteArray albumUtf8, jbyteArray artworkPathUtf8) {
  try {
    auto path = JByteArrayToString(env, pathUtf8);
    if (!path || path->empty()) {
      return ToJString(env, "ERROR:invalid path");
    }
    auto title = JByteArrayToString(env, titleUtf8);
    auto artist = JByteArrayToString(env, artistUtf8);
    auto album = JByteArrayToString(env, albumUtf8);
    auto artworkPath = JByteArrayToString(env, artworkPathUtf8);

    bool saved = false;
    std::string resultStr;
    {
      TagLib::FileRef fileRef(path->c_str());
      if (fileRef.isNull() || !fileRef.tag()) {
        resultStr = "UNSUPPORTED";
      } else {
        TagLib::Tag *tag = fileRef.tag();
        bool textModified = false;
        if (title && !title->empty()) {
          tag->setTitle(TagLib::String(*title, TagLib::String::UTF8));
          textModified = true;
        }
        if (artist && !artist->empty()) {
          tag->setArtist(TagLib::String(*artist, TagLib::String::UTF8));
          textModified = true;
        }
        if (album && !album->empty()) {
          tag->setAlbum(TagLib::String(*album, TagLib::String::UTF8));
          textModified = true;
        }
        bool artworkModified = false;
        if (artworkPath && !artworkPath->empty()) {
          auto *mpegFile =
              dynamic_cast<TagLib::MPEG::File *>(fileRef.file());
          if (mpegFile == nullptr) {
            if (!textModified) {
              resultStr = "UNSUPPORTED";
            }
          } else {
            TagLib::ID3v2::Tag *id3v2 = mpegFile->ID3v2Tag(true);
            if (id3v2 == nullptr) {
              if (!textModified) {
                resultStr = "UNSUPPORTED";
              }
            } else if (!id3v2->frameList("APIC").isEmpty()) {
              if (!textModified) {
                resultStr = "NO_CHANGES";
              }
            } else {
              ArtworkReadResult art = ReadArtworkFile(*artworkPath);
              if (!art.ok) {
                resultStr = "ERROR:" + art.error;
              } else {
                TagLib::ByteVector picture(
                    reinterpret_cast<const char *>(art.bytes.data()),
                    static_cast<unsigned int>(art.bytes.size()));
                auto *frame = new TagLib::ID3v2::AttachedPictureFrame();
                frame->setTextEncoding(TagLib::String::Latin1);
                frame->setMimeType(
                    TagLib::String(art.mimeType, TagLib::String::UTF8));
                frame->setType(
                    TagLib::ID3v2::AttachedPictureFrame::FrontCover);
                frame->setDescription(TagLib::String());
                frame->setPicture(picture);
                id3v2->addFrame(frame);
                artworkModified = true;
              }
            }
          }
        }
        if (resultStr.empty()) {
          if (textModified || artworkModified) {
            saved = fileRef.save();
          } else {
            resultStr = "NO_CHANGES";
          }
        }
      }
    }
    if (!resultStr.empty()) {
      return ToJString(env, resultStr);
    }
    if (!saved) {
      return ToJString(env, "ERROR:TagLib save failed");
    }
    return ToJString(env, "OK");
  } catch (const std::exception &e) {
    const char *w = e.what();
    std::string sanitized = w != nullptr ? SanitizeAscii(w) : std::string();
    if (sanitized.empty()) {
      return ToJString(env, "ERROR:TagLib save failed");
    }
    return ToJString(env, "ERROR:" + sanitized);
  } catch (...) {
    return ToJString(env, "ERROR:TagLib save failed");
  }
}
