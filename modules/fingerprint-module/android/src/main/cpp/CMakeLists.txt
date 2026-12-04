cmake_minimum_required(VERSION 3.22.1)

project(chromaprint_jni C CXX)

set(CMAKE_CXX_STANDARD 14)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_POSITION_INDEPENDENT_CODE ON)

set(CHROMAPRINT_ROOT "${CMAKE_CURRENT_SOURCE_DIR}/../../../../vendor/chromaprint")

# Build the vendored Chromaprint target with its portable, vendored FFT and
# resampler. Avoid accidentally linking host-installed FFmpeg libraries while
# cross-compiling for Android.
set(FFT_LIB "kissfft" CACHE STRING "" FORCE)
set(KISSFFT_ROOT "${CHROMAPRINT_ROOT}/src/3rdparty/kissfft" CACHE PATH "" FORCE)
set(KISSFFT_SOURCE_DIR "${KISSFFT_ROOT}" CACHE PATH "" FORCE)
set(AUDIO_PROCESSOR_LIB "none" CACHE STRING "" FORCE)
set(USE_INTERNAL_AVRESAMPLE ON CACHE BOOL "" FORCE)
set(BUILD_TESTS OFF CACHE BOOL "" FORCE)
set(BUILD_TOOLS OFF CACHE BOOL "" FORCE)
set(BUILD_SHARED_LIBS OFF CACHE BOOL "" FORCE)

add_subdirectory(
  "${CHROMAPRINT_ROOT}"
  "${CMAKE_CURRENT_BINARY_DIR}/chromaprint"
  EXCLUDE_FROM_ALL
)

add_library(chromaprint_jni SHARED chromaprint_jni.cpp)

target_include_directories(chromaprint_jni PRIVATE
  "${CHROMAPRINT_ROOT}/src"
)

target_link_libraries(chromaprint_jni PRIVATE chromaprint m)
