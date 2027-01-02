---
title: "Webhooks: Signatur prüfen und API"
description: >-
  Signierte Webhooks der Steuerzentrale empfangen: Format der Nachricht, Signatur mit HMAC-SHA256 prüfen und die API für
  Benachrichtigungen.
---

# Webhooks

Ein Webhook ist ein `POST` mit JSON an eine `https`-Adresse. Hier legst du ihn an und prüfst beim Empfänger, ob die
Nachricht wirklich von deiner Zentrale kommt. Welche Ereignisse wann rausgehen, steht unter
[Benachrichtigungen](benachrichtigungen.md).

## Webhook anlegen

Das darf nur der Inhaber.

1. Öffne **Einstellungen → Benachrichtigungen** und klicke **Empfänger hinzufügen**.
2. Wähle bei **Art** „Webhook“, trage die **URL des Webhooks** ein und wähle **Ab Schwere**.
3. **Hinterlege den Signierschlüssel beim Empfänger, bevor du den Dialog abschickst.** Er ist nur jetzt sichtbar.
4. Klicke im Dialog **Empfänger hinzufügen**, dann in der Zeile des Empfängers **Test senden**.

Den Schlüssel (32 Zufallsbytes, 43 Zeichen) erzeugt die Oberfläche im Browser. Die Zentrale speichert Adresse und
Schlüssel verschlüsselt und zeigt danach nur den Host: Der Pfad eines Chat-Webhooks ist selbst ein Schlüssel. Für einen
neuen Schlüssel entfernst du den Empfänger und legst ihn neu an.

## Was ankommt

```json
{
  "typ": "ereignis",
  "zustellung": "3f0c….a71b…",
  "text": "[Störung] Buchladen: von außen nicht erreichbar (Antwort HTTP 503)",
  "ereignis": {
    "id": "3f0c…",
    "zeitpunkt": 1795434000000,
    "art": "stoerung",
    "schwere": "fehler",
    "ziel": "dienst:7c1e…",
    "text": "Buchladen: von außen nicht erreichbar (Antwort HTTP 503)"
  }
}
```

`text` steht oben, damit Chat-Werkzeuge wie Slack, Mattermost oder Rocket.Chat die Nachricht direkt zeigen. Zeitpunkte
sind UTC-Millisekunden. Jede Anfrage trägt zwei Header:

| Header | Inhalt |
| --- | --- |
| `X-Steuerzentrale-Signatur` | `t=<Millisekunden>,v1=<HMAC-SHA256 als Hex>` |
| `X-Steuerzentrale-Zustellung` | die ID der Zustellung, bei jeder Wiederholung dieselbe |

## Signatur prüfen

`v1` ist der HMAC-SHA256 mit dem Signierschlüssel des Empfängers über `<t>.<body>`: der Zeitpunkt aus `t`, ein Punkt und
der Body genau so, wie er ankam. Ein Empfänger prüft:

1. **Header lesen:** `t` und `v1` herausnehmen; fehlt einer, ablehnen.
2. **Zeit prüfen:** `t` darf höchstens 5 Minuten von der eigenen Uhr abweichen, sonst ablehnen. So lässt sich eine
   mitgeschnittene Anfrage später nicht wiederholen.
3. **HMAC vergleichen:** selbst bilden und in konstanter Zeit mit `v1` vergleichen.
4. **Wiederholung erkennen:** Eine Zustellung, deren ID er schon verarbeitet hat, nur bestätigen, nicht noch einmal
   ausführen.

In TypeScript, gleichwertig zu `signaturPruefen` in
`apps/zentrale/src/modules/benachrichtigung/signatur.ts`:

```ts
import { createHmac, timingSafeEqual } from "node:crypto";

const pruefen = (schluessel: string, header: string | null, body: string, jetzt: number) => {
  const teile = /^t=(\d+),v1=([0-9a-f]{64})$/.exec(header ?? "");
  if (!teile || Math.abs(jetzt - Number(teile[1])) > 5 * 60_000) return false;
  const erwartet = createHmac("sha256", schluessel).update(`${teile[1]}.${body}`).digest();
  return timingSafeEqual(erwartet, Buffer.from(teile[2], "hex"));
};
```

## Welche Adressen und Antworten gelten

- **Nur `https`**, ohne Zugangsdaten in der Adresse.
- **Nur [öffentliche Adressen](sicherheit.md#nur-offentliche-adressen):** nichts im eigenen Netz der Zentrale.
- **Keine Weiterleitung:** Nur eine Antwort `2xx` gilt als zugestellt. Sonst
  [versucht die Zentrale es wieder](benachrichtigungen.md#zustellung-und-wiederholung).

## API

Über diese Routen richtest du alle Benachrichtigungen ein, auch Mail und ntfy.

| Route | Rolle | Wirkung |
| --- | --- | --- |
| `GET /api/v1/benachrichtigungen` | alle | Einstellungen, Empfänger und die 20 neuesten Zustellungen lesen |
| `PUT /api/v1/benachrichtigungen` | Inhaber | SMTP-Server und Ruhezeit setzen |
| `POST /api/v1/benachrichtigungen/empfaenger` | Inhaber | Empfänger anlegen |
| `DELETE /api/v1/benachrichtigungen/empfaenger/:id` | Inhaber | Empfänger entfernen; wartende Zustellungen enden |
| `POST /api/v1/benachrichtigungen/empfaenger/:id/test` | Inhaber | sofort eine Testnachricht senden |

Felder und Antworten:

- **Lesen:** Das SMTP-Passwort erscheint nur als `passwortGesetzt`, ein Webhook nur als Host.
- **Setzen:** `smtp` (oder `null`) und `ruhezeit` (oder `null`), `grund`?.
- **SMTP-Passwort:** Fehlt `passwort`, bleibt das alte, solange Host und Benutzer gleich bleiben. Mit einem anderen Host
  oder Benutzer ist es weg.
- **Mail anlegen:** `art` `mail` mit `adresse`, `abSchwere`, `grund`?.
- **Webhook anlegen:** `art` `webhook` mit `url` und `schluessel` (32 bis 200 Zeichen), `abSchwere`, `grund`?.
- **ntfy anlegen:** `art` `ntfy` mit `url` (Adresse des Themas), `token`?, `abSchwere`, `grund`?.
- **Entfernen:** `grund`?.
- **Test:** `502` mit dem Grund, wenn die Nachricht nicht ankam.
