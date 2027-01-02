---
title: Installation mit Podman und Quadlet
description: >-
  Die Steuerzentrale einrichten: ein Container rootless unter Podman und systemd, ein Reverse Proxy davor, der erste Inhaber und der erste Server.
---

# Installation

Die Zentrale ist ein Container mit einer SQLite-Datenbank. Er läuft rootless als Podman-Quadlet unter einem eigenen
Nutzer und hört nur auf `127.0.0.1:8300`; davor steht ein Reverse Proxy mit TLS.

Du brauchst:

- einen Server mit systemd und Podman ab 4.9 (etwa Debian 13 oder Ubuntu 24.04), **nicht** den, auf dem die Dienste
  laufen: Fällt er aus, soll die Zentrale es melden können;
- einen Namen, der auf ihn zeigt, hier `zentrale.example.org`.

Alle Befehle laufen als root.

## 1. Nutzer { #nutzer }

```sh
apt-get install -y podman uidmap dbus-user-session curl
useradd --create-home --shell /usr/sbin/nologin sz-zentrale
grep -q '^sz-zentrale:' /etc/subuid || usermod --add-subuids 1000000-1065535 --add-subgids 1000000-1065535 sz-zentrale
loginctl enable-linger sz-zentrale
z() (
  uid=$(id -u sz-zentrale); cd / && runuser -u sz-zentrale -- env -i HOME=/home/sz-zentrale \
    XDG_RUNTIME_DIR=/run/user/$uid DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/$uid/bus \
    PATH=/usr/local/bin:/usr/bin:/bin "$@"
)
```

`z` führt einen Befehl als dieser Nutzer aus; in einer neuen Shell die Funktion noch einmal eingeben.

## 2. Schlüssel und Einstellungen { #schluessel }

Der Schlüssel verschlüsselt die Geheimnisse in der Datenbank. **Bewahre ihn zusätzlich an einem anderen Ort auf**, getrennt
von der Sicherung der Datenbank; ohne ihn lässt sie sich nicht wiederherstellen.

`STEUERZENTRALE_URL` ist die Adresse im Browser, ohne Pfad; ersetze `zentrale.example.org` durch deinen Namen. Passkeys
sind an diesen Namen gebunden: Ändert er sich, gelten sie nicht mehr.

```sh
openssl rand -base64 32 > /root/steuerzentrale-schluessel
chmod 600 /root/steuerzentrale-schluessel
cat /root/steuerzentrale-schluessel | z podman secret create steuerzentrale-secret-key -
echo 'STEUERZENTRALE_URL=https://zentrale.example.org' > /home/sz-zentrale/steuerzentrale.env
chown sz-zentrale: /home/sz-zentrale/steuerzentrale.env
```

## 3. Zentrale starten { #starten }

Lade aus dem [Release](https://github.com/Speicherstadt/steuerzentrale/releases) die Unit `steuerzentrale.container`; sie
nennt das Image mit seinem Digest. Ersetze in den Befehlen `vX.Y.Z` durch den Tag dieses Release.

```sh
curl -fsSLO https://github.com/Speicherstadt/steuerzentrale/releases/download/vX.Y.Z/steuerzentrale.container
```

**Prüfen (freiwillig), vor dem Start:** Lade aus demselben Release drei Dateien in denselben Ordner und installiere
`minisign` mit `apt`. Den öffentlichen `<Schlüssel>` nennt die Release-Notiz.

```sh
for f in DIGEST SHA256SUMS SHA256SUMS.minisig; do
  curl -fsSLO https://github.com/Speicherstadt/steuerzentrale/releases/download/vX.Y.Z/$f
done
apt-get install -y minisign
minisign -Vm SHA256SUMS -P '<Schlüssel>' && sha256sum --ignore-missing -c SHA256SUMS
```

Schlägt die Prüfung fehl, starte nicht. Sonst die Unit ablegen und die Zentrale starten:

```sh
install -d -o sz-zentrale -g sz-zentrale /home/sz-zentrale/.config{,/containers{,/systemd}}
install -o sz-zentrale -g sz-zentrale -m 644 steuerzentrale.container /home/sz-zentrale/.config/containers/systemd/
z systemctl --user daemon-reload
z systemctl --user start steuerzentrale
curl -fsS --retry 30 --retry-connrefused --retry-delay 1 http://127.0.0.1:8300/health
```

## 4. Reverse Proxy { #reverse-proxy }

Jeder Reverse Proxy auf demselben Server geht, wenn er zwei Dinge tut:

- **TLS** übernehmen;
- **die Adresse des Clients** als letzten Eintrag in `X-Forwarded-For` anhängen.

Die Zentrale glaubt diesen Eintrag nur von `127.0.0.1` und begrenzt danach die Anmeldeversuche. Mit Caddy genügt:

```caddyfile
zentrale.example.org {
	reverse_proxy 127.0.0.1:8300
}
```

Du kannst die Oberfläche zusätzlich absichern, etwa nur im VPN oder hinter einem Zugangsdienst. Für die Server muss dann
nur `/api/v1/meldung` offen bleiben; diesen Pfad schützt das Token jedes Servers.

## 5. Erster Inhaber { #erster-inhaber }

Beim ersten Start schreibt die Zentrale einen Einrichtungscode in ihr Log. Er gilt 24 Stunden und einmal:

```sh
journalctl _UID=$(id -u sz-zentrale) -o cat | grep 'setup code'
```

Damit unter `https://zentrale.example.org/erster-inhaber` das erste Konto anlegen. Mehr dazu:
[Anmeldung und Rollen](anmeldung.md).

## 6. Danach { #danach }

- [Server hinzufügen, die ihre Instanzen melden](meldung.md), oder in der Übersicht einen Dienst von Hand eintragen
- [Benachrichtigungen](benachrichtigungen.md) einrichten und „Test senden“
- die [tägliche Sicherung](zentrale-sichern.md) einrichten

## Update { #update }

!!! warning "Versionen bis 0.1.0-rc.6"
    Diese Vorabversionen verwalteten Server mit einem Agenten. Ihre Datenbank übernimmt die heutige Zentrale nicht: Lege
    sie neu an, mit einem leeren Volume.

Erst [sichern](zentrale-sichern.md), dann die Unit durch die des neuen Release ersetzen (Schritt 3) und
`z systemctl --user restart steuerzentrale` ausführen. Migrationen laufen beim Start. Ein Zurück gibt es nur über die
Sicherung. Von selbst aktualisiert sich die Zentrale nie.

## Umgebungsvariablen { #umgebungsvariablen }

| Variable | Bedeutung |
| --- | --- |
| `STEUERZENTRALE_URL` | Adresse der Oberfläche (Pflicht) |
| `STEUERZENTRALE_SECRET_KEY` | 32 Zufallsbytes in Base64 (Pflicht), hier als Podman-Secret |
| `STEUERZENTRALE_SECRET_KEY_ALT` | der alte Schlüssel, nur beim [Rotieren](zentrale-sichern.md#rotieren) |
| `STEUERZENTRALE_HOST`, `STEUERZENTRALE_PORT` | wo sie hört, `127.0.0.1` und `8300` |
| `STEUERZENTRALE_DATA`, `STEUERZENTRALE_WEB` | Ordner der Datenbank und der Oberfläche; im Image gesetzt |
