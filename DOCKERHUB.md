# Steuerzentrale

Die [Steuerzentrale](https://github.com/Speicherstadt/steuerzentrale) zeigt, ob deine selbst betriebenen Dienste laufen,
und meldet sich, wenn nicht: Prüfung von außen jede Minute, Zertifikate, Version, Backup und Speicher aus den Meldungen
deiner Server, Nachrichten per Mail, Webhook und ntfy. Sie hat keinen Zugang zu deinen Servern.

- **Image:** amd64 und arm64, distroless, läuft als Nutzer `nonroot` (65532); dasselbe Image wie
  `ghcr.io/speicherstadt/steuerzentrale`.
- **Tags:** `X.Y.Z`, `X.Y`, `latest`; Vorabversionen `X.Y.Z-rc.N` und `next`.
- **Einrichten:** rootless als Podman-Quadlet mit der Unit aus dem
  [GitHub-Release](https://github.com/Speicherstadt/steuerzentrale/releases), per Digest, nicht per
  Tag: [Installation](https://speicherstadt.org/steuerzentrale/installation.html).
- **Demo:** [im Browser](https://speicherstadt.org/steuerzentrale/demo/), ohne Server.

Lizenz: AGPL-3.0.
