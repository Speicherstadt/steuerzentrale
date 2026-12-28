---
title: Monitoring für selbst gehostete Dienste
description: >-
  Die Steuerzentrale prüft deine Dienste jede Minute von außen, zeigt Version, Backup und Speicher und meldet sich, wenn etwas dich braucht.
hide:
  - navigation
  - toc
---

<!-- Die Seite zum Weitergeben: was die Steuerzentrale kann, in Bildern. Details stehen auf den verlinkten Seiten;
     die Bilder schreibt der Workflow „Update screenshots“ (AGENTS.md). -->

<div class="showcase-hero" markdown>

<p class="showcase-kicker">Open-Source-Anzeige für deine Server</p>

# Läuft alles? Ein Blick genügt.

<p class="showcase-claim">Die Steuerzentrale prüft deine Dienste jede Minute von außen, zeigt Version, Backup und Speicher
und meldet sich, wenn etwas dich braucht. Zugang zu deinen Servern hat sie nicht.</p>

<a href="demo/index.html" class="md-button md-button--primary">Demo ausprobieren</a> [Installieren](installation.md){ .md-button } [Dokumentation](ueberblick.md){ .md-button }

<p class="showcase-hinweis">In Entwicklung: Bisher gibt es nur Release-Kandidaten.</p>

</div>

<div class="showcase-shot showcase-shot--hero" markdown>
![Übersicht der Steuerzentrale: „4 Dinge brauchen dich“, darunter eine Störung und drei Warnungen, dann die Tabelle der Dienste mit Zustand, Server, Version, letztem Backup, Speicher und Verfügbarkeit](assets/screenshots/uebersicht-hell.webp#only-light){ width="2880" height="1800" }
![Übersicht der Steuerzentrale: „4 Dinge brauchen dich“, darunter eine Störung und drei Warnungen, dann die Tabelle der Dienste mit Zustand, Server, Version, letztem Backup, Speicher und Verfügbarkeit](assets/screenshots/uebersicht-dunkel.webp#only-dark){ width="2880" height="1800" }
</div>

<div class="showcase-feature" markdown>
<div markdown>
<span class="showcase-kicker">Übersicht</span>

## Muss ich etwas tun?

Die Überschrift ist die Antwort. Darunter steht, was dich braucht, das Dringendste zuerst: ein Dienst, der nicht
antwortet, ein ablaufendes Zertifikat, ein altes Backup, ein Server, der schweigt.

[Übersicht und Betrieb](uebersicht.md)
</div>
<div class="showcase-phone" markdown>
![Übersicht am Handy: „4 Dinge brauchen dich“ und die Liste der Befunde](assets/screenshots/handy-uebersicht-hell.webp#only-light){ width="1082" height="2202" loading="lazy" }
![Übersicht am Handy: „4 Dinge brauchen dich“ und die Liste der Befunde](assets/screenshots/handy-uebersicht-dunkel.webp#only-dark){ width="1082" height="2202" loading="lazy" }
</div>
</div>

<div class="showcase-feature showcase-feature--flip" markdown>
<div markdown>
<span class="showcase-kicker">Ein Dienst</span>

## Von außen geprüft, vom Server gemeldet

Jede Minute DNS, Zertifikat und Antwort, so wie ein Besucher sie bekommt. Version, letztes Backup und belegten Speicher
schickt der Server selbst, mit einem Token, das nur dafür gilt.

[Prüfung von außen](aussen.md) · [Server melden ihre Instanzen](meldung.md)
</div>
<div class="showcase-shot" markdown>
![Seite eines Dienstes: antwortet mit HTTP 503, dazu Zertifikat, Version, letztes Backup und Speicher, die Verfügbarkeit je Monat und die Ereignisse](assets/screenshots/dienst-hell.webp#only-light){ width="2880" height="1800" loading="lazy" }
![Seite eines Dienstes: antwortet mit HTTP 503, dazu Zertifikat, Version, letztes Backup und Speicher, die Verfügbarkeit je Monat und die Ereignisse](assets/screenshots/dienst-dunkel.webp#only-dark){ width="2880" height="1800" loading="lazy" }
</div>
</div>

<div class="showcase-feature" markdown>
<div markdown>
<span class="showcase-kicker">Benachrichtigungen und Protokoll</span>

## Eine Nachricht je Störung

Per Mail, Webhook oder ntfy aufs Handy, und eine zweite, wenn es wieder läuft. In der Ruhezeit kommen nur Störungen. Das
Protokoll zeigt, was passiert ist und wer was geändert hat.

[Benachrichtigungen](benachrichtigungen.md) · [Anmeldung und Rollen](anmeldung.md)
</div>
<div class="showcase-shot" markdown>
![Protokoll mit Ereignissen: Störung, Warnungen und eine Behebung, je mit Dienst oder Server und Uhrzeit](assets/screenshots/protokoll-hell.webp#only-light){ width="2880" height="1800" loading="lazy" }
![Protokoll mit Ereignissen: Störung, Warnungen und eine Behebung, je mit Dienst oder Server und Uhrzeit](assets/screenshots/protokoll-dunkel.webp#only-dark){ width="2880" height="1800" loading="lazy" }
</div>
</div>

<div class="showcase-hero" markdown>

## Open Source unter der AGPL

<p class="showcase-claim">Ein Container, eine SQLite-Datei. Die Software ist kostenlos, Beiträge sind willkommen, siehe
<a href="mitwirken.html">Mitwirken</a>.</p>

[Installieren](installation.md){ .md-button .md-button--primary } [Dokumentation](ueberblick.md){ .md-button } [Quellcode auf GitHub](https://github.com/Speicherstadt/steuerzentrale){ .md-button }

</div>
