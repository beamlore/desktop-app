#!/bin/sh
# Rebuilds everything. Needs Chrome and, on NODE_PATH: playwright-core three fontkit @resvg/resvg-js
set -e
cd "$(dirname "$0")"
node logos.cjs
node glass.cjs
node shot.cjs overview.html ../beamlore-brand-overview.png 1600 1200 2
node shot.cjs readme-hero.html ../../docs/hero.png 1600 800 1.5
node shot.cjs guide.html ../beamlore-brand-guide.pdf 794 1122
