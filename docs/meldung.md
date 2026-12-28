---
title: Server melden ihre Instanzen
description: >-
  Wie ein Server der Steuerzentrale den Stand seiner Instanzen schickt: Token, Format der Meldung, Antworten und was
  die Zentrale daraus macht.
---

# Server melden ihre Instanzen

Ein Server schickt alle fünf Minuten den Stand seiner Instanzen an die Zentrale. Die Richtung ist immer dieselbe: Der
Server sendet, die Zentrale hört zu. Sie hat keinen Zugang zu ihm und kann dort nichts auslösen.

## Server hinzufügen

Unter **Einstellungen → Server → Server hinzufügen** einen Namen eingeben und **Hinzufügen** klicken. Die Zentrale zeigt
danach einmal das Token und die Adresse für die Meldung; beides kommt auf den Server, das Token in eine Datei, die nur der sendende Dienst lesen
darf.

In der Datenbank steht nur sein Hash. „Neues Token“ macht das alte ungültig, sobald du es im Dialog bestätigst.

Wer das Token hat, kann nur für diesen Server melden, sonst nichts.

## Die Meldung

```sh
curl -fsS https://zentrale.example.org/api/v1/meldung \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  --data @meldung.json
```

```json
{
  "schema": 1,
  "instanzen": [
    {
      "name": "Buchladen",
      "adresse": "https://buchladen.example.org",
      "pfad": "/api/health",
      "zustand": "laeuft",
      "version": "1.4.0",
      "sicherungAm": "2026-12-01T02:10:00+01:00",
      "speicherBytes": 1610612736,
      "gesperrt": false
    }
  ],
  "pruefungen": [{ "name": "Platte", "ok": true, "text": "61 % belegt" }]
}
```

| Feld | Pflicht | Inhalt |
| --- | --- | --- |
| `schema` | ja | `1` |
| `instanzen` | ja | jede Instanz des Servers, höchstens 1000 |
| `name` | ja | wie die Zentrale sie nennt, höchstens 200 Zeichen |
| `adresse` | ja | `https://` und der volle Name, keine IP, ohne Port und Pfad; je Meldung nur einmal |
| `pfad` | nein | was die [Prüfung von außen](aussen.md) abruft, sonst `/`; höchstens 200 Zeichen, ohne `?` |
| `zustand` | ja | `laeuft`, `gestoppt`, `neustart` (startet ständig neu) oder `fehler` |
| `version` | nein | die laufende Version, höchstens 100 Zeichen |
| `sicherungAm` | nein | Zeitpunkt des letzten gelungenen Backups mit Zeitzone; `null` oder nicht genannt: noch keins |
| `speicherBytes` | nein | belegter Speicher, ganze Zahl |
| `gesperrt` | nein | `true`: absichtlich gesperrt, also keine Störung |
| `pruefungen` | nein | eigene Prüfungen des Servers, höchstens 100, jeder Name nur einmal und höchstens 200 Zeichen, `text` höchstens 500 Zeichen |

Unbekannte Felder übergeht die Zentrale. Eine Meldung ist höchstens 1 MB groß. Notizen, Kontaktdaten oder Zugangsdaten
gehören nicht hinein.

## Antworten

| Status | Bedeutung |
| --- | --- |
| `204` | übernommen |
| `400` | die Meldung stimmt nicht; `stellen` nennt die Felder, übernommen wurde nichts |
| `401` `kein_token` | Token fehlt, ist falsch oder erneuert |
| `429` `zu_oft` | die vorige Meldung ist keine Minute her |

## Was die Zentrale daraus macht

Jede Meldung ist vollständig: Neue Instanzen kommen dazu, umbenannte heißen anders, fehlende verschwinden (Ereignis
`dienst_entfernt`). Das betrifft nur die Dienste dieses Servers. Zieht eine Instanz um, übernimmt
der neue Server sie mit ihrer Geschichte, sobald der alte seit 15 Minuten schweigt; bis dahin steht sie doppelt da, wenn
beide sie melden. Welche Befunde entstehen, steht unter [Übersicht](uebersicht.md#was-braucht-dich).
