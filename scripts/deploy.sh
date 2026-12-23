#!/bin/sh
# Deploys the current commit and stamps the footer with its time and hash.
set -eu
cd "$(dirname "$0")/.."
if [ -n "$(git status --porcelain)" ]; then
  echo "Commit your changes first, so the footer links to what is really live." >&2; exit 1
fi
git fetch --quiet origin
if [ -z "$(git branch -r --contains HEAD)" ]; then
  echo "Push this commit first, or its link in the footer won't work." >&2; exit 1
fi
exec fly deploy --ha=false --remote-only \
  --build-arg COMMIT="$(git rev-parse HEAD)" \
  --build-arg DEPLOYED_AT="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
