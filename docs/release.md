---
title: Release
description: >-
  Wie ein Release der Steuerzentrale entsteht: Version heben, Image aus der CI, SHA256SUMS signieren und den Entwurf
  veröffentlichen.
---

# Release

Die ersten beiden Schritte macht GitHub Actions, den dritten ein Mensch.

## 1. Version heben

**Actions → Bump version → Run workflow**, mit:

- `preminor` (oder `prepatch`, `premajor`) für den ersten Release-Kandidaten, z. B. `0.2.0-rc.1`;
- `prerelease` für den nächsten Kandidaten;
- `patch`, `minor`, `major` für eine Version ohne Zusatz.

Der Workflow hebt die Version in `package.json` und setzt den Tag `vX.Y.Z`. Der Tag startet den Release.

## 2. Release-Workflow

1. Die ganze CI läuft noch einmal, darunter das Image mit seiner Unit unter systemd, samt Sichern und Wiederherstellen.
2. Das Image für amd64 und arm64 geht nach `ghcr.io/speicherstadt/steuerzentrale` mit den Tags `X.Y.Z`, `X.Y` und
   `latest` (ein Kandidat: `X.Y.Z-rc.N` und `next`) und mit demselben Digest nach Docker Hub als
   `tristanteu/steuerzentrale` (Secret `DOCKER_PAT`; Beschreibung aus `DOCKERHUB.md`, nicht bei einem Kandidaten).
3. Es entsteht ein **Entwurf** des GitHub-Release mit der Quadlet-Unit `steuerzentrale.container`, die das Image mit
   seinem Digest nennt, dazu `DIGEST` und `SHA256SUMS`.
4. Eine Version ohne Zusatz schließt die Issues, die seit der vorigen mit `Umgesetzt #…` gemergt wurden (Job
   `issues-schliessen` aus der [Werkbank](https://github.com/Speicherstadt/werkbank)).

## 3. Signieren und veröffentlichen

Auf dem Rechner mit dem Release-Schlüssel, der nie in die CI kommt:

```sh
gh release download vX.Y.Z --repo Speicherstadt/steuerzentrale --dir release
cd release
sha256sum -c SHA256SUMS
minisign -Sm SHA256SUMS
gh release upload vX.Y.Z SHA256SUMS.minisig --repo Speicherstadt/steuerzentrale
```

Den öffentlichen Schlüssel in die Release-Notiz schreiben, dann den Entwurf veröffentlichen. Ein Kandidat bleibt als Vorabversion markiert.

## Demo und Bilder

Die [Demo](demo/index.html) ist die Oberfläche mit Beispieldaten (`apps/web/src/demo/`), ohne Zentrale. Der Workflow
`Docs` baut sie bei jeder Änderung an Oberfläche oder Texten neu.

Die Bilder in README und Doku (`docs/assets/screenshots/`) entstehen aus derselben Demo, nach jedem Release von selbst,
wenn sich etwas geändert hat, das sie zeigen. Zwischendurch: **Actions → Update screenshots → Run workflow**, lokal
`bun run screenshots`.
