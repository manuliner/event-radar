#!/usr/bin/env bash
# Shared release quality gates. Source from release-common.sh.

has_npm_script() {
  local app_root="$1"
  local script_name="$2"
  node -e "
    const p = require('${app_root}/package.json');
    process.exit(p?.scripts && Object.prototype.hasOwnProperty.call(p.scripts, '${script_name}') ? 0 : 1);
  " >/dev/null 2>&1
}

assert_npm_lockfile() {
  local root="$1"
  if [[ ! -f "$root/package-lock.json" ]]; then
    log "❌ package-lock.json missing" "$RED"
    exit 1
  fi
  log "✅ package-lock.json present" "$GREEN"
  echo ""
}

run_release_test_suite() {
  local root="$1"

  if [[ ! -f "$root/package.json" ]]; then
    log "❌ Could not find package.json at: $root/package.json" "$RED"
    exit 1
  fi

  assert_npm_lockfile "$root"

  if has_npm_script "$root" "check"; then
    log "🧪 Running release gate: check" "$BLUE"
    (cd "$root" && npm run check)
    log "✅ check passed" "$GREEN"
    echo ""
    return 0
  fi

  if has_npm_script "$root" "test"; then
    log "🧪 Running release gate: test" "$BLUE"
    (cd "$root" && npm test)
    log "✅ Tests passed" "$GREEN"
    echo ""
  fi
}
