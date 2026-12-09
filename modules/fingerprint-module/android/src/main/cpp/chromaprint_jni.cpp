#include <jni.h>

#include <cstdint>

#include "chromaprint.h"

namespace {

// Kotlin holds the native pointer as a `Long`. These helpers convert between
// that opaque handle and Chromaprint's context pointer without exposing the
// C++ type across JNI.
ChromaprintContext *toContext(jlong handle) {
  return reinterpret_cast<ChromaprintContext *>(handle);
}

} // namespace

// JNI entry points for `object ChromaprintNative` in FingerprintModule.kt.
// The method names must match Java_expo_modules_fingerprintmodule_
// ChromaprintNative_<name>. Decoding and buffer management live in Kotlin;
// these functions only forward to the Chromaprint C API.
extern "C" {

// Allocates a context with the default (AcoustID-compatible) algorithm.
// Returns 0 on failure, which Kotlin treats as an error.
JNIEXPORT jlong JNICALL
Java_expo_modules_fingerprintmodule_ChromaprintNative_nativeNew(JNIEnv *,
                                                                jobject) {
  auto *ctx = chromaprint_new(CHROMAPRINT_ALGORITHM_DEFAULT);
  return reinterpret_cast<jlong>(ctx);
}

// Prepares the context for PCM with the given sample rate and channel count.
// Chromaprint downmixes multichannel input internally, so the caller can pass
// the decoder's native channel count.
JNIEXPORT jboolean JNICALL
Java_expo_modules_fingerprintmodule_ChromaprintNative_nativeStart(
    JNIEnv *, jobject, jlong handle, jint sampleRate, jint channels) {
  auto *ctx = toContext(handle);
  if (ctx == nullptr) {
    return JNI_FALSE;
  }
  return chromaprint_start(ctx, sampleRate, channels) ? JNI_TRUE : JNI_FALSE;
}

// Feeds `size` interleaved int16 samples. Invalid lengths are rejected. The
// array is read through JNI and released without copying data back.
JNIEXPORT jboolean JNICALL
Java_expo_modules_fingerprintmodule_ChromaprintNative_nativeFeed(
    JNIEnv *env, jobject, jlong handle, jshortArray samples, jint size) {
  auto *ctx = toContext(handle);
  if (ctx == nullptr || samples == nullptr) {
    return JNI_FALSE;
  }

  jsize length = env->GetArrayLength(samples);
  if (size < 0 || size > length) {
    return JNI_FALSE;
  }

  jshort *data = env->GetShortArrayElements(samples, nullptr);
  if (data == nullptr) {
    return JNI_FALSE;
  }

  bool ok = chromaprint_feed(ctx, reinterpret_cast<const int16_t *>(data),
                             static_cast<int>(size)) != 0;

  // JNI_ABORT: we only read the array, so there is nothing to copy back.
  env->ReleaseShortArrayElements(samples, data, JNI_ABORT);
  return ok ? JNI_TRUE : JNI_FALSE;
}

// Flushes buffered samples so the fingerprint/hash become available.
JNIEXPORT jboolean JNICALL
Java_expo_modules_fingerprintmodule_ChromaprintNative_nativeFinish(
    JNIEnv *, jobject, jlong handle) {
  auto *ctx = toContext(handle);
  if (ctx == nullptr) {
    return JNI_FALSE;
  }
  return chromaprint_finish(ctx) ? JNI_TRUE : JNI_FALSE;
}

// Returns the compressed fingerprint. The C string is copied into a Java string
// and then freed with Chromaprint's deallocator. Returns null on failure.
JNIEXPORT jstring JNICALL
Java_expo_modules_fingerprintmodule_ChromaprintNative_nativeGetFingerprint(
    JNIEnv *env, jobject, jlong handle) {
  auto *ctx = toContext(handle);
  if (ctx == nullptr) {
    return nullptr;
  }

  char *fingerprint = nullptr;
  if (!chromaprint_get_fingerprint(ctx, &fingerprint) ||
      fingerprint == nullptr) {
    return nullptr;
  }

  jstring result = env->NewStringUTF(fingerprint);
  chromaprint_dealloc(fingerprint);
  return result;
}

// Returns the unsigned 32-bit fingerprint hash widened to a positive jlong.
// -1 is reserved as the failure sentinel, so a valid zero hash is preserved.
JNIEXPORT jlong JNICALL
Java_expo_modules_fingerprintmodule_ChromaprintNative_nativeGetHash(
    JNIEnv *, jobject, jlong handle) {
  auto *ctx = toContext(handle);
  if (ctx == nullptr) {
    return -1;
  }

  uint32_t hash = 0;
  if (!chromaprint_get_fingerprint_hash(ctx, &hash)) {
    return -1;
  }
  return static_cast<jlong>(hash);
}

// Releases the Chromaprint context. `nativeFree` is idempotent by contract on
// the Kotlin side: callers use a guard so it is not called twice, but a null
// handle is also a no-op here.
JNIEXPORT void JNICALL
Java_expo_modules_fingerprintmodule_ChromaprintNative_nativeFree(JNIEnv *,
                                                                 jobject,
                                                                 jlong handle) {
  auto *ctx = toContext(handle);
  if (ctx != nullptr) {
    chromaprint_free(ctx);
  }
}

} // extern "C"
