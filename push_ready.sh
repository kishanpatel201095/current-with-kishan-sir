#!/bin/sh
# sh push_ready.sh OUT_DIR REPO_CLONE – package ને branch video-ready પર (ફક્ત છેલ્લું જ રહે)
set -e
T=$(mktemp -d); cp "$1"/*.bin "$1"/ready.json "$T"/
URL=$(git -C "$2" remote get-url origin)
cd "$T"; git init -q -b video-ready; git add -A
git -c user.name="Kishan Patel" -c user.email="kishanpatel201095@users.noreply.github.com" commit -q -m "[CF-Pages-Skip] [skip ci] video package"
git push -q --force "$URL" video-ready:video-ready
echo PUSHED $(git rev-parse --short HEAD)
