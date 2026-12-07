#!/usr/bin/env bash
# Run ONCE as root on the fresh Hetzner server (ADR-023, ADR-034):
#   ssh root@65.108.144.218 'bash -s' < infra/server/01-bootstrap.sh
# Idempotent: safe to run again. Root login is NOT disabled here; that is 02-lock-root.sh, run only
# after `ssh deploy@<ip>` has been verified to work.
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive

echo '== packages and automatic security updates'
apt-get update -q
apt-get -yq upgrade
apt-get -yq install ufw unattended-upgrades ca-certificates curl jq
dpkg-reconfigure -f noninteractive unattended-upgrades

echo '== Docker Engine (official script) + compose plugin'
if ! command -v docker >/dev/null; then curl -fsSL https://get.docker.com | sh; fi
systemctl enable --now docker
# Container logs are rotated, so they cannot fill the 80 GB disk.
cat >/etc/docker/daemon.json <<'JSON'
{ "log-driver": "json-file", "log-opts": { "max-size": "10m", "max-file": "3" } }
JSON
systemctl restart docker

echo '== deploy user (no password, SSH key only, member of docker)'
id deploy >/dev/null 2>&1 || adduser --disabled-password --gecos '' deploy
usermod -aG docker deploy
install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
# Same key as root (your own Mac). The GitHub Actions deploy key is added by setup-deploy.sh.
touch /home/deploy/.ssh/authorized_keys
grep -qxFf /root/.ssh/authorized_keys /home/deploy/.ssh/authorized_keys || cat /root/.ssh/authorized_keys >>/home/deploy/.ssh/authorized_keys
chown deploy:deploy /home/deploy/.ssh/authorized_keys && chmod 600 /home/deploy/.ssh/authorized_keys

echo '== application directory'
install -d -m 750 -o deploy -g deploy /opt/campus-booking /opt/campus-booking/mongo /opt/campus-booking/backups

echo '== 2 GB swap (4 GB RAM; protects against the OOM killer under peaks)'
if ! swapon --show | grep -q /swapfile; then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >>/etc/fstab
fi
sysctl -w vm.swappiness=10 >/dev/null && echo 'vm.swappiness=10' >/etc/sysctl.d/99-swappiness.conf

echo '== host firewall (in addition to the Hetzner Cloud Firewall): only 22, 80, 443'
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp && ufw allow 80/tcp && ufw allow 443/tcp
ufw --force enable
# Docker publishes ports past ufw; only Caddy publishes any (docker-compose.prod.yml).

echo '== status'
docker --version && docker compose version
ufw status verbose | head -12
free -h && df -h / | tail -1
echo 'Next: from your Mac, test `ssh deploy@<ip> docker ps`. If it works, run 02-lock-root.sh.'
