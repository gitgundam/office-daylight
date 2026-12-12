#!/bin/sh
set -eu
mkdir -p study
EMBREE=${EMBREE:-$(find .venv -name 'libembree4*.dylib' | head -1)}
test -n "$EMBREE" || { echo "Set EMBREE to the full path of the Embree 4 dynamic library"; exit 1; }
c++ -std=c++17 -O3 -ffast-math tools/bake.cpp -o study/bake
node tools/export.js
study/bake "$EMBREE" "${1:-768}" study/office.bin study/daylight.bin
mv study/daylight.bin public/daylight.bin
