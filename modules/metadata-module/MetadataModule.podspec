Pod::Spec.new do |s|
  s.name           = 'MetadataModule'
  s.version        = '1.0.0'
  s.summary        = 'Audio metadata extraction and TagLib write-back module'
  s.description    = 'Expo module wrapping native metadata read and TagLib write-back for ios'
  s.author         = ''
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = {
    :ios => '16.4',
    :tvos => '16.4'
  }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.library = 'c++', 'z'

  s.source_files = [
    'ios/*.{h,m,mm,swift}',
    'vendor/taglib/taglib/*.{h,cpp}',
    'vendor/taglib/taglib/toolkit/*.{h,cpp}',
    'vendor/taglib/taglib/mpeg/*.{h,cpp}',
    'vendor/taglib/taglib/mpeg/id3v1/*.{h,cpp}',
    'vendor/taglib/taglib/mpeg/id3v2/*.{h,cpp}',
    'vendor/taglib/taglib/mpeg/id3v2/frames/*.{h,cpp}',
    'vendor/taglib/taglib/mp4/*.{h,cpp}',
    'vendor/taglib/taglib/riff/*.{h,cpp}',
    'vendor/taglib/taglib/riff/aiff/*.{h,cpp}',
    'vendor/taglib/taglib/riff/wav/*.{h,cpp}',
  ]

  s.exclude_files = [
    'vendor/taglib/taglib/taglib_config.h.cmake',
  ]

  s.public_header_files = 'ios/TagLibBridge.h'
  s.private_header_files = [
    'ios/config.h',
    'ios/taglib_config.h',
    'vendor/taglib/taglib/*.h',
    'vendor/taglib/taglib/toolkit/*.h',
    'vendor/taglib/taglib/mpeg/*.h',
    'vendor/taglib/taglib/mpeg/id3v1/*.h',
    'vendor/taglib/taglib/mpeg/id3v2/*.h',
    'vendor/taglib/taglib/mpeg/id3v2/frames/*.h',
    'vendor/taglib/taglib/mp4/*.h',
    'vendor/taglib/taglib/riff/*.h',
    'vendor/taglib/taglib/riff/aiff/*.h',
    'vendor/taglib/taglib/riff/wav/*.h',
  ]

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'CLANG_CXX_LANGUAGE_STANDARD' => 'c++17',
    'CLANG_CXX_LIBRARY' => 'libc++',
    'HEADER_SEARCH_PATHS' => '$(inherited) "$(PODS_TARGET_SRCROOT)/ios" "$(PODS_TARGET_SRCROOT)/vendor/taglib/taglib" "$(PODS_TARGET_SRCROOT)/vendor/taglib/taglib/toolkit" "$(PODS_TARGET_SRCROOT)/vendor/taglib/taglib/mpeg" "$(PODS_TARGET_SRCROOT)/vendor/taglib/taglib/mpeg/id3v1" "$(PODS_TARGET_SRCROOT)/vendor/taglib/taglib/mpeg/id3v2" "$(PODS_TARGET_SRCROOT)/vendor/taglib/taglib/mpeg/id3v2/frames" "$(PODS_TARGET_SRCROOT)/vendor/taglib/taglib/mp4" "$(PODS_TARGET_SRCROOT)/vendor/taglib/taglib/riff" "$(PODS_TARGET_SRCROOT)/vendor/taglib/taglib/riff/aiff" "$(PODS_TARGET_SRCROOT)/vendor/taglib/taglib/riff/wav" "$(PODS_TARGET_SRCROOT)/vendor/taglib/3rdparty/utfcpp/source"',
    'GCC_PREPROCESSOR_DEFINITIONS' => '$(inherited) TAGLIB_STATIC=1 HAVE_ZLIB=1 HAVE_CONFIG_H=1',
  }

end
