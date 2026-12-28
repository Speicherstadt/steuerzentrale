---
title: Zentrale sichern und wiederherstellen
description: >-
  Die Datenbank der Steuerzentrale im Betrieb sichern, auf einem neuen Server wiederherstellen und den Schlüssel der Geheimnisse rotieren.
---

# Zentrale sichern

Zum Wiederherstellen braucht es zwei Dinge, an getrennten Orten: die Sicherung der Datenbank und den Schlüssel
`STEUERZENTRALE_SECRET_KEY`. Die Sicherung enthält den Schlüssel nie. `z` steht für den Befehl aus der
[Installation](installation.md#nutzer).

## Sichern

```sh
z podman exec steuerzentrale steuerzentrale sichern /var/lib/steuerzentrale/zentrale.sicherung.db
```

Das schreibt im laufenden Betrieb eine vollständige Kopie, die nur der Nutzer der Zentrale lesen darf, und ersetzt die
vorige. Den Ort auf dem Server nennt:

```sh
z podman volume inspect -f '{{.Mountpoint}}' steuerzentrale-daten
```

Täglich macht das ein Timer des Nutzers `sz-zentrale`, in `/home/sz-zentrale/.config/systemd/user/`:

```ini
# zentrale-sichern.service
[Service]
Type=oneshot
ExecStart=/usr/bin/podman exec steuerzentrale steuerzentrale sichern /var/lib/steuerzentrale/zentrale.sicherung.db

# zentrale-sichern.timer
[Timer]
OnCalendar=*-*-* 03:10
Persistent=true

[Install]
WantedBy=timers.target
```

```sh
z systemctl --user daemon-reload
z systemctl --user enable --now zentrale-sichern.timer
```

Danach gehört die Datei auf einen anderen Server, etwa mit restic. Auf demselben Server nützt sie bei einem Ausfall
nichts.

## Wiederherstellen { #wiederherstellen }

Auf einem neuen Server die [Installation](installation.md) bis Schritt 2 gehen, mit dem **alten** Schlüssel, und die Unit
aus Schritt 3 ablegen, aber noch nicht starten. Dann die Sicherung so ablegen, dass der Container sie lesen kann, und
sie mit dem Image aus der Zeile `Image=` der Unit einspielen:

```sh
install -d -o sz-zentrale -m 755 /home/sz-zentrale/sicherung
install -m 644 zentrale.sicherung.db /home/sz-zentrale/sicherung/
z podman run --rm \
  --secret steuerzentrale-secret-key,type=env,target=STEUERZENTRALE_SECRET_KEY \
  --env-file /home/sz-zentrale/steuerzentrale.env \
  -v steuerzentrale-daten:/var/lib/steuerzentrale -v /home/sz-zentrale/sicherung:/sicherung:ro \
  <image> wiederherstellen /sicherung/zentrale.sicherung.db
rm -r /home/sz-zentrale/sicherung
z systemctl --user daemon-reload
z systemctl --user start steuerzentrale
```

Der Befehl prüft Datei und Schlüssel, bevor er schreibt, und lehnt ein Volume ab, in dem schon eine Datenbank liegt. Konten, Passkeys, Tokens der Server und Empfänger
gelten danach weiter, solange der Name der Zentrale derselbe ist.

Die CI prüft Sichern und Wiederherstellen mit dem Image und der Unit unter systemd (`scripts/image-pruefen.sh`).

## Schlüssel rotieren { #rotieren }

Bei laufender Zentrale zuerst sichern, dann anhalten und den neuen Schlüssel neben dem alten übergeben:

```sh
z systemctl --user stop steuerzentrale
openssl rand -base64 32 > /root/steuerzentrale-schluessel-neu
chmod 600 /root/steuerzentrale-schluessel-neu
cat /root/steuerzentrale-schluessel-neu | z podman secret create steuerzentrale-secret-key-neu -
z podman run --rm \
  --secret steuerzentrale-secret-key-neu,type=env,target=STEUERZENTRALE_SECRET_KEY \
  --secret steuerzentrale-secret-key,type=env,target=STEUERZENTRALE_SECRET_KEY_ALT \
  --env-file /home/sz-zentrale/steuerzentrale.env \
  -v steuerzentrale-daten:/var/lib/steuerzentrale <image> schluessel-rotieren
z podman secret rm steuerzentrale-secret-key steuerzentrale-secret-key-neu
cat /root/steuerzentrale-schluessel-neu | z podman secret create steuerzentrale-secret-key -
z systemctl --user start steuerzentrale
```

Auch der neue Schlüssel gehört zusätzlich an einen anderen Ort. Sitzungen und zweite Faktoren bleiben gültig. Ältere Sicherungen öffnet nur der alte Schlüssel: Er bleibt aufbewahrt,
solange es sie gibt.
