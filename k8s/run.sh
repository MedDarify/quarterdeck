#!/usr/bin/env bash
# Runs Quarterdeck in a Kubernetes cluster on this computer.
#
#   k8s/run.sh up                 make the cluster, build both images, start everything
#   k8s/run.sh update [name]      build again and roll out: backend, frontend, or both
#   k8s/run.sh status             deployments, services and pods
#   k8s/run.sh down               remove the cluster, with the database in it
#
# It needs Docker and kubectl. The cluster is made with kind, which is fetched into k8s/cluster/bin on the first run.
set -euo pipefail
cd "$(dirname "$0")/.."

NAME=quarterdeck
CONTEXT=kind-$NAME
KIND_VERSION=v0.33.0
BIN=k8s/cluster/bin/kind

say() { printf '\n\033[1m%s\033[0m\n' "$*"; }
k() { kubectl --context "$CONTEXT" -n "$NAME" "$@"; }

need() {
  for tool in docker kubectl curl openssl; do
    command -v "$tool" >/dev/null || { echo "$tool is missing. Install it and try again." >&2; exit 1; }
  done
  docker info >/dev/null 2>&1 || { echo "Docker does not answer. Start Docker Desktop and try again." >&2; exit 1; }
}

kind() {
  if [ ! -x "$BIN" ]; then
    say "Fetching kind $KIND_VERSION"
    local os arch file url
    os=$(uname | tr '[:upper:]' '[:lower:]')
    arch=$(uname -m | sed 's/x86_64/amd64/; s/aarch64/arm64/')
    file=kind-$os-$arch
    url=https://github.com/kubernetes-sigs/kind/releases/download/$KIND_VERSION/$file
    mkdir -p "$(dirname "$BIN")"
    curl -fsSL --retry 3 -o "$BIN.new" "$url"
    # The file must be the one its makers published.
    [ "$(curl -fsSL --retry 3 "$url.sha256sum" | cut -d' ' -f1)" = "$(openssl dgst -sha256 "$BIN.new" | awk '{print $NF}')" ] ||
      { rm -f "$BIN.new"; echo "The downloaded kind is damaged. Try again." >&2; exit 1; }
    chmod +x "$BIN.new"
    mv "$BIN.new" "$BIN"
  fi
  "$BIN" "$@"
}

there() { kind get clusters 2>/dev/null | grep -qx "$NAME"; }

build() {
  for part in "$@"; do
    say "Building the $part"
    docker build -t "$NAME-$part:dev" "$part"
  done
  for part in "$@"; do kind load docker-image "$NAME-$part:dev" --name "$NAME"; done
}

wait_for() {
  for part in "$@"; do k rollout status "deployment/$part" --timeout=240s; done
}

up() {
  need
  there || { say "Making the cluster"; kind create cluster --config k8s/cluster/kind.yaml --wait 120s; }
  # Now "kubectl get pods" shows the pods of Quarterdeck, without -n quarterdeck.
  kubectl config set-context "$CONTEXT" --namespace="$NAME" >/dev/null
  build backend frontend

  say "Starting everything"
  kubectl --context "$CONTEXT" apply -f k8s/namespace.yaml
  # The password is made once. The database keeps it on its disk, so it must not change later.
  k get secret secrets >/dev/null 2>&1 ||
    k create secret generic secrets --from-literal=DB_PASSWORD="$(openssl rand -hex 24)" --from-literal=DEMO_PASSWORD="${DEMO_PASSWORD:-quarterdeck-demo}"
  k apply -f k8s/config/settings.yaml -f k8s/config/headlamp.yaml -f k8s/storage -f k8s/service -f k8s/deployment
  k rollout restart deployment/backend deployment/frontend >/dev/null # the images have the same name as before
  wait_for database backend frontend
  wait_for headlamp || echo "Headlamp, the page that shows the cluster, is not up yet. The app does not need it." >&2
  status
  say "Quarterdeck: http://localhost:3600    The cluster: http://localhost:3610"
}

update() {
  need
  there || { echo "There is no cluster yet. Run k8s/run.sh up first." >&2; exit 1; }
  local parts=("$@")
  [ $# -gt 0 ] || parts=(backend frontend)
  for part in "${parts[@]}"; do [[ $part == backend || $part == frontend ]] || { echo "Use backend or frontend, not \"$part\"." >&2; exit 1; }; done
  build "${parts[@]}"
  for part in "${parts[@]}"; do
    k apply -f "k8s/service/$part.yaml" -f "k8s/deployment/$part.yaml"
    k rollout restart "deployment/$part"
  done
  wait_for "${parts[@]}"
}

status() { k get deployments,services,pods,pvc -o wide; }

case "${1:-}" in
  up) up ;;
  update) shift; update "$@" ;;
  status) status ;;
  down) need; kind delete cluster --name "$NAME" ;;
  *) sed -n '2,9p' "$0" | sed 's/^# \{0,1\}//'; exit 1 ;;
esac
