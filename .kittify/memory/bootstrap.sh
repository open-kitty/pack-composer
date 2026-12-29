#!/usr/bin/env bash
# Prepares a fresh Linux container for a mission: the Spec Kitty CLI and the web UI's dependencies.
set -euo pipefail
root="$(git rev-parse --show-toplevel)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

# The Spec Kitty release wheel from GitHub Releases (the release index may not be reachable).
wheel=spec_kitty_cli-4.0.0rc9-py3-none-any.whl
if ! spec-kitty --version 2>/dev/null | grep -q 4.0.0rc9; then
  curl -fsSL -o "$work/$wheel" "https://github.com/open-kitty/spec-kitty/releases/download/v4.0.0rc9/$wheel"
  echo "a5e040a7421602506275e40eac5cfb8fa767bd3bd1bc03aa49b83df84815f46f  $work/$wheel" | sha256sum -c -
  uv tool install "$work/$wheel"
fi

# @open-kitty/design 0.1.1 sits behind GitHub Packages. Packing its public tag gives the byte-identical
# archive, so npm finds it in its cache by the lockfile's integrity hash. The lockfile is not changed.
git clone -q --depth 1 -b v0.1.1 https://github.com/open-kitty/open-kitty-design "$work/design"
(cd "$work/design" && npm pack --ignore-scripts --pack-destination "$work" >/dev/null 2>&1)
want="$(node -p "require('$root/web-ui/package-lock.json').packages['node_modules/@open-kitty/design'].integrity")"
got="sha512-$(openssl dgst -sha512 -binary "$work/open-kitty-design-0.1.1.tgz" | base64 -w0)"
[ "$want" = "$got" ] || { echo "design package does not match the lockfile" >&2; exit 1; }
npm cache add "$work/open-kitty-design-0.1.1.tgz"
(cd "$root/web-ui" && npm ci --prefer-offline --no-audit --no-fund)

# Restores the generated agent skills, which are not committed.
(cd "$root" && spec-kitty init --ai claude --non-interactive --no-commit >/dev/null)
echo "ready: $(spec-kitty --version)"
