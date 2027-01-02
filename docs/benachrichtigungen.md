---
title: "Benachrichtigungen: Mail, ntfy, Webhook"
description: >-
  Die Steuerzentrale meldet Störungen per Mail, ntfy aufs Handy oder Webhook: Empfänger anlegen, Schwere wählen, Ruhezeit
  setzen, Zustellung prüfen.
---

# Benach&shy;richtigungen

Die Zentrale meldet, was passiert ist, per Mail, als Webhook oder per ntfy aufs Handy. Gemeldet werden die Ereignisse aus
dem Protokoll unter „Ereignisse“: eine Störung und ihre Behebung, ein ablaufendes Zertifikat, ein altes Backup, ein Server, der schweigt.

Direkt zu: [Empfänger anlegen](#empfanger-und-schwere) · [Mail](#mail) · [ntfy](#ntfy-aufs-handy) ·
[Webhooks](#webhooks) · [Ruhezeit](#ruhezeit) · [Nichts angekommen?](#zustellung-und-wiederholung)

## Eine Nachricht je Störung

Die Zentrale prüft jede Minute, schreibt aber nur beim Beginn eines [Befunds](uebersicht.md#was-braucht-dich) ein
Ereignis, etwa `stoerung`, und eins bei seinem Ende, `stoerung_behoben`. Eine Störung, die eine Stunde dauert, gibt also
zwei Nachrichten: eine zum Beginn und eine, wenn sie behoben ist.

## Empfänger und Schwere

Empfänger legt nur der Inhaber an; ein Mitglied sieht sie nur.

1. Öffne **Einstellungen → Benachrichtigungen**. Für Mail braucht die Zentrale einen [SMTP-Server](#mail).
2. Klicke **Empfänger hinzufügen** und wähle die **Art**: Mail, Webhook oder ntfy (Handy).
3. Trage die Adresse ein, wähle **Ab Schwere** und klicke im Dialog **Empfänger hinzufügen**. Für einen Webhook gilt
   [diese Anleitung](webhooks.md#webhook-anlegen).
4. Klicke in der Zeile des Empfängers **Test senden**. Die Testnachricht geht sofort raus, auch in der Ruhezeit, und die
   Zentrale zeigt, ob sie ankam.

| Ab Schwere | bekommt |
| --- | --- |
| Störung (`fehler`) | Störungen und Server, die sich nicht mehr melden |
| Warnung (`warn`) | dazu ablaufende Zertifikate, alte Backups, Probleme aus den Prüfungen der Server |
| Hinweis (`info`) | alles, auch entfernte Dienste |

- **Behebung:** Sie hat selbst die Schwere `info`, geht aber mit der Schwere des Ereignisses raus, das sie behebt. Wer
  die Störung bekam, bekommt auch ihr Ende.
- **Neue Empfänger** bekommen keine Ereignisse, die vor ihnen geschrieben wurden.

## Mail

Mails gehen über deinen SMTP-Server. Trage **SMTP-Server**, **Port**, **Verschlüsselung** und **Absender** ein, dazu
**Benutzer** und **Passwort**, wenn der Server eine Anmeldung will. Dann klicke **Speichern**.

| Verschlüsselung | heißt |
| --- | --- |
| STARTTLS | die Verbindung beginnt unverschlüsselt (meist Port 587) und wird vor allem anderen auf TLS gehoben; bietet der Server kein STARTTLS, geht nichts raus |
| TLS | TLS von Anfang an (meist Port 465) |
| keine | nur für ein Relay auf dem Rechner der Zentrale (`localhost`, `127.0.0.1`) |

- **Zertifikat:** Das Zertifikat des Servers muss zum Host passen.
- **Passwort:** liegt verschlüsselt in der Zentrale, erscheint nur als „gesetzt“ und geht nur innerhalb von TLS an den
  Server.
- **Ohne SMTP-Server** melden nur Webhooks und ntfy. Eine Mail an einen Empfänger wartet bis zu 30 Tage, bis einer
  eingetragen ist.

??? note "Was steht in der Mail?"

    Der Betreff ist die Art und der Text des Ereignisses, etwa
    `[Störung] Buchladen: von außen nicht erreichbar (Antwort HTTP 503)`. Die Mail nennt Zeitpunkt (Europe/Berlin),
    Schwere, Art und Ziel und verweist auf die Ereignisse der Zentrale.

## ntfy aufs Handy

[ntfy](https://ntfy.sh) schickt Nachrichten an die App auf dem Handy. Wähle beim Hinzufügen die Art **ntfy (Handy)** und trage ein:

- **Adresse des Themas:** `https://ntfy.sh/<thema>`, auf einem eigenen ntfy-Server
  `https://push.example.de/<pfad>/<thema>`.
- **Name des Themas:** Buchstaben, Ziffern, `_` und `-`, höchstens 64.
- **Zugriffstoken:** nur für ein geschütztes Thema.

Adresse und Token liegen verschlüsselt in der Datenbank. Danach zeigt die Zentrale nur den Server (`https://ntfy.sh`),
denn auf einem öffentlichen Server ist der Name des Themas sein Schlüssel. Das Token zeigt sie nie.

Für die Adresse gilt dasselbe wie für einen Webhook: nur `https`, nur
[öffentliche Adressen](sicherheit.md#nur-offentliche-adressen), keine Weiterleitung, nur `2xx` gilt als zugestellt.
Ruhezeit und Wiederholung sind dieselben.

??? note "Titel, Priorität und Format der ntfy-Nachricht"

    Die Zentrale veröffentlicht als JSON an die Wurzel des Servers (ntfy-Doku, „Publish as JSON“), mit dem Token als
    `Authorization: Bearer …`. `message` ist der Text des Ereignisses, `topic` das Thema.

    | Ereignis | `title` | `priority` | `tags` |
    | --- | --- | --- | --- |
    | Störung (`fehler`) | Störung | 5 (dringend: lange Vibration, auch bei „Nicht stören“ auf Android) | `rotating_light` |
    | Warnung (`warn`) | Warnung | 4 | `warning` |
    | Hinweis (`info`) | Hinweis | 3 | `information_source` |
    | Behebung | Behoben | 3 | `white_check_mark` |

## Webhooks

Ein Webhook ist ein signierter `POST` mit JSON an eine `https`-Adresse, etwa für Slack, Mattermost oder Rocket.Chat.
Anlegen, Format und Signatur stehen unter [Webhooks](webhooks.md).

## Ruhezeit

Die Ruhezeit gilt täglich, in der Uhrzeit von Berlin, etwa 22:00 bis 07:00. Trage sie unter **Ruhezeit von** und
**Ruhezeit bis** ein und klicke **Speichern**.

- **Sofort** gehen in ihr nur Störungen raus (Schwere `fehler`, auch deren Behebung).
- **Später** kommen Warnungen und Hinweise: Sie warten bis zum Ende der Ruhezeit und gehen dann gesammelt raus.
- **Zeitumstellung:** Es zählt die Uhr. Die Nacht auf die Sommerzeit ist eine Stunde kürzer, die Nacht zurück eine länger.
- **Ohne Ruhezeit** geht alles sofort.
- **Beide Uhrzeiten oder keine:** Mit nur einer speichert das Formular nicht.

## Zustellung und Wiederholung

Unter **Einstellungen → Benachrichtigungen → Letzte Zustellungen** stehen die 20 neuesten mit Zustand (wartet, zugestellt,
aufgegeben), Versuchen und dem letzten Fehler.

- **Takt:** Alle 15 Sekunden schreibt die Zentrale je neues Ereignis und passenden Empfänger eine Zustellung und
  schickt, was fällig ist.
- **Einmal:** Die Zustellung hat die ID `<ereignis>.<empfänger>`. Ein Ereignis erreicht einen Empfänger einmal, auch nach
  einem Neustart der Zentrale. Bricht sie genau zwischen Senden und Speichern ab, sendet sie noch einmal.
- **Doppelte erkennen:** ein Webhook-Empfänger an `X-Steuerzentrale-Zustellung`, eine Mail an derselben `Message-ID`.
- **Fehlschlag:** wenn der Empfänger nicht mit `2xx` antwortet, der SMTP-Server ablehnt oder die Verbindung bricht.
- **Wiederholung:** nach 1, 2, 4, 8, 16, 32 Minuten und danach stündlich, insgesamt zehnmal; dann gibt die Zentrale auf.
- **Reihenfolge:** War ein Empfänger nicht erreichbar, kann die Entwarnung vor der Störung ankommen. Es zählt der
  Zeitpunkt in der Nachricht.

Jede Zustellung und jeder Versuch steht im Audit-Log, ohne Passwort, Adresse oder Schlüssel eines Webhooks. Zustellungen
bleiben 30 Tage.
