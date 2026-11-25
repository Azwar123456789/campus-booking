#!/usr/bin/env bash
# check-env.sh – read-only inventory of the development tools on this Mac.
# Changes nothing. Prints versions only (no secrets, no key contents).
# Usage: bash scripts/check-env.sh

v() { # name, command...
  local name="$1"; shift
  if command -v "$1" >/dev/null 2>&1; then
    printf '%-22s %s\n' "$name" "$("$@" 2>&1 | head -n 1)"
  else
    printf '%-22s %s\n' "$name" "NOT INSTALLED"
  fi
}

echo "== System =="
printf '%-22s %s\n' "macOS" "$(sw_vers -productVersion 2>/dev/null)"
printf '%-22s %s\n' "Chip" "$(sysctl -n machdep.cpu.brand_string 2>/dev/null)"
printf '%-22s %s\n' "Free disk (/)" "$(df -h / | awk 'NR==2 {print $4}')"
printf '%-22s %s\n' "Shell" "$SHELL"

echo; echo "== Package/version managers =="
v "Homebrew" brew --version
v "nvm" bash -c '[ -s "$HOME/.nvm/nvm.sh" ] && . "$HOME/.nvm/nvm.sh" && nvm --version'
[ -s "$HOME/.nvm/nvm.sh" ] && printf '%-22s %s\n' "nvm (dir)" "found ~/.nvm"
v "fnm" fnm --version
v "volta" volta --version
v "asdf" asdf --version

echo; echo "== JavaScript =="
v "node" node --version
v "npm" npm --version
v "pnpm" pnpm --version
v "yarn" yarn --version
v "npx" npx --version
command -v npm >/dev/null && printf '%-22s %s\n' "npm global pkgs" "$(npm ls -g --depth=0 2>/dev/null | tail -n +2 | tr '\n' ' ')"

echo; echo "== Git / GitHub =="
v "git" git --version
printf '%-22s %s\n' "git user.name set" "$( [ -n "$(git config --global user.name)" ] && echo yes || echo no )"
printf '%-22s %s\n' "git default branch" "$(git config --global init.defaultBranch || echo '(not set)')"
v "gh (GitHub CLI)" gh --version
command -v gh >/dev/null && printf '%-22s %s\n' "gh auth" "$(gh auth status 2>&1 | grep -E 'Logged in|not logged' | head -n 1 | sed 's/^ *//')"
printf '%-22s %s\n' "SSH public keys" "$(ls ~/.ssh/*.pub 2>/dev/null | xargs -n1 basename 2>/dev/null | tr '\n' ' ' || echo none)"

echo; echo "== Containers =="
v "docker" docker --version
v "docker compose" docker compose version
printf '%-22s %s\n' "docker daemon" "$(docker info >/dev/null 2>&1 && echo running || echo 'not running')"
v "orbstack (orb)" orb version
[ -d "/Applications/Docker.app" ] && printf '%-22s %s\n' "Docker Desktop" "installed"
[ -d "/Applications/OrbStack.app" ] && printf '%-22s %s\n' "OrbStack.app" "installed"

echo; echo "== Databases =="
v "psql" psql --version
[ -d "/Applications/DataGrip.app" ] && printf '%-22s %s\n' "DataGrip" "installed" || printf '%-22s %s\n' "DataGrip" "not found in /Applications"
command -v docker >/dev/null && printf '%-22s %s\n' "running containers" "$(docker ps --format '{{.Names}}:{{.Ports}}' 2>/dev/null | tr '\n' ' ')"
printf '%-22s %s\n' "port 5432 in use" "$(lsof -nP -iTCP:5432 -sTCP:LISTEN >/dev/null 2>&1 && echo YES || echo no)"

echo; echo "== Editors / AI =="
v "VS Code (code)" code --version
v "Claude Code" claude --version

echo; echo "== Mobile / iOS =="
v "xcode-select" xcode-select -p
v "xcodebuild" xcodebuild -version
[ -d "/Applications/Xcode.app" ] && printf '%-22s %s\n' "Xcode.app" "installed" || printf '%-22s %s\n' "Xcode.app" "not installed"
v "watchman" watchman --version
v "eas-cli" eas --version
v "cocoapods" pod --version

echo; echo "Done. Nothing was changed."
