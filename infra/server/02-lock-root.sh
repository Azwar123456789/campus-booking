#!/usr/bin/env bash
# Run as root ONLY after `ssh deploy@<ip>` works (ADR-023):
#   ssh root@65.108.144.218 'bash -s' < infra/server/02-lock-root.sh
# Disables root login and password login. Afterwards you log in as deploy and use sudo-free docker.
set -euo pipefail
test -s /home/deploy/.ssh/authorized_keys || { echo 'deploy has no SSH key – aborting'; exit 1; }
cat >/etc/ssh/sshd_config.d/99-campus-hardening.conf <<'CONF'
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
MaxAuthTries 3
AllowUsers deploy
CONF
sshd -t
systemctl reload ssh
echo 'Root and password login disabled. Keep this session open and test `ssh deploy@<ip>` in a new terminal.'
