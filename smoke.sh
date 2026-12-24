#!/usr/bin/env bash
set -euo pipefail

container=$(docker run -d --rm -e PORT=8123 -p 127.0.0.1::8123 timegrapher-ci:local)
trap 'docker stop "$container" >/dev/null' EXIT
url="http://$(docker port "$container" 8123/tcp)"
curl --retry 5 --retry-all-errors --retry-delay 1 -fsS "$url/" >/dev/null
node smoke.mjs "$url"
