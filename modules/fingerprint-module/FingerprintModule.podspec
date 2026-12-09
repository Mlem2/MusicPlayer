Pod::Spec.new do |s|
  s.name           = 'FingerprintModule'
  s.version        = '1.0.0'
  s.summary        = 'Audio fingerprinting module using Chromaprint'
  s.description    = 'Expo module wrapping Chromaprint for ios'
  s.author         = ''
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = {
    :ios => '16.4',
    :tvos => '16.4'
  }
  s.source         = { git: '' }
  s.static_framework = true



  s.dependency 'ExpoModulesCore'
  s.frameworks = 'Accelerate', 'AVFoundation', 'CoreMedia'
  s.library = 'c++'

  s.source_files = [
    'ios/*.{h,m,mm,swift}',
    'vendor/chromaprint/src/*.{h,cpp}',
    'vendor/chromaprint/src/audio/audio_slicer.h',
    'vendor/chromaprint/src/avresample/*.{h,c}',
    'vendor/chromaprint/src/utils/*.{h,cpp}',
  ]

  s.exclude_files = [
    'vendor/chromaprint/src/**/*_test.cpp',
    'vendor/chromaprint/src/fft_lib_{avfft,avtx,fftw3,kissfft}.{h,cpp}',
  ]

  s.public_header_files = 'ios/ChromaprintBridge.h'
  s.private_header_files = [
    'vendor/chromaprint/src/*.h',
    'vendor/chromaprint/src/audio/audio_slicer.h',
    'vendor/chromaprint/src/avresample/*.h',
    'vendor/chromaprint/src/utils/*.h',
  ]

  # Swift/Objective-C compatibility
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'CLANG_CXX_LANGUAGE_STANDARD' => 'c++14',
    'CLANG_CXX_LIBRARY' => 'libc++',
    'HEADER_SEARCH_PATHS' => '$(inherited) "$(PODS_TARGET_SRCROOT)/vendor/chromaprint/src"',
    'GCC_PREPROCESSOR_DEFINITIONS' => '$(inherited) HAVE_ROUND=1 HAVE_LRINTF=1 USE_VDSP=1 USE_INTERNAL_AVRESAMPLE=1 CHROMAPRINT_NODLL=1',
  }

end
