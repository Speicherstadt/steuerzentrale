<div align="center">

<h1>Läuft alles? Ein Blick genügt.</h1>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/screenshots/uebersicht-dunkel.webp">
  <img src="docs/assets/screenshots/uebersicht-hell.webp" alt="Übersicht der Steuerzentrale: „4 Dinge brauchen dich“, darunter eine Störung und drei Warnungen, dann die Tabelle der Dienste" width="900">
</picture>

**Zeigt, ob deine selbst betriebenen Dienste laufen, und meldet sich, wenn nicht.**

Prüfung von außen jede Minute, dazu Version, Backup und Speicher aus den Meldungen deiner Server.

![Status: In Entwicklung](https://img.shields.io/badge/Status-In%20Entwicklung-red)
[![CI](https://github.com/Speicherstadt/steuerzentrale/actions/workflows/ci.yml/badge.svg)](https://github.com/Speicherstadt/steuerzentrale/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/Speicherstadt/steuerzentrale?logo=github&label=release&include_prereleases)](https://github.com/Speicherstadt/steuerzentrale/releases)
[![Lizenz: AGPL-3.0](https://img.shields.io/badge/Lizenz-AGPL--3.0-blue)](LICENSE)
[![Doku](https://img.shields.io/badge/Doku-online-4f46e5?logo=astro&logoColor=white)](https://speicherstadt.org/steuerzentrale/)
[![Docker Pulls](https://img.shields.io/docker/pulls/tristanteu/steuerzentrale?logo=docker&logoColor=white)](https://hub.docker.com/r/tristanteu/steuerzentrale)

[Warum?](#warum-die-steuerzentrale) •
[Funktionen](#funktionen) •
[Schnellstart](#schnellstart) •
[FAQ](#faq) •
[Dokumentation](https://speicherstadt.org/steuerzentrale/) •
[Entwicklung](#entwicklung)

🖱️ **[Demo ausprobieren](https://speicherstadt.org/steuerzentrale/demo/)**: mit Beispieldaten, im Browser, ohne Installation •
🖼️ **[Rundgang in Bildern](https://speicherstadt.org/steuerzentrale/)**

<sub>English: a small self-hosted status display for your own services. It checks each one from outside every minute, shows what your servers report (version, last backup, storage) and notifies you by mail, webhook or ntfy. It has no access to your servers. The interface is available in English, the documentation in German.</sub>

</div>

> [!WARNING]
> **In Entwicklung:** Bisher gibt es nur Release-Kandidaten. Bis `0.1.0-rc.6` war die Steuerzentrale eine Verwaltung mit
> Agenten auf jedem Server; heute zeigt sie nur an. Eine Datenbank von damals übernimmt sie nicht.

## Warum die Steuerzentrale?

**Wer mehrere Dienste selbst betreibt, will morgens eine Antwort: Muss ich etwas tun?** 🇩🇪 🇪🇺

Installieren, aktualisieren und sichern kannst du mit dem, was auf dem Server ohnehin läuft: systemd, Podman, ein Skript.
Was fehlt, ist der Blick von außen und eine Stelle, die sich meldet. Mehr macht die Steuerzentrale nicht.

- **Kein Zugang zu deinen Servern:** Sie hört zu, was die Server melden, und kann dort nichts auslösen.
- **Blick von außen:** jede Minute DNS, Zertifikat, Verbindung und Antwort, so wie ein Besucher sie bekommt.
- **Stille fällt auf:** Meldet sich ein Server 15 Minuten nicht, ist das eine Störung.
- **Eine Nachricht je Störung** und eine, wenn sie vorbei ist, nicht eine je Prüfung.
- **Wenig zu betreiben:** ein Container, eine SQLite-Datei.

## Funktionen

| Bereich | Was die Steuerzentrale kann |
|---|---|
| 🧭 [Übersicht](https://speicherstadt.org/steuerzentrale/uebersicht.html) | Was dich braucht, das Dringendste zuerst; alle Dienste mit Zustand, Version, letztem Backup, Speicher und Verfügbarkeit |
| 🌐 [Prüfung von außen](https://speicherstadt.org/steuerzentrale/aussen.html) | DNS, Zertifikat und Antwort jedes Dienstes, Verfügbarkeit je Monat |
| 📨 [Meldung der Server](https://speicherstadt.org/steuerzentrale/meldung.html) | ein `POST` mit JSON und Token, alle fünf Minuten, aus jedem Skript |
| 🔔 [Benachrichtigungen](https://speicherstadt.org/steuerzentrale/benachrichtigungen.html) | Mail über dein SMTP, [signierte Webhooks](https://speicherstadt.org/steuerzentrale/webhooks.html), ntfy aufs Handy, Ruhezeit |
| 🔐 [Anmeldung und Rollen](https://speicherstadt.org/steuerzentrale/anmeldung.html) · [Sicherheit](https://speicherstadt.org/steuerzentrale/sicherheit.html) | Passkey oder Passwort mit TOTP, Inhaber und Mitglied, Audit-Log |

## Screenshots

<table>
  <tr>
    <td width="50%"><a href="docs/assets/screenshots/uebersicht-hell.webp?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/screenshots/uebersicht-dunkel.webp"><img src="docs/assets/screenshots/uebersicht-hell.webp" alt="Übersicht mit vier Befunden und der Tabelle der Dienste"></picture></a></td>
    <td width="50%"><a href="docs/assets/screenshots/dienst-hell.webp?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/screenshots/dienst-dunkel.webp"><img src="docs/assets/screenshots/dienst-hell.webp" alt="Seite eines Dienstes mit Stand jetzt, Verfügbarkeit je Monat und Ereignissen"></picture></a></td>
  </tr>
</table>

## Schnellstart

Ein Container (`tristanteu/steuerzentrale` oder `ghcr.io/speicherstadt/steuerzentrale`, amd64 und arm64) läuft rootless
unter Podman und systemd, davor ein Reverse Proxy mit TLS. Die [Installation](https://speicherstadt.org/steuerzentrale/installation.html)
geht Schritt für Schritt durch. Am besten auf einem anderen Server als deine Dienste.

> [!IMPORTANT]
> Bewahre `STEUERZENTRALE_SECRET_KEY` an einem zweiten Ort auf, getrennt von der Sicherung der Datenbank. Ohne ihn lässt
> sie sich nicht wiederherstellen ([Zentrale sichern](https://speicherstadt.org/steuerzentrale/zentrale-sichern.html)).

## FAQ

<details>
<summary><b>Kann ich damit Apps installieren oder aktualisieren?</b></summary>

Nein. Das macht das Werkzeug auf deinem Server; die Steuerzentrale zeigt, was dabei herauskommt.
</details>

<details>
<summary><b>Läuft das nur mit Apps der Speicherstadt?</b></summary>

Nein. Jede Adresse mit `https` lässt sich beobachten, und jeder Server, der JSON schicken kann, kann melden
([Meldung](https://speicherstadt.org/steuerzentrale/meldung.html)).
</details>

<details>
<summary><b>Wird die Steuerzentrale mit KI entwickelt?</b></summary>

Ja, mit Coding-Agenten: Tests zuerst, dazu ein unabhängiges Review, das nur meldet, was ein fehlschlagender Test belegt.
Wie das abläuft, steht unter [Mitwirken](https://speicherstadt.org/steuerzentrale/mitwirken.html).
</details>

## Entwicklung

[![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Bun](https://img.shields.io/badge/Bun-000000?logo=bun&logoColor=white)](https://bun.sh)
[![Solid](https://img.shields.io/badge/Solid-2.0-2c4f7c?logo=solid&logoColor=white)](https://www.solidjs.com)
[![TanStack](https://img.shields.io/badge/TanStack-Router-ff4154?logo=reactquery&logoColor=white)](https://tanstack.com/router)
[![Hono](https://img.shields.io/badge/Hono-e36002?logo=hono&logoColor=white)](https://hono.dev)
[![Vite](https://img.shields.io/badge/Vite-646cff?logo=vite&logoColor=white)](https://vite.dev)
[![SQLite](https://img.shields.io/badge/SQLite-Drizzle-003b57?logo=sqlite&logoColor=white)](https://orm.drizzle.team)

Voraussetzungen: Bun in der Version aus `packageManager` in `package.json` und Git.

```bash
bun install
bun run dev:demo          # Oberfläche mit Beispieldaten, ohne Zentrale: http://localhost:5181
bun run dev:zentrale      # Zentrale auf Port 18300
bun run dev:web           # Oberfläche auf Port 5181
bun run check             # Typen, Lint, Tests, Build
bun run e2e               # Playwright gegen Zentrale und Oberfläche
```

Umgebung, Befehle und Konventionen stehen unter [Entwicklung](https://speicherstadt.org/steuerzentrale/entwicklung.html).

| Paket | Inhalt |
|---|---|
| `apps/zentrale` | Hono-Server: API, Datenbank (SQLite mit Drizzle), Prüfung von außen, Benachrichtigungen, Anmeldung |
| `apps/web` | Oberfläche (Solid 2, TanStack Router), Demo mit Beispieldaten |
| `packages/planung` | Befunde, Verfügbarkeit, Ruhezeit, Format der Meldung, ohne I/O |
| `packages/ui` | Bausteine der Oberfläche, Texte auf Deutsch und Englisch (Paraglide) |

## Mitwirken

Fehler und Ideen gern als Issue. Was vor einem Pull Request laufen muss und was er enthält, steht unter
[Mitwirken](https://speicherstadt.org/steuerzentrale/mitwirken.html); Beiträge mit Developer Certificate of Origin (`git commit -s`), kein CLA.
Sicherheitslücken bitte vertraulich melden, wie in [SECURITY.md](SECURITY.md) beschrieben.

---

<div align="center">

⭐ **Gefällt dir die Steuerzentrale?** Ein [Stern auf GitHub](https://github.com/Speicherstadt/steuerzentrale) hilft anderen, sie zu finden.

[Fehler melden](https://github.com/Speicherstadt/steuerzentrale/issues/new/choose) &nbsp;·&nbsp; [Dokumentation](https://speicherstadt.org/steuerzentrale/)

Weitere Open-Source-Apps für deinen eigenen Server: **[speicherstadt.org](https://speicherstadt.org)**

<sub>Lizenz: <a href="LICENSE">AGPL-3.0</a> · © Tristan Teufel und Mitwirkende · Spiegel: <a href="https://git.speicherstadt.org/speicherstadt/steuerzentrale">git.speicherstadt.org</a><br>
Wer eine veränderte Fassung der Steuerzentrale für andere übers Netz betreibt, muss ihnen den Quellcode anbieten (§ 13 AGPL).<br>
Docker und GitHub sind Marken ihrer Inhaber; die Steuerzentrale steht mit diesen Unternehmen nicht in Verbindung.</sub>

</div>
