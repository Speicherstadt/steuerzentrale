---
title: "Entwicklung: Befehle und Konventionen"
description: >-
  Wie die Steuerzentrale gebaut wird: Umgebung, Befehle, Workspaces, Konventionen für Code, Abhängigkeiten und die Quellen für Details.
---

# Entwicklung

Wie ein Beitrag abläuft (Pull Request, Prüfungen, Review), steht unter [Mitwirken](mitwirken.md).

## Umgebung { #umgebung }

Bun in der Version aus `package.json` (`packageManager`), sonst nichts:

```sh
bun install          # übersetzt auch die Texte aus messages/ (Paraglide)
bun run check        # typecheck, lint, test, build
bun run e2e          # Playwright gegen Zentrale (Port 28300) und Oberfläche (Port 5182), dazu den Demo-Build (Port 5184)
bun run dev:demo     # Oberfläche auf Port 5181 mit Beispieldaten, ohne Zentrale und ohne Anmeldung
bun run dev:zentrale # Zentrale auf Port 18300 (STEUERZENTRALE_SECRET_KEY setzen; Einrichtungscode im Log)
bun run dev:web      # Oberfläche auf Port 5181, /api geht an die Zentrale
bun run db:generate  # neue Migration aus apps/zentrale/src/db/schema*.ts
```

`bun run build` baut die Zentrale als Binary für `linux-x64` und `linux-arm64` und die Oberfläche als statische Seite;
`scripts/release-kandidat.ts` macht daraus den Kontext des Images und die Quadlet-Unit. Die Umgebungsvariablen stehen
unter [Installation](installation.md#umgebungsvariablen); `STEUERZENTRALE_AUSSEN_PRUEFUNG=aus` schaltet für Tests die
Prüfung von außen ab.

| Workspace | Inhalt |
| --- | --- |
| `apps/zentrale` | Hono-Server: API, Datenbank (SQLite mit Drizzle), Prüfung von außen, Befunde, Benachrichtigungen, Anmeldung |
| `apps/web` | die Oberfläche (Solid 2, Vite, TanStack Router), Demo mit Beispieldaten |
| `packages/planung` | was gerechnet wird, ohne I/O: Befunde, Prüfung bewerten, Verfügbarkeit, Ruhezeit, Format der Meldung |
| `packages/ui` | Bausteine der Oberfläche, Texte auf Deutsch und Englisch |

### Die Website der Doku { #website }

`website/` baut `docs/` mit Astro Starlight und dem gemeinsamen Paket
[`@speicherstadt/docs`](https://github.com/Speicherstadt/bausteine) zur Website; Vorschau: `cd website && bun install
&& bun run dev`.

- **Jede Seite** braucht eine `description:`.
- **Neue Seite:** ins Menü in `website/src/nav.ts` und als Karte in `docs/ueberblick.md`.
- **Symbole der Karten:** in `website/src/symbols.ts`.
- **`docs/internals/`:** Interna, die nicht auf die Website kommen.

## Konventionen { #konventionen }

### Technik { #technik }

Die Technik folgt `tech-stack.md` in [firsttris/workflows](https://github.com/firsttris/workflows) mit zwei Abweichungen:
**Solid 2 statt React** und **ein Hono-Server mit statischer SPA statt TanStack Start**. Die Versionen für Solid 2 nennt
der Skill `solid-2`.

Die Oberfläche schreibt keine Typen von `/api/v1` ab:

- **Export:** Die Zentrale exportiert den Typ jeder erfolgreichen Antwort, die die Oberfläche liest, und jeder Eingabe,
  die sie schickt.
- **Import:** `apps/web/src` holt ihn mit `import type` aus `apps/zentrale/src`. Zur Laufzeit importiert die Oberfläche
  nichts aus der Zentrale.
- **Prüfung:** Ändert sich so ein Typ an einer Stelle, die die Oberfläche benutzt, wird `bun run typecheck` rot.
- **Ausnahme Fehler:** `fehler` und `detail` liest `anmeldung/api.ts` mit einem eigenen Typ.

### Code { #code }

Clean Code, funktional geschrieben, keine Klassen:

- **Lesbar:** klare Namen, kleine Funktionen, die eine Sache tun, Abhängigkeiten werden übergeben, keine Doppelungen und
  kein toter Code, Kommentare sagen warum.
- **Funktional:** reine Funktionen, die Daten nehmen und Daten zurückgeben, Seiteneffekte am Rand; Fehler als Werte.
- **Größe:** Eine Datei tut eine Sache: Über ~400 Zeilen wird sie geteilt, eine Funktion über ~80.
- **Refactor:** ändert kein Verhalten.
- **Kein `let`** im Produktionscode (Tests und Testhilfen ausgenommen): zuerst eine Funktion extrahieren, die den Wert
  zurückgibt, sonst `const` mit Ausdrücken, map/filter/reduce oder Array.from.
- **Keine Mutation über Umwege:** Ein leeres `{} as …`, das später gefüllt wird, ersetzt `const` nicht.

### Besonderheiten der Steuerzentrale { #besonderheiten }

- **Nur Anzeige.** Die Zentrale hat keinen Zugang zu einem Server und keinen Weg, dort etwas auszulösen. Server melden
  sich bei ihr ([Meldung](meldung.md)), nie umgekehrt.
- **Rechte:** Jede Route steht mit ihrem Recht in `apps/zentrale/src/routes/zugang.ts` (`ROUTEN`) und wird nur darüber
  angelegt; `zugang.test.ts` fragt jede in jeder Rolle ab. Von Better Auths Pfaden sind nur die in `AUTH_PFADE`
  erreichbar.
- **Eingaben:** Jede ändernde Route unter `/api/v1` prüft ihren Körper mit `eingabe` (`routes/deps.ts`) und einem
  strikten Schema, ohne Angaben mit `ohneAngaben`; ein unbekanntes Feld wird abgewiesen. `zugang.test.ts` prüft das.
  Ausnahme ist die Meldung eines Servers: Sie hat ihr eigenes Schema und übergeht unbekannte Felder
  ([Meldung](meldung.md)).
- **Schreiben** geht nur über `schreiben` (`modules/audit`), das in derselben Transaktion ans Audit-Log anfügt; nur
  Messwerte (Meldungen, Prüfungen, offene Befunde) gehen daneben über `messwerte.ts`. Alle anderen Module lesen über eine
  Verbindung, die nicht schreiben kann; ein Test sucht nach Umwegen.
- **Betreiber:** Es gibt genau einen. Trotzdem trägt jede Tabelle `betreiber_id`, und jede Abfrage filtert danach.
- **Sitzung in der Oberfläche:** Vor einer Seite im Rahmen fragt sie, ob das Konto hinein darf
  (`apps/web/src/anmeldung/sitzung.ts`). Nur „bereit“ merkt sie sich, fünf Minuten lang. Vergessen wird es nach
  jeder Anfrage, die eine Sitzung beginnt, ändert oder beendet, und wenn die Zentrale die Sitzung ablehnt.
- **Geheimnisse** liegen in verschlüsselten Spalten (AES-256-GCM, Schlüssel-ID an jedem Wert), Tokens nur als SHA-256.
- **Adressen von Menschen** (Dienste, Webhooks, ntfy) führen nur zu öffentlichen Adressen
  (`modules/aussen/oeffentlich.ts`).
- **Migrationen** in `apps/zentrale/drizzle/` stecken im Binary; eine veröffentlichte wird nie mehr geändert.
- **Zeiten:** Zeitpunkte als UTC-Millisekunden; Ruhezeit und Kalendermonate in `Europe/Berlin`, die Zeitumstellung
  getestet.
- **Demodaten** (`apps/web/src/demo/`) antworten wie die API; sie zeigen Demo, E2E-Tests und Screenshots. Sie sind Daten,
  keine Texte der Oberfläche, und stecken nicht im normalen Build.

### Tests { #tests }

Kein Test spricht mit einem echten Server, Nameserver oder Empfänger.

- **Vitest** liegt neben dem Code; Datenbank-Tests laufen gegen SQLite in einer temporären Datei.
- **Tests der API** melden sich über `apps/zentrale/src/testhilfen/` an, mit Software-Passkey und TOTP.
- **E2E-Tests** richten zuerst den ersten Inhaber mit dem Code aus dem Log ein (`e2e/einrichtung.setup.ts`) und melden
  Instanzen wie ein Server (`e2e/hilfen/melden.ts`).
- **Image und Unit** prüft nur die CI (`scripts/image-pruefen.sh`).

### Abhängigkeiten { #abhaengigkeiten }

`bun run lint` prüft, dass jede Laufzeit-Abhängigkeit in `allowed-dependencies.json` steht, mit Grund und der dort
festgelegten Hauptversion, dass keines der verbotenen Pakete aus Solid 1 auftaucht und dass kein Code Muster aus Solid 1.x
nutzt. Für gemeinsame Bausteine (`@speicherstadt/*`) sind neben exakten Registry-Versionen auch gepinnte Release-Tarballs
aus `Speicherstadt/bausteine` erlaubt. Die Doku von Solid 2.0 liegt als Kopie in `docs/solid-2.0/`.

`bun add` installiert das `latest` von npm, für TanStack Router noch die Linie für Solid 1: die Version nennen
(`bun add @tanstack/solid-router@2.0.0-rc.11 --exact`).

## Quellen { #quellen }

Details stützen sich auf Quellen, nicht auf das Gedächtnis: `Speicherstadt/kennwort` und `Speicherstadt/soll` für
denselben Stack in der Praxis, `podman-systemd.unit(5)` für die Quadlet-Unit, die Doku von ntfy und Better Auth.
