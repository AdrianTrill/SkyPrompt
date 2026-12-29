#!/bin/sh
# Builds the C++ core as WebAssembly for the page. Installs the Emscripten SDK on first use, into
# its own folder, unless emcc is already on the PATH.
set -e
VERSION=7.0.5
cd "$(dirname "$0")/.."
if ! command -v emcc >/dev/null 2>&1; then
  SDK="${EMSDK:-$HOME/.cache/skyprompt/emsdk}"
  if [ ! -d "$SDK/upstream" ]; then
    git clone --quiet --depth 1 --branch "$VERSION" https://github.com/emscripten-core/emsdk.git "$SDK"
    "$SDK/emsdk" install "$VERSION"
    "$SDK/emsdk" activate "$VERSION"
  fi
  PATH="$SDK/upstream/emscripten:$PATH"  # its own emsdk_env.sh only works in bash and zsh
fi
emcmake cmake -S core -B build/wasm -DCMAKE_BUILD_TYPE=Release >/dev/null
cmake --build build/wasm --parallel
