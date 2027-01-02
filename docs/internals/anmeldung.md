# Anmeldung: Routen und Better Auth

Für Entwickler; die Seite für Betreiber ist [Anmeldung und Rollen](../anmeldung.md). Maßgeblich ist `ROUTEN` in
`apps/zentrale/src/routes/zugang.ts`.

## Rollen in Better Auth

Die Rollen sind die Zugriffssteuerung des Organization-Plugins von Better Auth; der Betreiber ist
dort eine Organisation mit derselben ID.

## API

| Route | Wer |
| --- | --- |
| `GET`, `POST /api/v1/erster-inhaber` | alle (der Einrichtungscode ist der Schlüssel) |
| `POST /api/v1/einladung/ansehen`, `…/annehmen` | alle (der Token im Körper ist der Schlüssel) |
| `GET /api/v1/einrichtung` | jede Sitzung, auch ohne zweiten Faktor |
| `GET /api/v1/ich`, `GET /api/v1/mitglieder` | alle Rollen |
| `PATCH`, `DELETE /api/v1/mitglieder/:nutzerId` | Inhaber |
| `GET`, `POST /api/v1/einladungen`, `DELETE …/:einladungId` | Inhaber |
| `GET /api/v1/uebersicht`, `GET /api/v1/dienste/:id/verfuegbarkeit` | alle Rollen |
| `GET /api/v1/ereignisse`, `GET /api/v1/audit` | alle Rollen |
| `POST /api/v1/dienste`, `PUT`, `DELETE …/:id` | Inhaber |
| `POST /api/v1/quellen`, `POST …/:id/token`, `DELETE …/:id` (Server) | Inhaber |
| `/api/v1/benachrichtigungen` | lesen alle, ändern Inhaber ([Benachrichtigungen](../webhooks.md#api)) |
| `POST /api/v1/meldung` | ein Server mit seinem Token ([Meldung](../meldung.md)) |

Von Better Auth unter `/api/auth` sind nur Anmeldung (`sign-in/email`, Passkey, TOTP, Ersatzcode),
Abmelden, die Sitzung und das Einrichten von Passkey und TOTP erreichbar; Registrieren, die Routen der
Organisationen und das Abschalten von TOTP antworten `404`.
