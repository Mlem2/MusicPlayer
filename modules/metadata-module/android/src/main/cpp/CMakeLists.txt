cmake_minimum_required(VERSION 3.22.1)

project(taglib_jni CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_POSITION_INDEPENDENT_CODE ON)

set(TAGLIB_ROOT "${CMAKE_CURRENT_SOURCE_DIR}/../../../../vendor/taglib")

set(BUILD_SHARED_LIBS OFF CACHE BOOL "" FORCE)
set(BUILD_TESTING OFF CACHE BOOL "" FORCE)
set(BUILD_EXAMPLES OFF CACHE BOOL "" FORCE)
set(BUILD_BINDINGS OFF CACHE BOOL "" FORCE)
set(WITH_ZLIB ON CACHE BOOL "" FORCE)
set(WITH_MP4 ON CACHE BOOL "" FORCE)
set(WITH_RIFF ON CACHE BOOL "" FORCE)
set(WITH_APE OFF CACHE BOOL "" FORCE)
set(WITH_ASF OFF CACHE BOOL "" FORCE)
set(WITH_DSF OFF CACHE BOOL "" FORCE)
set(WITH_MATROSKA OFF CACHE BOOL "" FORCE)
set(WITH_MOD OFF CACHE BOOL "" FORCE)
set(WITH_SHORTEN OFF CACHE BOOL "" FORCE)
set(WITH_TRUEAUDIO OFF CACHE BOOL "" FORCE)
set(WITH_VORBIS OFF CACHE BOOL "" FORCE)

# Force offline bundled utfcpp: TagLib's find_package(utf8cpp QUIET) then
# find_path(...) will pick this up and never hit network/host headers.
set(utf8cpp_INCLUDE_DIR "${TAGLIB_ROOT}/3rdparty/utfcpp/source" CACHE PATH "" FORCE)

add_subdirectory("${TAGLIB_ROOT}" "${CMAKE_CURRENT_BINARY_DIR}/taglib" EXCLUDE_FROM_ALL)

add_library(taglib_jni SHARED taglib_jni.cpp)

target_include_directories(taglib_jni PRIVATE
  "${CMAKE_CURRENT_BINARY_DIR}/taglib"
  "${TAGLIB_ROOT}/taglib"
  "${TAGLIB_ROOT}/taglib/toolkit"
  "${TAGLIB_ROOT}/taglib/mpeg"
  "${TAGLIB_ROOT}/taglib/mpeg/id3v1"
  "${TAGLIB_ROOT}/taglib/mpeg/id3v2"
  "${TAGLIB_ROOT}/taglib/mpeg/id3v2/frames"
  "${TAGLIB_ROOT}/taglib/mp4"
  "${TAGLIB_ROOT}/taglib/riff"
  "${TAGLIB_ROOT}/taglib/riff/aiff"
  "${TAGLIB_ROOT}/taglib/riff/wav"
  "${TAGLIB_ROOT}/3rdparty/utfcpp/source"
)

target_link_libraries(taglib_jni PRIVATE tag z)
