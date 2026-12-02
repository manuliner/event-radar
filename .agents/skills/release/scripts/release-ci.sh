#!/usr/bin/env bash
# Docker Hub publish + mockingbird deploy + health. Source from release-common.sh.

IMAGE_NAME="${IMAGE_NAME:-manulinger/event-radar}"
EVENT_RADAR_DEPLOY_HOST="${EVENT_RADAR_DEPLOY_HOST:-185.228.137.40}"
EVENT_RADAR_DEPLOY_USER="${EVENT_RADAR_DEPLOY_USER:-deploy}"
PROD_HEALTH_URL="${PROD_HEALTH_URL:-}"
SKIP_DEPLOY="${SKIP_DEPLOY:-0}"

docker_available() {
  command -v docker >/dev/null 2>&1
}

ssh_deploy_available() {
  [[ "$SKIP_DEPLOY" != "1" ]] && command -v ssh >/dev/null 2>&1
}

publish_docker_image() {
  local version="$1"
  local build_time
  build_time="$(date -u +"%Y-%m-%dT%H:%M:%SZ")"

  if ! docker_available; then
    log "⚠️  docker not found — skip image build/push" "$YELLOW"
    return 2
  fi

  log "🐳 Building ${IMAGE_NAME}:${version} ..." "$BLUE"
  docker build \
    -t "${IMAGE_NAME}:${version}" \
    -t "${IMAGE_NAME}:latest" \
    -t "${IMAGE_NAME}:prod-latest" \
    --build-arg "APP_VERSION=${version}" \
    --build-arg "BUILD_TIME=${build_time}" \
    "$ROOT"

  log "🚀 Pushing ${IMAGE_NAME}:${version} ..." "$BLUE"
  if ! docker push "${IMAGE_NAME}:${version}"; then
    log "❌ docker push failed (docker login / DOCKER_USERNAME?)" "$RED"
    return 1
  fi
  docker push "${IMAGE_NAME}:latest" || true
  docker push "${IMAGE_NAME}:prod-latest" || true
  log "✅ Image published" "$GREEN"
  return 0
}

restart_mockingbird_container() {
  local version="$1"
  local target="${EVENT_RADAR_DEPLOY_USER}@${EVENT_RADAR_DEPLOY_HOST}"

  if ! ssh_deploy_available; then
    log "⚠️  Skipping SSH deploy (ssh missing or SKIP_DEPLOY=1)" "$YELLOW"
    return 2
  fi

  log "🔁 Restarting event-radar on ${target} → ${version}" "$BLUE"
  if ! ssh -o BatchMode=yes -o StrictHostKeyChecking=accept-new "$target" \
    "sudo event-radar-restart-container prod ${version}"; then
    log "❌ SSH deploy failed (deploy key + sudo on mockingbird?)" "$RED"
    return 1
  fi
  log "✅ Container restarted" "$GREEN"
  return 0
}

verify_prod_health() {
  local expected_version="$1"
  local url="$PROD_HEALTH_URL"
  local response deployed_version

  if [[ -z "$url" ]]; then
    log "ℹ️  PROD_HEALTH_URL unset — skip health version check" "$BLUE"
    log "   Set after nginx host is configured, e.g. https://events.example.de/api/health" "$BLUE"
    return 0
  fi

  if ! response="$(curl -sf --retry 5 --retry-delay 3 "$url" 2>/dev/null)"; then
    log "❌ Could not reach ${url}" "$RED"
    return 1
  fi

  deployed_version="$(echo "$response" | node -e "
    let d=''; process.stdin.on('data',c=>d+=c);
    process.stdin.on('end',()=>{
      try { console.log(JSON.parse(d).version || ''); }
      catch { process.exit(1); }
    });
  " 2>/dev/null || echo "")"

  if [[ -z "$deployed_version" ]]; then
    log "❌ Could not parse version from health response: ${response}" "$RED"
    return 1
  fi

  if [[ "$deployed_version" == "$expected_version" ]]; then
    log "✅ Production health: version ${deployed_version}" "$GREEN"
    return 0
  fi

  log "❌ Production version mismatch: expected ${expected_version}, got ${deployed_version}" "$RED"
  echo "$response"
  return 1
}

wait_for_prod_release() {
  local version="$1"
  local publish_rc=0
  local deploy_rc=0

  publish_docker_image "$version" || publish_rc=$?
  if [[ "$publish_rc" == 1 ]]; then
    return 1
  fi
  if [[ "$publish_rc" == 2 ]]; then
    log "Manual publish:" "$YELLOW"
    log "  docker build -t ${IMAGE_NAME}:${version} --build-arg APP_VERSION=${version} ." "$YELLOW"
    log "  docker push ${IMAGE_NAME}:${version}" "$YELLOW"
    log "  ssh ${EVENT_RADAR_DEPLOY_USER}@${EVENT_RADAR_DEPLOY_HOST} 'sudo event-radar-restart-container prod ${version}'" "$YELLOW"
    return 0
  fi

  restart_mockingbird_container "$version" || deploy_rc=$?
  if [[ "$deploy_rc" == 1 ]]; then
    return 1
  fi
  if [[ "$deploy_rc" == 2 ]]; then
    log "Manual deploy:" "$YELLOW"
    log "  ssh ${EVENT_RADAR_DEPLOY_USER}@${EVENT_RADAR_DEPLOY_HOST} 'sudo event-radar-restart-container prod ${version}'" "$YELLOW"
  fi

  verify_prod_health "$version"
}
