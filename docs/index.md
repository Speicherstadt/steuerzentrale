---
title: Betrieb für die Apps der Speicherstadt, auf deinen Servern
description: >-
  Die Steuerzentrale installiert, aktualisiert, sichert und überwacht die Apps der Speicherstadt auf
  Servern: eine Zentrale, ein Agent je Server, signierte Manifeste. Ein Rundgang in Bildern.
hide:
  - navigation
  - toc
---

<!-- Die Seite zum Weitergeben: was die Steuerzentrale kann, in Bildern. Details stehen auf den verlinkten Seiten;
     die Bilder schreibt der Workflow „Update screenshots“ (AGENTS.md). -->

<div class="showcase-hero" markdown>

<p class="showcase-kicker">Open-Source-Betrieb für die Apps der Speicherstadt</p>

# Deine Apps. Deine Server. Eine Zentrale.

<p class="showcase-claim">Die Steuerzentrale installiert die Apps der Speicherstadt auf deinen Servern, spielt Updates
in Wellen ein, sichert sie und prüft sie von innen und außen. Eine Zentrale mit Oberfläche steuert einen Agenten auf
jedem Server; der Agent verbindet sich von sich aus und führt nur aus, was das signierte Manifest einer App
beschreibt.</p>

<a href="demo/index.html" class="md-button md-button--primary">Demo ausprobieren</a> [Rundgang starten](#rundgang){ .md-button } [Installieren](installation.md){ .md-button }

<p class="showcase-hinweis">Die Steuerzentrale ist in Entwicklung: Bisher gibt es nur Release-Kandidaten, zum
Ausprobieren, noch nicht für den Echtbetrieb. Mehr unter <a href="#stand">Stand</a>.</p>

</div>

<div class="showcase-shot showcase-shot--hero" markdown>
![Übersicht der Steuerzentrale: „6 Dinge brauchen dich“, vier Kacheln zu Servern, Apps, Update-Welle und Backups, links „Zu tun“ mit einer Zeile je App oder Server und ihren Knöpfen, rechts „Als Nächstes“ und „Von selbst erledigt“](assets/screenshots/uebersicht-hell.webp#only-light){ width="2880" height="1800" }
![Übersicht der Steuerzentrale: „6 Dinge brauchen dich“, vier Kacheln zu Servern, Apps, Update-Welle und Backups, links „Zu tun“ mit einer Zeile je App oder Server und ihren Knöpfen, rechts „Als Nächstes“ und „Von selbst erledigt“](assets/screenshots/uebersicht-dunkel.webp#only-dark){ width="2880" height="1800" }
</div>

<div class="showcase-feature" id="rundgang" markdown>
<div markdown>
<span class="showcase-kicker">Übersicht</span>

## Brauche ich gerade etwas zu tun?

Die Überschrift der Übersicht ist die Antwort, darunter vier Kacheln zu Servern, Apps, Update-Welle und Backups. „Zu
tun“ nennt, was die Zentrale nicht selbst lösen kann, das Dringendste zuerst und mit seinen Knöpfen. Daneben steht,
was sie als Nächstes tut und was sie seit gestern Abend von selbst erledigt hat.

[Übersicht und Betrieb](uebersicht.md)
</div>
<div class="showcase-phone" markdown>
![Übersicht am Handy: „6 Dinge brauchen dich“, darunter die Kacheln Server mit 5 von 6 verbunden, Apps mit 12 grün, Update Belegt 0.0.7 mit 1 von 3 fertig und Backups heute Nacht](assets/screenshots/handy-uebersicht-hell.webp#only-light){ width="1082" height="2202" loading="lazy" }
![Übersicht am Handy: „6 Dinge brauchen dich“, darunter die Kacheln Server mit 5 von 6 verbunden, Apps mit 12 grün, Update Belegt 0.0.7 mit 1 von 3 fertig und Backups heute Nacht](assets/screenshots/handy-uebersicht-dunkel.webp#only-dark){ width="1082" height="2202" loading="lazy" }
</div>
</div>

<div class="showcase-feature showcase-feature--flip" markdown>
<div markdown>
<span class="showcase-kicker">Server</span>

## Ein Befehl, und der Server gehört dazu

Ein Befehl mit Einmal-Token richtet auf Debian 13 oder Ubuntu 24.04 Podman, unattended-upgrades und den signierten
Agenten ein. Der Agent verbindet sich von sich aus zur Zentrale; am Server bleiben nur 80 und 443 für die Apps offen.
Die Tabelle zeigt jeden Server mit Zustand in Worten, eine volle Platte, ein stiller Agent und ein nötiger Neustart
zuerst.

[Server hinzufügen](server-hinzufuegen.md) · [Die Seite Server](uebersicht.md#server-und-kundenseite)
</div>
<div class="showcase-shot" markdown>
![Tabelle der sechs Server mit Zustand in Worten wie „Platte fast voll“ und „meldet sich nicht, zuletzt vor 6 Min.“, dazu CPU, RAM, Platte, Apps und System, oben rechts „Server hinzufügen“](assets/screenshots/server-hell.webp#only-light){ width="2880" height="1800" loading="lazy" }
![Tabelle der sechs Server mit Zustand in Worten wie „Platte fast voll“ und „meldet sich nicht, zuletzt vor 6 Min.“, dazu CPU, RAM, Platte, Apps und System, oben rechts „Server hinzufügen“](assets/screenshots/server-dunkel.webp#only-dark){ width="2880" height="1800" loading="lazy" }
</div>
</div>

<div class="showcase-feature" markdown>
<div markdown>
<span class="showcase-kicker">Ein Server</span>

## Platte, Zertifikate, Neustarts: geprüft und geplant

Die Seite eines Servers zeigt Auslastung, Betriebssystem, Wartungsfenster, Prüfungen und Agent je in einer Zeile.
Geprüft werden Platte, Zertifikate, Backup-Alter, offene Ports, die kein Manifest nennt, Uhrzeit und Arbeitsspeicher.
Sicherheitsupdates spielt unattended-upgrades ein, einen nötigen Neustart plant die Zentrale im Wartungsfenster des
Servers.

[Prüfungen der Server](pruefungen.md) · [Betriebssystem und Neustarts](betriebssystem.md)
</div>
<div class="showcase-shot" markdown>
![Seite von Server 3 mit „Platte fast voll“, den Reitern Überblick, Auslastung, Apps, Verlauf und Technik und den Zeilen Auslastung mit Platte bei 91 %, Betriebssystem, Wartungsfenster, Prüfungen und Agent; rechts die App darauf und „Zuletzt passiert“](assets/screenshots/server-detail-hell.webp#only-light){ width="2880" height="1800" loading="lazy" }
![Seite von Server 3 mit „Platte fast voll“, den Reitern Überblick, Auslastung, Apps, Verlauf und Technik und den Zeilen Auslastung mit Platte bei 91 %, Betriebssystem, Wartungsfenster, Prüfungen und Agent; rechts die App darauf und „Zuletzt passiert“](assets/screenshots/server-detail-dunkel.webp#only-dark){ width="2880" height="1800" loading="lazy" }
</div>
</div>

<div class="showcase-feature showcase-feature--flip" markdown>
<div markdown>
<span class="showcase-kicker">Apps</span>

## Jede laufende App in einer Tabelle

Installiert wird im Dialog: Kunde, Server, App und Version aus dem Katalog und die Adresse. Jede Installation läuft
rootless unter eigenem Linux-Nutzer mit eigenem Netz und eigenen Volumes, als Podman Quadlets unter systemd, mit Caddy
als Pforte davor. Die Tabelle nennt je App Kunde, Zustand in Worten, Version, letztes Backup und Server.

[Apps installieren](installieren.md) · [Die Seite „Apps“](installieren.md#die-seite-apps) · [Pforte](pforte.md)
</div>
<div class="showcase-shot" markdown>
![Tabelle der 17 Apps mit Kunde, Zustand in Worten wie „Störung: Health: HTTP 503“ oder „läuft“, Version, letztem Backup, CPU, RAM und Server, darüber die Filter „Alle“, „Braucht dich“ und „Update möglich“ und der Knopf „App installieren“](assets/screenshots/apps-hell.webp#only-light){ width="2880" height="1800" loading="lazy" }
![Tabelle der 17 Apps mit Kunde, Zustand in Worten wie „Störung: Health: HTTP 503“ oder „läuft“, Version, letztem Backup, CPU, RAM und Server, darüber die Filter „Alle“, „Braucht dich“ und „Update möglich“ und der Knopf „App installieren“](assets/screenshots/apps-dunkel.webp#only-dark){ width="2880" height="1800" loading="lazy" }
</div>
</div>

<div class="showcase-feature" markdown>
<div markdown>
<span class="showcase-kicker">Eine App</span>

## Zustand immer mit Grund

Units und Health meldet der Agent alle 30 Sekunden: grün, gelb, rot oder unbekannt, immer mit Grund und nie grün ohne
frische Meldung. Unabhängig vom Agenten prüft die Zentrale DNS, Zertifikat, Pforte und Health über den öffentlichen
Namen und rechnet daraus die Verfügbarkeit je Monat. Neustart, Log-Auszug und „nur lesen“ stehen im Audit-Log.

[Health und Zustand](zustand.md) · [Prüfung von außen und Verfügbarkeit](aussen.md) · [Neustart, Log-Auszug, nur lesen](aktionen.md)
</div>
<div class="showcase-shot" markdown>
![Seite von Schreibzeug bei IT Berger mit „Störung: Health: HTTP 503“ und Adresse im Kopf, den Knöpfen „Öffnen“, „Neustart“ und „Mehr …“, den Reitern Überblick bis Technik und den Zeilen Erreichbar, Version, Backup, Verfügbarkeit und Server; rechts Kunde und „Zuletzt passiert“](assets/screenshots/app-hell.webp#only-light){ width="2880" height="1800" loading="lazy" }
![Seite von Schreibzeug bei IT Berger mit „Störung: Health: HTTP 503“ und Adresse im Kopf, den Knöpfen „Öffnen“, „Neustart“ und „Mehr …“, den Reitern Überblick bis Technik und den Zeilen Erreichbar, Version, Backup, Verfügbarkeit und Server; rechts Kunde und „Zuletzt passiert“](assets/screenshots/app-dunkel.webp#only-dark){ width="2880" height="1800" loading="lazy" }
</div>
</div>

<div class="showcase-feature showcase-feature--flip" markdown>
<div markdown>
<span class="showcase-kicker">Katalog und Manifeste</span>

## Nur was das signierte Manifest beschreibt

Keine App ist eingebaut: Der Katalog zeigt die Apps, wie ihre Manifeste sie beschreiben, mit neuen Versionen aus den
Registries. Manifeste sind je App und Version signiert und werden mit minisign geprüft. Der Agent führt nur die
Aktionen aus, die ein Manifest nennt, ohne Shell-Befehl und ohne Image ohne Digest.

[Katalog, Manifeste und Versionen](manifeste.md) · [Manifest](manifest.md) · [Sicherheit und TOMs](sicherheit.md)
</div>
<div class="showcase-shot" markdown>
![Katalog mit je einer Kachel für Haben, Belegt, Kontext, Schreibzeug, Stellwerk, Kennwort und ein importiertes Manifest: Version, wie oft die App läuft, „Update verfügbar“ oder „Manifest fehlt noch“ und „Installieren“; darüber „Nach neuen Versionen suchen“ und „Manifest importieren“](assets/screenshots/katalog-hell.webp#only-light){ width="2880" height="1800" loading="lazy" }
![Katalog mit je einer Kachel für Haben, Belegt, Kontext, Schreibzeug, Stellwerk, Kennwort und ein importiertes Manifest: Version, wie oft die App läuft, „Update verfügbar“ oder „Manifest fehlt noch“ und „Installieren“; darüber „Nach neuen Versionen suchen“ und „Manifest importieren“](assets/screenshots/katalog-dunkel.webp#only-dark){ width="2880" height="1800" loading="lazy" }
</div>
</div>

<div class="showcase-feature" markdown>
<div markdown>
<span class="showcase-kicker">Updates</span>

## Updates in Wellen, mit Rückweg

Eine neue Version geht zuerst an die eigenen Installationen, dann an alle. Vor jedem Update läuft ein Backup, nie in
einer Sperrzeit der App, und bei roter Health geht es zurück auf die alte Version. Die Seite zeigt je App, welche
Installation fertig ist, gerade aktualisiert wird oder auf ihr Wartungsfenster wartet.

[Updates](updates.md) · [Updates des Agenten](agent-updates.md)
</div>
<div class="showcase-shot" markdown>
![Updates als Tabelle je App: bei Belegt läuft die Welle auf 0.0.7 mit 1 von 3 fertig, bei Haben können 3 von 9 Installationen auf 0.12.0 aktualisieren, je mit „Aktualisieren…“; Hinweise auf erschienene Versionen ohne signiertes Manifest mit „Manifest importieren“](assets/screenshots/updates-hell.webp#only-light){ width="2880" height="1800" loading="lazy" }
![Updates als Tabelle je App: bei Belegt läuft die Welle auf 0.0.7 mit 1 von 3 fertig, bei Haben können 3 von 9 Installationen auf 0.12.0 aktualisieren, je mit „Aktualisieren…“; Hinweise auf erschienene Versionen ohne signiertes Manifest mit „Manifest importieren“](assets/screenshots/updates-dunkel.webp#only-dark){ width="2880" height="1800" loading="lazy" }
</div>
</div>

<div class="showcase-feature showcase-feature--flip" markdown>
<div markdown>
<span class="showcase-kicker">Backups</span>

## Backups, die geprüft sind

restic sichert jede Installation in ein eigenes Repository auf deinem S3-Ziel; was gesichert wird, steht im Manifest
der App. Ein regelmäßiger Prüf-Restore spielt das Backup auf einer Kopie zurück. Die Zentrale selbst sicherst du
getrennt von ihrem Schlüssel.

[Backups](backups.md) · [Prüf-Restore](backups.md#pruf-restore) · [Zentrale sichern](zentrale-sichern.md)
</div>
<div class="showcase-shot" markdown>
![Backups: drei Kacheln mit 15 von 16 erfolgreichen Läufen, 15 von 16 gelungenen Prüf-Restores und dem restic-Repository auf S3, darunter je Installation Teile, letztes Backup, Snapshots, Prüf-Restore, Stand und Server](assets/screenshots/backups-hell.webp#only-light){ width="2880" height="1800" loading="lazy" }
![Backups: drei Kacheln mit 15 von 16 erfolgreichen Läufen, 15 von 16 gelungenen Prüf-Restores und dem restic-Repository auf S3, darunter je Installation Teile, letztes Backup, Snapshots, Prüf-Restore, Stand und Server](assets/screenshots/backups-dunkel.webp#only-dark){ width="2880" height="1800" loading="lazy" }
</div>
</div>

<div class="showcase-feature" markdown>
<div markdown>
<span class="showcase-kicker">Kunden und Verträge</span>

## Kunden mit Vertrag, bis zur Löschung

Zu jedem Kunden gehören Ansprechperson, Vertragsbeginn und Vertragsende, seine Apps und ihr Server. Nach der Kündigung
folgen das letzte Backup, ein Archiv-Link für den Kunden und die Löschung mit Protokoll. Die eigenen Apps führst du
unter einem als intern markierten Kunden; Kunden melden sich nie in der Steuerzentrale an.

[Kunden und Verträge](kunden.md) · [Kündigung](kunden.md#kundigung)
</div>
<div class="showcase-shot" markdown>
![Tabelle der zehn Kunden mit Mailadresse, ihren Apps als Marken, Server und Vertrag, darunter „intern“ bei Beispiel-Hosting und „Gekündigt zum 30.11.2026“ bei Café Sonne; oben Suche und „Kunde anlegen“](assets/screenshots/kunden-hell.webp#only-light){ width="2880" height="1800" loading="lazy" }
![Tabelle der zehn Kunden mit Mailadresse, ihren Apps als Marken, Server und Vertrag, darunter „intern“ bei Beispiel-Hosting und „Gekündigt zum 30.11.2026“ bei Café Sonne; oben Suche und „Kunde anlegen“](assets/screenshots/kunden-dunkel.webp#only-dark){ width="2880" height="1800" loading="lazy" }
</div>
</div>

<div class="showcase-center" markdown>

## Für wen?

</div>

<div class="showcase-cards" markdown>
<div markdown>
**IT-Dienstleister und Hoster**

Haben, Belegt, Kontext, Schreibzeug, Stellwerk, Fixpunkt, Kennwort und Soll für Kunden betreiben, auf eigenen Servern
für mehrere Kunden.
</div>
<div markdown>
**Firmen mit mehreren Standorten**

Mehr als eine Installation der Apps an einer Stelle betreuen, ohne dass ein Server einen Port für die Zentrale öffnet.
</div>
<div markdown>
**Wer die Apps für sich betreibt**

Die eigenen Installationen laufen unter einem [internen Kunden](kunden.md#interne-kunden). Für eine einzelne App auf
einem Server reicht deren eigene Anleitung.
</div>
</div>

<div class="showcase-center" markdown>

## In drei Schritten installiert

</div>

<div class="showcase-cards" markdown>
<div markdown>
**1. Release laden und prüfen**

Image, Quadlet-Unit und Agent-Dateien aus dem Release, geprüft gegen `SHA256SUMS` und die Signatur mit minisign.
</div>
<div markdown>
**2. Zentrale und Pforte starten**

Die Zentrale als rootless Podman-Quadlet unter eigenem Nutzer, Caddy als Pforte davor.
</div>
<div markdown>
**3. Inhaber anlegen**

Mit dem Einrichtungscode aus dem Log das erste Konto anlegen und den Agenten desselben Servers beitreten lassen.
</div>
</div>

<p class="showcase-hinweis">Du brauchst einen Server mit Debian 13 oder Ubuntu 24.04, zwei DNS-Namen und WireGuard, denn die
Oberfläche antwortet nur im VPN; statt WireGuard geht auch ein Cloudflare Tunnel mit Cloudflare Access. Schritt für
Schritt:
<a href="installation.html">Installation</a>. Danach: <a href="server-hinzufuegen.html">Server hinzufügen</a>,
<a href="manifeste.html">Manifest importieren</a>, <a href="installieren.html">App installieren</a>.</p>

<div class="showcase-center" id="stand" markdown>

## Stand

<p class="showcase-claim">Die Steuerzentrale ist in Entwicklung. Stufe 1 (Selbstbetrieb) ist gebaut, ein
Release-Kandidat entsteht in der CI (<a href="release.html">Release</a>). Was gebaut wird und warum, steht im
<a href="plan.html">Projektplan</a>; die Reihenfolge in der
<a href="https://github.com/Speicherstadt/steuerzentrale/blob/main/BAULISTE.md">Bauliste</a>.</p>

</div>

<div class="showcase-hero" markdown>

## Open Source unter der AGPL

<p class="showcase-claim">Die Software ist kostenlos. Beiträge sind willkommen, siehe
<a href="mitwirken.html">Mitwirken</a>.</p>

[Installieren](installation.md){ .md-button .md-button--primary } [Quellcode auf GitHub](https://github.com/Speicherstadt/steuerzentrale){ .md-button }

</div>
