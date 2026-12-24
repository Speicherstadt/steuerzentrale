# Sicherheit

## Unterstützte Versionen

Sicherheitsfixes gibt es nur für das [neueste Release](https://github.com/Speicherstadt/steuerzentrale/releases). Bitte
vor einer Meldung darauf aktualisieren.

## Eine Lücke melden

Bitte **kein öffentliches Issue** für ein Sicherheitsproblem. Melde es privat über GitHub:
[Security › Report a vulnerability](https://github.com/Speicherstadt/steuerzentrale/security/advisories/new).

Eine gute Meldung nennt die Version, wie sich das Problem nachstellen lässt und was ein Angreifer damit erreicht. Keine
echten Tokens, Schlüssel oder personenbezogenen Daten mitschicken. Wir bestätigen die Meldung, arbeiten den Fix in einem
privaten Security Advisory aus und veröffentlichen es mit dem Release, das ihn behebt.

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
