#!/usr/bin/env bash
#
# Production Release Script
#
# - Requires clean git, master/main branch
# - Bumps version (patch/minor/major)
# - Converts change_notes.md → docs/release-notes/RELEASE_NOTES_v*.md
# - Creates tag v*.*.* and pushes
# - Optionally pins infrastructure + publishes Docker + restarts mockingbird
#
# Usage:
#   bash .agents/skills/release/scripts/release-prod.sh patch
#   bash .agents/skills/release/scripts/release-prod.sh minor
#   bash .agents/skills/release/scripts/release-prod.sh major
#

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/release-common.sh"

init_release_env
CHANGE_NOTES="$ROOT/change_notes.md"
RELEASE_NOTES_DIR="$ROOT/docs/release-notes"

prompt_version_type() {
  local current="$1"
  local patch_ver minor_ver major_ver
  patch_ver=$(bump_version patch "$current")
  minor_ver=$(bump_version minor "$current")
  major_ver=$(bump_version major "$current")
  echo "" >&2
  log "Current version $current is already tagged." "$YELLOW"
  log "Choose version bump:" "$BLUE"
  echo "  1) patch  → $current → $patch_ver"
  echo "  2) minor  → $current → $minor_ver"
  echo "  3) major  → $current → $major_ver"
  echo ""
  read -r -p "Enter choice (1-3 or patch/minor/major): " answer
  answer=$(echo "$answer" | tr '[:upper:]' '[:lower:]' | tr -d ' ')
  case "$answer" in
    1|patch) echo "patch" ;;
    2|minor) echo "minor" ;;
    3|major) echo "major" ;;
    *) log "❌ Invalid choice." "$RED"; exit 1 ;;
  esac
}

extract_change_notes_content() {
  awk '
    /^# Change Notes/ { in_section=1; next }
    in_section && /^---/ { exit }
    in_section && /^[[:space:]]*<!--/ { next }
    in_section { print }
  ' "$CHANGE_NOTES"
}

create_change_notes_template() {
  cat << 'TEMPLATE'
# Change Notes

<!-- Collect changes here during development -->
<!-- This file will be converted to RELEASE_NOTES_v*.md during production release -->

## 🎉 What's New

<!-- Add new features here -->

## 🐛 Bug Fixes

<!-- Add bug fixes here -->

## 🔧 Improvements

<!-- Add improvements here -->

## 📚 Documentation

<!-- Add documentation changes here -->

## ⚠️ Breaking Changes

<!-- Add breaking changes here (if any) -->

---
*This file is automatically converted to release notes during production release.*
TEMPLATE
}

has_change_content() {
  grep -v '^[[:space:]]*#' "$CHANGE_NOTES" 2>/dev/null | \
  grep -v '^[[:space:]]*<!--' | \
  grep -v '^[[:space:]]*---' | \
  grep -v '^[[:space:]]*\*' | \
  grep -q '[^[:space:]]' && return 0 || return 1
}

show_help() {
  echo ""
  log "Production Release Script" "$BLUE"
  echo ""
  log "Usage:" "$GREEN"
  echo "  bash .agents/skills/release/scripts/release-prod.sh patch"
  echo "  bash .agents/skills/release/scripts/release-prod.sh minor"
  echo "  bash .agents/skills/release/scripts/release-prod.sh major"
  echo ""
  log "Requirements: master/main, clean git, change_notes.md with content" "$GREEN"
  echo ""
}

if [[ "${1:-}" == "--help" || "${1:-}" == "-h" || "${1:-}" == "help" ]]; then
  show_help
  exit 0
fi

VERSION_TYPE="${1:-}"

log "🔍 Checking git status..."
assert_clean_git true
echo ""

assert_branch "master main"
BRANCH=$(git branch --show-current)
log "📍 Current branch: $BRANCH"
echo ""

CURRENT_VERSION=$(get_version)
log "📦 Current version: $CURRENT_VERSION"

run_release_test_suite "$ROOT"

log "🔍 Checking if current version is already tagged..."
if tag_exists_on_origin "$CURRENT_VERSION"; then
  log "ℹ️  Tag v$CURRENT_VERSION exists on origin" "$YELLOW"
  if [[ -z "$VERSION_TYPE" || ( "$VERSION_TYPE" != "patch" && "$VERSION_TYPE" != "minor" && "$VERSION_TYPE" != "major" ) ]]; then
    VERSION_TYPE=$(prompt_version_type "$CURRENT_VERSION")
  fi
else
  log "ℹ️  No tag for v$CURRENT_VERSION on origin" "$BLUE"
  if [[ -z "$VERSION_TYPE" || ( "$VERSION_TYPE" != "patch" && "$VERSION_TYPE" != "minor" && "$VERSION_TYPE" != "major" ) ]]; then
    log "❌ Usage: bash release-prod.sh <patch|minor|major>" "$RED"
    exit 1
  fi
fi

NEW_VERSION=$(bump_version "$VERSION_TYPE" "$CURRENT_VERSION")
log "🚀 Starting production release ($VERSION_TYPE)..."
log "📦 New version: $NEW_VERSION"
echo ""

if [[ ! -f "$CHANGE_NOTES" ]]; then
  log "⚠️  change_notes.md not found. Creating template..." "$YELLOW"
  create_change_notes_template > "$CHANGE_NOTES"
  log "✅ Created $CHANGE_NOTES. Add content and run again." "$GREEN"
  exit 1
fi

if ! has_change_content; then
  log "⚠️  change_notes.md is empty or only template" "$YELLOW"
  log "Please add changes before production release." "$YELLOW"
  exit 1
fi

log "📝 Converting change notes to release notes..."
mkdir -p "$RELEASE_NOTES_DIR"
CONTENT=$(extract_change_notes_content)
RELEASE_DATE=$(date +%Y-%m-%d)
RELEASE_NOTES_FILE="$RELEASE_NOTES_DIR/RELEASE_NOTES_v${NEW_VERSION}.md"

cat > "$RELEASE_NOTES_FILE" << EOF
# Release Notes - v${NEW_VERSION}

${CONTENT:-<!-- No changes documented yet -->}

---

**Release Date**: ${RELEASE_DATE}
**Version**: ${NEW_VERSION}
EOF

log "✅ Created $RELEASE_NOTES_FILE" "$GREEN"

log "📝 Creating new change notes template..."
create_change_notes_template > "$CHANGE_NOTES"
log "✅ Reset $CHANGE_NOTES" "$GREEN"

log "📦 Bumping version in package.json..."
(cd "$APP_ROOT" && npm version "$VERSION_TYPE" --no-git-tag-version >/dev/null)
log "✅ Version bumped: $CURRENT_VERSION → $NEW_VERSION" "$GREEN"

# Keep public/version.json in sync for /api/health
BUILD_TIME=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
mkdir -p "$ROOT/public"
node -e "const fs=require('fs'); fs.writeFileSync('public/version.json', JSON.stringify({version:'${NEW_VERSION}',buildTime:'${BUILD_TIME}'},null,2)+'\n')"

log "📦 Adding files..."
git add package.json package-lock.json "$RELEASE_NOTES_FILE" "$CHANGE_NOTES" public/version.json

log "💾 Creating commit..."
git commit -m "Release v${NEW_VERSION}"
log "✅ Commit created" "$GREEN"

log "🚀 Pushing changes..."
git push

TAG_NAME="v${NEW_VERSION}"
create_and_push_tag "$TAG_NAME"

try_update_infra_event_radar_pin prod "$NEW_VERSION"
echo ""

if ! wait_for_prod_release "$NEW_VERSION"; then
  echo ""
  log "Release tag pushed but deploy did not verify." "$RED"
  log "Manual recovery:" "$YELLOW"
  log "  docker build -t ghcr.io/manuliner/event-radar:${NEW_VERSION} --build-arg APP_VERSION=${NEW_VERSION} ." "$YELLOW"
  log "  docker push ghcr.io/manuliner/event-radar:${NEW_VERSION}" "$YELLOW"
  log "  ssh ${EVENT_RADAR_DEPLOY_USER}@${EVENT_RADAR_DEPLOY_HOST} 'sudo event-radar-restart-container prod ${NEW_VERSION}'" "$YELLOW"
  exit 1
fi

echo ""
echo "============================================================"
log "🎉 Production release completed!" "$GREEN"
echo "============================================================"
log "📦 Version: $CURRENT_VERSION → $NEW_VERSION" "$BLUE"
log "🏷️  Tag: $TAG_NAME" "$BLUE"
log "🐳 Image: ghcr.io/manuliner/event-radar:${NEW_VERSION}" "$BLUE"
echo ""
