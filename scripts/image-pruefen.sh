#!/usr/bin/env bash
# Sets the Zentrale up as docs/installation.md says and checks that it runs (CI job `image`, as root):
#   image-pruefen.sh <image.tar> <steuerzentrale.container>
# Never on a real server: it makes the user sz-zentrale and deletes its data for the restore.
set -euo pipefail
archiv="$1" unit="$2"
[ "${CI:-}" = true ] || [ "${SZ_TEST_VM:-}" = 1 ] || { echo "only in CI"; exit 1; }

als() (
  u="$1"; shift; uid="$(id -u "$u")"
  cd / && runuser -u "$u" -- env -i HOME="$(getent passwd "$u" | cut -d: -f6)" \
    XDG_RUNTIME_DIR="/run/user/$uid" DBUS_SESSION_BUS_ADDRESS="unix:path=/run/user/$uid/bus" \
    PATH=/usr/local/bin:/usr/bin:/bin "$@"
)
z() { als sz-zentrale "$@"; }
gesund() {
  for _ in $(seq 1 60); do curl -fsS http://127.0.0.1:8300/health && return 0; sleep 1; done
  echo "the Zentrale is not healthy"; return 1
}

useradd --create-home --home-dir /home/sz-zentrale --shell /usr/sbin/nologin sz-zentrale
grep -q '^sz-zentrale:' /etc/subuid ||
  usermod --add-subuids 1000000-1065535 --add-subgids 1000000-1065535 sz-zentrale
loginctl enable-linger sz-zentrale
for _ in $(seq 1 30); do test -S "/run/user/$(id -u sz-zentrale)/bus" && break; sleep 1; done

install -o sz-zentrale -m 0600 "$archiv" /home/sz-zentrale/image.tar
z podman load -q -i /home/sz-zentrale/image.tar
head -c 32 /dev/urandom | base64 | z podman secret create steuerzentrale-secret-key -
echo 'STEUERZENTRALE_URL=https://zentrale.example.org' |
  install -o sz-zentrale -g sz-zentrale -m 0600 /dev/stdin /home/sz-zentrale/steuerzentrale.env
z mkdir -p /home/sz-zentrale/.config/containers/systemd
install -o sz-zentrale -g sz-zentrale -m 0644 "$unit" \
  /home/sz-zentrale/.config/containers/systemd/steuerzentrale.container

z systemctl --user daemon-reload
z systemctl --user start steuerzentrale
gesund
curl -fsS http://127.0.0.1:8300/erster-inhaber | grep -i '<!doctype html>' > /dev/null
journalctl _UID="$(id -u sz-zentrale)" -o cat --no-pager | grep '"setup code for the first owner"' > /dev/null

# a backup, then the restore into an empty volume (docs/zentrale-sichern.md)
z podman exec steuerzentrale steuerzentrale sichern /var/lib/steuerzentrale/zentrale.sicherung.db
daten="$(z podman volume inspect -f '{{.Mountpoint}}' steuerzentrale-daten)"
install -d -o sz-zentrale -m 755 /home/sz-zentrale/sicherung
install -m 644 "$daten/zentrale.sicherung.db" /home/sz-zentrale/sicherung/
s="$(date +%s)"
z systemctl --user stop steuerzentrale
# it stops at once on SIGTERM (PID 1 of its container), not after systemd's or Podman's timeout
test $(($(date +%s) - s)) -lt 8
find "$daten" -mindepth 1 -delete
z podman run --rm --secret steuerzentrale-secret-key,type=env,target=STEUERZENTRALE_SECRET_KEY \
  --env-file /home/sz-zentrale/steuerzentrale.env -v steuerzentrale-daten:/var/lib/steuerzentrale \
  -v /home/sz-zentrale/sicherung:/sicherung:ro \
  localhost/steuerzentrale:kandidat wiederherstellen /sicherung/zentrale.sicherung.db
z systemctl --user start steuerzentrale
gesund
echo "the image, its unit, backup and restore work"
