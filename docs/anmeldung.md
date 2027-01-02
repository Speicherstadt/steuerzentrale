---
title: Anmeldung und Rollen
description: >-
  An der Steuerzentrale anmelden: erster Inhaber mit Einrichtungscode, Passkey oder Passwort mit Authenticator-App,
  Einladungen und die zwei Rollen.
---

# Anmeldung und Rollen

Hier richtest du das erste Konto ein und lädst weitere Personen ein. Jedes Konto braucht einen zweiten Faktor, und jede
Route prüft die Rolle: Die Zentrale kennt alle Dienste und wer benachrichtigt wird.

## Erster Inhaber

1. **Code holen:** Startet die Zentrale, ohne dass jemand Mitglied eines Betreibers ist, schreibt sie einmal einen
   Einrichtungscode in ihr Log. Den Befehl zum Lesen nennt die [Installation](installation.md#erster-inhaber).

    ```json
    {"msg":"setup code for the first owner","code":"…","gueltigBis":"…","url":"https://zentrale.example.de/erster-inhaber"}
    ```

2. **Betreiber und ersten Inhaber anlegen:** Öffne die Seite **Zentrale einrichten** (`/erster-inhaber`). Gib den Code,
   den Namen des Betreibers, deinen Namen, deine E-Mail-Adresse und wahlweise ein Passwort ein. Klicke **Einrichten**.
3. **[Zweiten Faktor](#zweiter-faktor) einrichten:** Dahin geht es direkt danach.

Der Code gilt 24 Stunden und nur einmal. Er ist das einzige Geheimnis, das je im Log steht; in der Datenbank steht nur
sein SHA-256.

??? note "Code abgelaufen oder zweiter Betreiber"

    - **Abgelaufen:** Ein Neustart der Zentrale erzeugt einen neuen Code; ältere gelten dann nicht mehr.
    - **Es gibt schon einen Inhaber:** Die Zentrale schreibt keinen Code mehr und nimmt auch keinen mehr an.
    - **Zweiter Betreiber:** Die Zentrale hat genau einen; einen zweiten lehnt sie mit `409` ab.

## Zweiter Faktor

| Anmeldung | Was dazugehört |
| --- | --- |
| Passkey | genügt allein (Fingerabdruck, Gesicht, Sicherheitsschlüssel) |
| Passwort | nur zusammen mit dem Code einer Authenticator-App (TOTP) |

**Ohne Passwort** klickst du **Passkey anlegen**. **Mit Passwort** verbindest du zuerst die Authenticator-App:

1. Gib dein Passwort zur Bestätigung ein und klicke **Authenticator-App verbinden**.
2. Scanne den QR-Code oder tippe den angezeigten Schlüssel ein.
3. **Bewahre die zehn Ersatzcodes sicher auf**, falls das Telefon fehlt. Sie werden nicht wieder gezeigt.
4. Gib den Code der App ein und klicke **Code bestätigen**.

Was sonst gilt:

- **Ohne zweiten Faktor** erreicht ein Konto nur die Seite **Zweiter Faktor** (`/einrichtung`). In der API geht nur
  `GET /api/v1/einrichtung`; jede andere Route antwortet `403 zweiter_faktor_fehlt`.
- **Konto mit Passwort:** Die Authenticator-App gehört dazu, und einen Passkey legst du erst danach an.
- **Alte Sitzungen:** Wer sich nur mit dem Passwort angemeldet hatte, ist abgemeldet, sobald die App bestätigt ist.
- **Kein „vertrauenswürdiges Gerät“:** Der Code lässt sich beim nächsten Mal nicht überspringen.
- **Nicht abschaltbar:** TOTP lässt sich nicht ausschalten (`404`).
- **Keine freie Registrierung** (`404`): Konten entstehen nur mit Einrichtungscode oder Einladung.

??? note "Warum erst die Authenticator-App, dann der Passkey?"

    Sonst käme man mit dem Passwort allein hinein, oder wer es kannte, hätte sich vorher einen Passkey angelegt.

## Sitzung und Anmeldeversuche

- **Sitzung:** gilt zwölf Stunden und verlängert sich, solange sie genutzt wird.
- **Anmeldeversuche:** je Minute und Adresse fünf für das Passwort und für den Code, zehn für Passkeys.
- **Adresse:** kommt vom Reverse Proxy (`X-Forwarded-For` nur von `127.0.0.1`), nie aus einem Header, den der Browser
  selbst schickt.

## Einladungen

Einladen, Rollen ändern und Mitglieder entfernen geht bisher nur über die [API](#api), eine Oberfläche dafür fehlt noch.

1. Der Inhaber lädt eine Person mit einer Rolle ein und bekommt einen Link
   `https://zentrale.example.de/einladung#…`.
2. Wer ihn öffnet, legt ein Konto an: Name, E-Mail-Adresse, wahlweise Passwort.
3. Danach richtet die Person den [zweiten Faktor](#zweiter-faktor) ein.

- **Gültigkeit:** sieben Tage und einmal.
- **Schlüssel:** Der Teil nach `#` erreicht weder ein Server-Log noch einen Referer; in der Datenbank steht nur sein
  SHA-256.
- **Zurückziehen:** Offene Einladungen lassen sich zurückziehen, auch noch, während jemand sie gerade annimmt: Dann
  bleibt kein Konto zurück.
- **Von selbst zurückgezogen:** wenn das einladende Mitglied entfernt wird oder das Recht einzuladen verliert.

## Rollen

| Recht | Inhaber | Mitglied |
| --- | --- | --- |
| alles sehen: Übersicht, Dienste, Server, Ereignisse, Audit-Log, Mitglieder, Einstellungen (ohne Geheimnisse) | ja | ja |
| Dienste und Server hinzufügen, ändern, entfernen, Tokens erneuern | ja | – |
| Benachrichtigungen einrichten | ja | – |
| einladen, Rollen ändern, Mitglieder entfernen | ja | – |

- **Letzter Inhaber:** Ein Betreiber behält immer einen. Der letzte kann seine Rolle nicht abgeben und nicht entfernt
  werden.
- **Entfernt:** Wer entfernt wird, verliert den Zugang sofort.
- **Gekapertes Konto eines Mitglieds:** ändert nichts und liest kein Geheimnis.
- **Audit-Log:** Jede Mitgliedschaft, Rolle und Einladung steht darin, mit dem, der sie angelegt oder geändert hat.

## API

| Route | Wer | Wofür |
| --- | --- | --- |
| `GET /api/v1/mitglieder` | alle Rollen | Mitglieder ansehen |
| `PATCH /api/v1/mitglieder/:nutzerId` | Inhaber | Rolle ändern |
| `DELETE /api/v1/mitglieder/:nutzerId` | Inhaber | Mitglied entfernen |
| `GET`, `POST /api/v1/einladungen` | Inhaber | Einladungen ansehen, einladen |
| `DELETE /api/v1/einladungen/:einladungId` | Inhaber | Einladung zurückziehen |

Alle Routen der Zentrale mit ihren Rechten stehen für Entwickler in
[`docs/internals/anmeldung.md`](https://github.com/Speicherstadt/steuerzentrale/blob/main/docs/internals/anmeldung.md).
