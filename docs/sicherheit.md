---
title: Sicherheit und Bedrohungen
description: >-
  Was die Steuerzentrale schützt, welche Maßnahme mit Test wogegen steht und dass Dienste, Webhooks und ntfy öffentlich erreichbar sein müssen.
---

# Sicherheit

Der Leitsatz: **Die Zentrale kann auf keinem Server etwas auslösen.** Wer sie übernimmt, sieht Namen, Adressen und Zustand
der Dienste und kann falsche Anzeigen und Nachrichten erzeugen; einen Weg auf die Server hat er nicht. Wie eine Lücke
gemeldet wird, steht in [SECURITY.md](https://github.com/Speicherstadt/steuerzentrale/blob/main/SECURITY.md).

## Was geschützt wird

| Wert | Wo er liegt |
| --- | --- |
| Namen, Adressen und Zustand der Dienste | Datenbank der Zentrale |
| SMTP-Passwort, Adressen und Schlüssel der Webhooks, ntfy-Token, Geheimnis der Anmeldung | verschlüsselt in der Datenbank |
| Tokens der Server, Einladungen | nur als SHA-256 |
| `STEUERZENTRALE_SECRET_KEY` | Podman-Secret, dazu [getrennt aufbewahrt](zentrale-sichern.md) |
| Konten, Sitzungen, Audit-Log | Datenbank, das Audit-Log nur anhängend |

Die Zentrale speichert keine Inhalte der Dienste, die sie beobachtet. Personenbezogen sind die Konten der Mitglieder, die
Mail-Adressen der Empfänger und, je nach Benennung, die Namen der Dienste.

## Grenzen

```text
Browser ──HTTPS──▶ Reverse Proxy ──▶ Zentrale (127.0.0.1:8300)   Sitzung mit zweitem Faktor und Recht
Server ──HTTPS──▶ Reverse Proxy ──▶ /api/v1/meldung              Token des Servers
Zentrale ──HTTPS──▶ Dienste, Webhooks, ntfy                      nur öffentliche Adressen
Zentrale ──SMTP──▶ Mailserver des Betreibers                     TLS, wenn nicht auf demselben Rechner
```

## Nur öffentliche Adressen { #nur-offentliche-adressen }

Die Adresse eines [Webhooks](webhooks.md) oder [ntfy-Themas](benachrichtigungen.md#ntfy-aufs-handy) gibt der Betreiber
ein; die Zentrale soll damit nicht ihr eigenes Netz erreichen.

- **Adresse:** nur `https`, ohne Zugangsdaten darin.
- **DNS:** Die Zentrale löst den Host einmal auf, und jede Adresse muss öffentlich sein.
- **Abgelehnt:** Loopback, privates Netz, CGNAT, Link-Local (auch `169.254.169.254`), `0.0.0.0/8` und Multicast.
- **IPv6:** nur `2000::/3`.
- **Verbindung:** Die Anfrage geht an die geprüfte Adresse, mit dem Host als `Host`-Header und TLS-Name. So kann eine
  zweite Antwort des DNS nicht woanders hinzeigen.
- **Antwort:** Weiterleitungen folgt sie nicht; nur `2xx` gilt als zugestellt.

## Bedrohungen und Maßnahmen

Die Tests liegen unter `apps/zentrale/src/`.

| Bedrohung | Maßnahme | Test |
| --- | --- | --- |
| Passwort oder Code wird durchprobiert | fünf Versuche je Minute und Adresse; `X-Forwarded-For` zählt nur vom eigenen Reverse Proxy | `routes/anmeldung.test.ts`, `modules/anmeldung/adresse.test.ts` |
| Konto mit gestohlenem Passwort | Passkey oder Passwort mit TOTP, sonst nur die Einrichtung | `routes/zweiter-faktor.test.ts` |
| Eine Route ohne Prüfung, ein Mitglied mit zu viel Rechten | eine Liste aller Routen mit Recht, jede in jeder Rolle geprüft | `routes/zugang.test.ts`, `auth/rollen.test.ts` |
| Fremde Seite schreibt mit der Sitzung eines Mitglieds (CSRF) | Schreiben nur vom eigenen Origin | `routes/zugang.test.ts` |
| Einrichtungscode oder Einladung wird erraten oder wiederverwendet | Zufallswert, einmal, befristet, nur als Hash gespeichert | `routes/erster-inhaber.test.ts`, `routes/einladungen.test.ts` |
| Gestohlenes Token eines Servers | öffnet nur die Meldung dieses Servers; Erneuern sperrt es sofort; höchstens eine Meldung je Minute | `routes/zugang.test.ts`, `routes/meldung.test.ts` |
| Ein Server ändert Dienste eines anderen | eine Meldung wirkt nur auf eigene Dienste; übernehmen kann er eine Adresse erst, wenn ihr Server schweigt, auch nach einer Pause der Zentrale | `modules/quellen/quellen.test.ts`, `routes/meldung.test.ts` |
| Eine Adresse führt ins eigene Netz (SSRF) | nur öffentliche Adressen, einmal aufgelöst, keine Weiterleitung | `modules/aussen/sonde.test.ts`, `modules/benachrichtigung/webhook.test.ts` |
| Ein Webhook wird gefälscht oder wiederholt | HMAC-SHA256 über Zeit und Inhalt, fünf Minuten gültig | `modules/benachrichtigung/signatur.test.ts` |
| Geheimnis in Datenbank, Sicherung, Log oder API | AES-GCM-Spalten, an Zweck und Zeile gebunden; Logs ohne Query; die API zeigt nur „gesetzt“ | `modules/geheim/*.test.ts`, `log.test.ts`, `routes/benachrichtigungen.test.ts` |
| Eine Änderung wird abgestritten | jede steht in derselben Transaktion im Audit-Log; Trigger verbieten Ändern und Löschen | `modules/audit/schreiben.test.ts` |
| Die Zentrale fällt aus oder verliert ihre Daten | tägliche Sicherung, Wiederherstellen in der CI geprüft | `modules/sicherung/sicherung.test.ts`, `scripts/image-pruefen.sh` |

Fällt die Zentrale selbst aus, meldet das niemand. Wer das braucht, lässt `https://<zentrale>/health` von woanders prüfen.
