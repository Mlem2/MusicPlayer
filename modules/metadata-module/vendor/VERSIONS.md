# Vendored Dependencies — metadata-module

## TagLib

- Version: v2.3.2 (tag `v2.3.2`)
- Source URL: https://github.com/taglib/taglib/releases/download/v2.3.2/taglib-2.3.2.tar.gz
- Tarball SHA-256: `3ca2d8afaa7f1cf7f6ed10e511ebc368bfacd6dcaa3dbfa690b89e502e8963dc`
- Download date: 2026-12-24
- Location: `vendor/taglib/`
- Licenses: `vendor/taglib/COPYING.LGPL` (LGPL), `vendor/taglib/COPYING.MPL` (MPL)
- Pruning (2026-12-24): removed `tests/`, `examples/`, `bindings/`, `doc/`, `.github/`, and `3rdparty/utfcpp/{bench,tests}/` to reduce size. All library sources, CMake files, `cmake/`, `config.h.cmake`, `taglib/taglib_config.h.cmake`, and license files are unmodified upstream. Builds on iOS/Android/host must pass with this pruned tree; restore pruned files from the tarball above if a build references them.

## utfcpp (bundled with TagLib 2.3.2)

- Version: 4.2.0 (per `3rdparty/utfcpp/CMakeLists.txt` in the 2.3.2 tarball)
- Location: `vendor/taglib/3rdparty/utfcpp/` (bundled copy — no separate `vendor/utf8cpp/`)
- License: `vendor/taglib/3rdparty/utfcpp/LICENSE`
- Headers used: `vendor/taglib/3rdparty/utfcpp/source/`
