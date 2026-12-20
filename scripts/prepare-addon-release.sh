#!/usr/bin/env bash
# semantic-release prepare step. Runs from @semantic-release/exec, which is
# listed before @semantic-release/git in .releaserc.json.
#
# semantic-release runs prepare plugins in order and stops at the first
# rejection (pipeline settleAll defaults to false). This script exits
# non-zero when the image push fails, so the git plugin never commits or
# pushes the version bump, and the core never creates the release tag.
set -euo pipefail

version="${1:?version required}"
# A fork whose upstream tags were never copied must not release a lower version.
node - "$version" <<'NODE'
const fs = require('node:fs');
const manifest = fs.readFileSync('beacon/config.yaml', 'utf8');
const current = manifest.match(/^version:\s*["']?(\d+\.\d+\.\d+)["']?\s*$/m)?.[1];
const next = process.argv[2];
const valid = v => /^\d+\.\d+\.\d+$/.test(v || '');
const cmp = (a,b) => a.split('.').map(Number).reduce((r,n,i) => r || n - Number(b.split('.')[i]), 0);
if (!valid(current) || !valid(next) || cmp(next,current) <= 0) {
  console.error('Refusing non-increasing or invalid Beacon add-on version: '+current+' -> '+next);
  process.exit(1);
}
NODE


sed -i "s/^version:.*/version: \"${version}\"/" beacon/config.yaml
cp CHANGELOG.md beacon/CHANGELOG.md

# Returning from this script is what allows the version bump onto main.
bash scripts/publish-addon-image.sh "$version"
