---
title: Übersicht und Betrieb
description: >-
  Was die Steuerzentrale zeigt: Befunde, die dich brauchen, alle Dienste mit Zustand, Version, Backup und Speicher, dazu Protokoll und Einstellungen.
---

# Übersicht und Betrieb

Die Steuerzentrale zeigt an und meldet. Sie installiert, ändert und startet nichts auf einem Server.

## Dienste

Ein Dienst ist eine Adresse, die die Zentrale jede Minute [von außen prüft](aussen.md). Er kommt auf einem von zwei Wegen
in die Liste:

- **gemeldet**: Ein Server [meldet seine Instanzen selbst](meldung.md), dazu Version, letztes Backup und belegten
  Speicher. Solche Dienste lassen sich nur dort ändern.
- **von Hand**: „Dienst beobachten“ nimmt Name, Adresse und Pfad. Die Zentrale kennt dann nur, was sie von außen sieht.

Die Seite eines Dienstes zeigt den Stand jetzt, die Verfügbarkeit je Monat und seine Ereignisse.

## Was braucht dich

Oben steht, ob etwas zu tun ist, das Dringendste zuerst. „Alles läuft“ heißt: kein Befund, und jeder Dienst ist
geprüft und in Ordnung oder gesperrt. Die Zentrale rechnet die Befunde alle 30 Sekunden neu:

| Befund | Schwere | Wann |
| --- | --- | --- |
| Störung | Störung | die App läuft laut ihrem Server nicht oder ist von außen nicht erreichbar, seit 6 Minuten; bei einem gesperrten Dienst nie |
| Server still | Störung | seit 15 Minuten keine Meldung (erwartet wird eine alle 5 Minuten) |
| Zertifikat | Warnung | läuft in weniger als 14 Tagen ab |
| Backup | Warnung | das letzte ist älter als 36 Stunden, oder 36 Stunden nach dem Anlegen gibt es noch keins |
| Prüfung des Servers | Warnung | eine eigene Prüfung des Servers meldet ein Problem, seit 6 Minuten |

- **Ohne neue Daten**, etwa weil ein Server schweigt, bleibt ein Befund stehen, wie er war.
- **Ausnahme Störung:** Sie endet schon, wenn der Dienst von außen erreichbar ist.
- **Nach einem Ausfall der Zentrale:** Hieß es zuletzt, die App läuft nicht, wartet die Störung höchstens 15 Minuten
  ab dem Start auf eine neue Meldung. Kommt keine, zählt nur noch die Prüfung von außen.

Beginn und Ende eines Befunds sind je ein Ereignis; daraus entstehen die [Benachrichtigungen](benachrichtigungen.md).

## Protokoll

„Ereignisse“ zeigt, was passiert ist, „Änderungen“ das Audit-Log: wer was wann geändert hat. Ereignisse und die Zählung
der Prüfungen bleiben 13 Monate, Zustellungen 30 Tage, das Audit-Log bleibt für immer.

## Einstellungen

| Abschnitt | Inhalt |
| --- | --- |
| Server | Server, die melden: hinzufügen, neues Token, entfernen |
| Benachrichtigungen | [Mail, Webhooks, ntfy, Ruhezeit](benachrichtigungen.md) |
| Konten | [Mitglieder und ihre Rollen](anmeldung.md) |
| Darstellung | hell oder dunkel, Sprache; gilt nur in diesem Browser |

Ändern darf nur ein Inhaber, sehen dürfen es alle Mitglieder.
