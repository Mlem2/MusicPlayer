#include <jni.h>
#include <optional>
#include <string>
#include "fileref.h"
#include "tag.h"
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

} // namespace

extern "C" JNIEXPORT jstring JNICALL Java_expo_modules_metadatamodule_TagLibNative_nativeWriteMetadata(
    JNIEnv *env, jobject /*thiz*/, jbyteArray pathUtf8, jbyteArray titleUtf8,
    jbyteArray artistUtf8, jbyteArray albumUtf8) {
  try {
    auto path = JByteArrayToString(env, pathUtf8);
    if (!path || path->empty()) {
      return ToJString(env, "ERROR:invalid path");
    }
    auto title = JByteArrayToString(env, titleUtf8);
    auto artist = JByteArrayToString(env, artistUtf8);
    auto album = JByteArrayToString(env, albumUtf8);

    bool saved = false;
    {
      TagLib::FileRef fileRef(path->c_str());
      if (fileRef.isNull() || !fileRef.tag()) {
        return ToJString(env, "UNSUPPORTED");
      }
      TagLib::Tag *tag = fileRef.tag();
      if (title && !title->empty()) {
        tag->setTitle(TagLib::String(*title, TagLib::String::UTF8));
      }
      if (artist && !artist->empty()) {
        tag->setArtist(TagLib::String(*artist, TagLib::String::UTF8));
      }
      if (album && !album->empty()) {
        tag->setAlbum(TagLib::String(*album, TagLib::String::UTF8));
      }
      saved = fileRef.save();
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
