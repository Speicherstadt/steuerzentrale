# Sicherheit

## Unterstützte Versionen

Sicherheitsfixes gibt es nur für das [neueste Release](https://github.com/Speicherstadt/steuerzentrale/releases). Bitte
vor einer Meldung darauf aktualisieren.

## Eine Lücke melden

Der Weg hängt davon ab, wie schwer die Lücke ist. Bitte nie als öffentliches Issue.

- **Schwere Lücken bitte privat melden:**
  [Security › Report a vulnerability](https://github.com/Speicherstadt/steuerzentrale/security/advisories/new).
  Schwer heißt: die Lücke ist ohne Anmeldung ausnutzbar, öffnet, ändert oder löscht fremde
  Daten, öffnet Geheimnisse oder Rechte, die man nicht hat, führt fremden Code aus (auch im Browser anderer) oder leitet
  Geld um.
  Am meisten hilft ein fertiger Fix mit Test, etwa als Patch in der Meldung.
- **Alles andere bitte gleich beheben:** als gewöhnlicher Pull Request mit Test und Fix. Titel und Beschreibung sagen,
  was jetzt gilt, nicht wie der Angriff geht.
- **Unsicher, oder du kannst es nicht selbst beheben?** Dann privat melden, wir klären den Weg.

Eine gute private Meldung nennt die Version, wie sich das Problem nachstellen lässt und was ein Angreifer damit
erreicht. Keine echten Tokens, Schlüssel oder personenbezogenen Daten mitschicken. Wir bestätigen die Meldung und
veröffentlichen das Security Advisory mit dem Release, das die Lücke behebt.

Besonders wichtig sind:

- jeder Weg, über die Zentrale etwas auf einem Server auszulösen, der ihr meldet;
- Lücken in Anmeldung, zweitem Faktor, Rollen und Audit-Log;
- ein Token eines Servers, das mehr öffnet als dessen eigene Meldung;
- Geheimnisse im Klartext in Datenbank, Log, API-Antwort oder Oberfläche;
- eine Prüfung von außen oder ein Webhook, der ins eigene Netz der Zentrale führt.

Probleme in Podman, Bun oder anderen eingebundenen Programmen gehören zu diesen Projekten; macht erst die Art, wie die
Steuerzentrale sie einsetzt, sie ausnutzbar, bitte hier melden.

## Abhängigkeiten aktuell halten

Die Abhängigkeiten hält [Renovate](https://github.com/apps/renovate) aktuell, mit den gemeinsamen Einstellungen aus
[firsttris/workflows](https://github.com/firsttris/workflows/blob/main/renovate/default.json5). Jedes Update kommt als
Pull Request und läuft durch die ganze CI; Bun mergt nie von selbst. CI und Images installieren mit
`bun install --frozen-lockfile` genau die Versionen aus `bun.lock`.
